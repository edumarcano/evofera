import type {
  RunnerProvider,
  WorkItemStage,
  WorkItemState,
} from '../types';
import {
  createInitialRunState,
  createSpeciesRunRecord,
  DEFAULT_RUNS_DIR,
  loadRunState,
  saveRunStateAtomic,
  type InterruptPoint,
  type RunState,
  type SpeciesRunRecord,
  type SpeciesSeedInput,
} from './state';

export const ORDERED_STAGES: readonly WorkItemStage[] = [
  'ingest',
  'synthesize',
  'verify',
  'localize_es',
  'integrate_candidate',
] as const;

export function clampConcurrency(value?: number): 1 | 2 {
  if (value === undefined || !Number.isFinite(value)) {
    return 2;
  }
  const truncated = Math.trunc(value);
  if (truncated <= 1) {
    return 1;
  }
  return 2;
}

export interface StageExecutionContext {
  runId: string;
  speciesSlug: string;
  targetSnapshotId: string;
  stage: WorkItemStage;
  provider: RunnerProvider;
  workItem: WorkItemState;
  completedStages: readonly WorkItemStage[];
}

export type StageExecutionOutcome =
  | {
      ok: true;
      nextState: WorkItemState;
      durationMs?: number;
    }
  | {
      ok: false;
      nextState: WorkItemState;
      durationMs?: number;
    };

export type StageExecutor = (
  context: StageExecutionContext
) => Promise<StageExecutionOutcome>;

export interface OrchestratorRunOptions {
  runId: string;
  provider: RunnerProvider;
  items?: readonly SpeciesSeedInput[];
  resume?: boolean;
  maxConcurrency?: number;
  runsDir?: string;
  simulateInterruptAfterStage?: InterruptPoint;
}

export interface ExecutedStageSummary {
  speciesSlug: string;
  stage: WorkItemStage;
  provider: RunnerProvider;
}

export interface OrchestratorRunResult {
  status: 'completed' | 'interrupted' | 'partial_failure';
  state: RunState;
  statePath: string;
  executedStages: ExecutedStageSummary[];
  interruptedAtStage?: InterruptPoint;
}

function isTerminalBlockedOrFailed(workItem: WorkItemState): boolean {
  return (
    workItem.status === 'blocked_paywall' ||
    workItem.status === 'blocked_snapshot_mismatch' ||
    workItem.status === 'failed'
  );
}

export class OrchestratorEngine {
  private readonly stageExecutor: StageExecutor;

  constructor(stageExecutor: StageExecutor) {
    this.stageExecutor = stageExecutor;
  }

  async run(options: OrchestratorRunOptions): Promise<OrchestratorRunResult> {
    const runsDir = options.runsDir ?? DEFAULT_RUNS_DIR;
    const concurrency = clampConcurrency(options.maxConcurrency);

    let state: RunState;
    if (options.resume) {
      const loaded = loadRunState(options.runId, runsDir);
      if (!loaded) {
        throw new Error(
          `Cannot resume run "${options.runId}": state.json not found in "${runsDir}".`
        );
      }
      state = loaded;
      state.provider = options.provider;
      delete state.interruptedAtStage;
      for (const record of Object.values(state.species)) {
        delete record.interruptedAtStage;
      }
      if (options.items) {
        const now = new Date().toISOString();
        for (const item of options.items) {
          if (!state.species[item.speciesSlug]) {
            state.species[item.speciesSlug] = createSpeciesRunRecord(item, now);
          }
        }
      }
    } else {
      state = createInitialRunState({
        runId: options.runId,
        provider: options.provider,
        items: options.items ?? [],
      });
    }

    let statePath = saveRunStateAtomic(state, runsDir);

    const speciesSlugs = Object.keys(state.species);
    const executedStages: ExecutedStageSummary[] = [];
    let interrupted = false;
    let nextIndex = 0;

    // Serialize all in-memory state mutations + atomic disk checkpoints.
    let checkpointChain: Promise<void> = Promise.resolve();
    const withCheckpointLock = (fn: () => void): Promise<void> => {
      const next = checkpointChain.then(() => {
        fn();
        statePath = saveRunStateAtomic(state, runsDir);
      });
      checkpointChain = next.catch(() => {});
      return next;
    };

    const processSpecies = async (speciesSlug: string): Promise<void> => {
      const record: SpeciesRunRecord = state.species[speciesSlug];
      if (!record || isTerminalBlockedOrFailed(record.workItem)) {
        return;
      }

      for (const stage of ORDERED_STAGES) {
        if (interrupted) {
          return;
        }
        if (record.completedStages.includes(stage)) {
          continue;
        }

        let outcome: StageExecutionOutcome;
        const startedAt = Date.now();
        try {
          outcome = await this.stageExecutor({
            runId: state.runId,
            speciesSlug: record.speciesSlug,
            targetSnapshotId: record.targetSnapshotId,
            stage,
            provider: options.provider,
            workItem: record.workItem,
            completedStages: [...record.completedStages],
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          outcome = {
            ok: false,
            durationMs: Date.now() - startedAt,
            nextState: {
              status: 'failed',
              speciesSlug: record.speciesSlug,
              failedStage: stage,
              errorCode: 'UNHANDLED_STAGE_ERROR',
              message,
              retryCount: 0,
              updatedAt: new Date().toISOString(),
            },
          };
        }

        let shouldStopSpecies = false;
        await withCheckpointLock(() => {
          record.workItem = outcome.nextState;

          if (!outcome.ok) {
            shouldStopSpecies = true;
            return;
          }

          if (!record.completedStages.includes(stage)) {
            record.completedStages.push(stage);
          }

          record.stageHistory.push({
            stage,
            provider: options.provider,
            completedAt: new Date().toISOString(),
            durationMs: outcome.durationMs,
          });

          executedStages.push({
            speciesSlug: record.speciesSlug,
            stage,
            provider: options.provider,
          });

          if (
            options.simulateInterruptAfterStage &&
            options.simulateInterruptAfterStage.speciesSlug === record.speciesSlug &&
            options.simulateInterruptAfterStage.stage === stage
          ) {
            record.interruptedAtStage = stage;
            state.interruptedAtStage = {
              speciesSlug: record.speciesSlug,
              stage,
            };
            interrupted = true;
            shouldStopSpecies = true;
          }
        });

        if (shouldStopSpecies || interrupted) {
          return;
        }
      }
    };

    const workerCount = Math.min(concurrency, speciesSlugs.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (!interrupted) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= speciesSlugs.length) {
          return;
        }
        await processSpecies(speciesSlugs[index]);
      }
    });

    await Promise.all(workers);

    if (interrupted && state.interruptedAtStage) {
      return {
        status: 'interrupted',
        state,
        statePath,
        executedStages,
        interruptedAtStage: state.interruptedAtStage,
      };
    }

    const hasFailures = Object.values(state.species).some((record) =>
      isTerminalBlockedOrFailed(record.workItem)
    );

    return {
      status: hasFailures ? 'partial_failure' : 'completed',
      state,
      statePath,
      executedStages,
    };
  }
}
