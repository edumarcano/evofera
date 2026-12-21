import { resolvePipelineConfig } from '../config/defaults';
import type { RunnerFailureKind } from '../runners/types';
import { BudgetTracker } from '../telemetry/budget';
import type {
  ModelConfig,
  PipelineStage,
  RunTelemetryRecord,
  VerificationVerdict,
  WorkItemState,
  WorkItemStatus,
  WorkflowKind,
} from '../types';
import {
  createInitialRunState,
  createSpeciesRunRecord,
  DEFAULT_RUNS_DIR,
  loadRunState,
  saveFailureSummaryAtomic,
  saveRunStateAtomic,
  type FailureSummary,
  type FailureSummaryEntry,
  type InterruptPoint,
  type RunState,
  type SpeciesRunRecord,
  type SpeciesSeedInput,
} from './state';

export const WORKFLOW_STAGES: Readonly<Record<WorkflowKind, readonly PipelineStage[]>> = {
  add_species: [
    'ingest',
    'synthesize',
    'provenance_check',
    'verify',
    'localize_es',
    'integrate',
  ],
  batch_add: [
    'ingest',
    'synthesize',
    'provenance_check',
    'verify',
    'localize_es',
    'integrate',
  ],
  audit_existing: [
    'ingest',
    'assess_impact',
    'synthesize',
    'provenance_check',
    'verify',
    'localize_es',
    'integrate',
  ],
  investigate_paper: [
    'ingest',
    'assess_impact',
    'synthesize',
    'provenance_check',
    'verify',
    'localize_es',
    'integrate',
  ],
};

export const DEFAULT_ORDERED_STAGES: readonly PipelineStage[] = WORKFLOW_STAGES.add_species;

export function clampConcurrency(value?: number): 1 | 2 {
  const defaultMax = resolvePipelineConfig().maxConcurrency;
  const candidate = value ?? defaultMax;
  if (!Number.isFinite(candidate)) {
    return 2;
  }
  const truncated = Math.trunc(candidate);
  if (truncated <= 1) {
    return 1;
  }
  return 2;
}

export interface StageExecutionContext {
  runId: string;
  workflow: WorkflowKind;
  speciesSlug: string;
  targetSnapshotId: string;
  targetRegionSlug?: string;
  stage: PipelineStage;
  provider: ModelConfig['provider'];
  workItem: WorkItemState;
  completedStages: readonly PipelineStage[];
  verifiedSourceDigest: string | null;
  localizedBundleDigest: string | null;
  revisionCount: number;
  priorFollowUpRoundsUsed?: number;
}

export interface StageExecutionOutcome {
  ok: boolean;
  nextState: WorkItemState;
  durationMs?: number;
  failureKind?: RunnerFailureKind;
  retryExhausted?: boolean;
  ownerInterventionRequired?: boolean;
  requiresRevision?: boolean;
  followUpRoundsExecuted?: number;
  verifiedSourceDigest?: string | null;
  localizedBundleDigest?: string | null;
  telemetry?: Omit<RunTelemetryRecord, 'timestamp'>;
}

export type StageExecutor = (
  context: StageExecutionContext
) => Promise<StageExecutionOutcome>;

export interface OrchestratorRunOptions {
  runId: string;
  workflow?: WorkflowKind;
  provider?: ModelConfig['provider'];
  items?: readonly SpeciesSeedInput[];
  stages?: readonly PipelineStage[];
  resume?: boolean;
  maxConcurrency?: number;
  maxRevisions?: number;
  maxRetries?: number;
  runsDir?: string;
  budgetTracker?: BudgetTracker;
  /** The verifier checks before each invocation, allowing offline checkpoint replay. */
  verifyChecksBudgetPerCall?: boolean;
  simulateInterruptAfterStage?: InterruptPoint;
}

export interface ExecutedStageSummary {
  speciesSlug: string;
  stage: PipelineStage;
  provider: ModelConfig['provider'];
  attempts: number;
}

export interface OrchestratorRunResult {
  status: 'completed' | 'interrupted' | 'blocked' | 'partial_failure';
  state: RunState;
  statePath: string;
  failureSummaryPath?: string;
  executedStages: ExecutedStageSummary[];
  interruptedAtStage?: InterruptPoint;
}

const ZERO_LLM_STAGES: ReadonlySet<PipelineStage> = new Set([
  'provenance_check',
  'integrate',
]);

function isBudgetExemptStage(
  stage: PipelineStage,
  verifyChecksBudgetPerCall: boolean
): boolean {
  if (ZERO_LLM_STAGES.has(stage)) {
    return true;
  }
  return stage === 'verify' && verifyChecksBudgetPerCall;
}

const TERMINAL_BLOCKED_OR_FAILED_STATUSES: ReadonlySet<WorkItemStatus> = new Set([
  'blocked_snapshot_mismatch',
  'blocked_geo_incompatibility',
  'blocked_paywall',
  'blocked_verification_failed',
  'blocked_rate_limit',
  'blocked_budget_exhausted',
  'failed',
]);

export function isTerminalBlockedOrFailed(workItem: WorkItemState): boolean {
  return TERMINAL_BLOCKED_OR_FAILED_STATUSES.has(workItem.status);
}

function isRunHaltingStatus(
  workItem: WorkItemState,
  failureKind?: RunnerFailureKind
): boolean {
  if (
    workItem.status === 'blocked_rate_limit' ||
    workItem.status === 'blocked_budget_exhausted' ||
    failureKind === 'rate_limit' ||
    failureKind === 'auth_error'
  ) {
    return true;
  }
  return workItem.status === 'failed' && workItem.ownerInterventionRequired;
}

function extractDigestUpdates(outcome: StageExecutionOutcome): {
  verifiedSourceDigest?: string | null;
  localizedBundleDigest?: string | null;
} {
  let verifiedSourceDigest = outcome.verifiedSourceDigest;
  let localizedBundleDigest = outcome.localizedBundleDigest;

  if (verifiedSourceDigest === undefined && 'verifiedSourceDigest' in outcome.nextState) {
    verifiedSourceDigest = outcome.nextState.verifiedSourceDigest;
  }
  if (
    localizedBundleDigest === undefined &&
    'localizedBundleDigest' in outcome.nextState
  ) {
    localizedBundleDigest = outcome.nextState.localizedBundleDigest;
  }

  return { verifiedSourceDigest, localizedBundleDigest };
}

function getExpectedDigestForStage(
  stage: PipelineStage,
  record: SpeciesRunRecord
): string | null {
  switch (stage) {
    case 'ingest':
    case 'assess_impact':
      return 'initial';
    case 'synthesize':
    case 'provenance_check':
    case 'verify':
    case 'localize_es':
      return record.verifiedSourceDigest;
    case 'integrate':
      if (!record.verifiedSourceDigest || !record.localizedBundleDigest) {
        return null;
      }
      return `${record.verifiedSourceDigest}:${record.localizedBundleDigest}`;
    case 'revise':
      return null;
  }
}

function isPassingVerdict(verdict?: VerificationVerdict): boolean {
  return verdict === 'pass' || verdict === 'pass_with_caveats';
}

function hasPassingVerificationVerdict(record: SpeciesRunRecord): boolean {
  if (record.workItem.status === 'verified') {
    return isPassingVerdict(record.workItem.verdict);
  }
  if (record.verificationVerdict !== undefined) {
    return isPassingVerdict(record.verificationVerdict);
  }
  if (
    (record.workItem.status === 'localized' || record.workItem.status === 'integrated') &&
    record.completedStages.includes('verify') &&
    record.verifiedSourceDigest !== null &&
    record.stageDigests.verify === record.verifiedSourceDigest
  ) {
    return true;
  }
  return false;
}

function canSkipCompletedStage(
  stage: PipelineStage,
  record: SpeciesRunRecord
): boolean {
  if (!record.completedStages.includes(stage)) {
    return false;
  }
  if ((stage === 'localize_es' || stage === 'integrate') && !hasPassingVerificationVerdict(record)) {
    return false;
  }
  if (stage === 'ingest' || stage === 'assess_impact') {
    return record.stageDigests[stage] === 'initial';
  }
  const expected = getExpectedDigestForStage(stage, record);
  if (expected === null) {
    return false;
  }
  if (stage === 'localize_es' && record.localizedBundleDigest === null) {
    return false;
  }
  return record.stageDigests[stage] === expected;
}

function invalidateDownstreamDigests(record: SpeciesRunRecord): void {
  const downstream = new Set<PipelineStage>([
    'provenance_check',
    'verify',
    'localize_es',
    'integrate',
  ]);
  record.completedStages = record.completedStages.filter((s) => !downstream.has(s));
  for (const stage of downstream) {
    delete record.stageDigests[stage];
  }
  record.localizedBundleDigest = null;
  delete record.verificationVerdict;
}

function describeWorkItemFailure(workItem: WorkItemState): FailureSummaryEntry | null {
  if (!isTerminalBlockedOrFailed(workItem)) {
    return null;
  }
  switch (workItem.status) {
    case 'blocked_snapshot_mismatch':
      return {
        speciesSlug: workItem.speciesSlug,
        status: workItem.status,
        reason: workItem.reason,
        ownerInterventionRequired: false,
        updatedAt: workItem.updatedAt,
      };
    case 'blocked_geo_incompatibility':
      return {
        speciesSlug: workItem.speciesSlug,
        status: workItem.status,
        reason: workItem.reason,
        ownerInterventionRequired: false,
        updatedAt: workItem.updatedAt,
      };
    case 'blocked_paywall':
      return {
        speciesSlug: workItem.speciesSlug,
        status: workItem.status,
        stage: workItem.blockedStage,
        reason: workItem.reason,
        ownerInterventionRequired: false,
        blockedUrls: workItem.blockedUrls,
        updatedAt: workItem.updatedAt,
      };
    case 'blocked_verification_failed':
      return {
        speciesSlug: workItem.speciesSlug,
        status: workItem.status,
        stage: 'verify',
        reason: workItem.reason,
        ownerInterventionRequired: false,
        updatedAt: workItem.updatedAt,
      };
    case 'blocked_budget_exhausted':
    case 'blocked_rate_limit':
      return {
        speciesSlug: workItem.speciesSlug,
        status: workItem.status,
        stage: workItem.blockedStage,
        reason: workItem.reason,
        ownerInterventionRequired: workItem.ownerInterventionRequired,
        updatedAt: workItem.updatedAt,
      };
    case 'failed':
      return {
        speciesSlug: workItem.speciesSlug,
        status: workItem.status,
        stage: workItem.failedStage,
        reason: workItem.message,
        ownerInterventionRequired: workItem.ownerInterventionRequired,
        updatedAt: workItem.updatedAt,
      };
    default:
      return null;
  }
}

export class OrchestratorEngine {
  private readonly stageExecutor: StageExecutor;

  constructor(stageExecutor: StageExecutor) {
    this.stageExecutor = stageExecutor;
  }

  async run(options: OrchestratorRunOptions): Promise<OrchestratorRunResult> {
    const defaults = resolvePipelineConfig();
    const runsDir = options.runsDir ?? DEFAULT_RUNS_DIR;
    const concurrency = clampConcurrency(options.maxConcurrency);
    const maxRevisions = options.maxRevisions ?? defaults.maxRevisions;
    const maxRetries = Math.max(
      0,
      Math.min(1, Math.trunc(options.maxRetries ?? defaults.maxRetries))
    );
    const provider = options.provider ?? defaults.models.research.provider;

    let state: RunState;
    if (options.resume) {
      const loaded = loadRunState(options.runId, runsDir);
      if (!loaded) {
        throw new Error(
          `Cannot resume run "${options.runId}": state.json not found in "${runsDir}".`
        );
      }
      state = loaded;
      state.provider = provider;
      state.ownerInterventionRequired = false;
      delete state.haltedReason;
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
        workflow: options.workflow ?? 'add_species',
        provider,
        items: options.items ?? [],
      });
    }

    const stages = options.stages ?? WORKFLOW_STAGES[state.workflow];
    let statePath = saveRunStateAtomic(state, runsDir);

    const speciesSlugs = Object.keys(state.species);
    const executedStages: ExecutedStageSummary[] = [];
    let interrupted = false;
    let halted = false;
    let nextIndex = 0;

    let checkpointChain: Promise<void> = Promise.resolve();
    const withCheckpointLock = (fn: () => void): Promise<void> => {
      const next = checkpointChain.then(() => {
        fn();
        statePath = saveRunStateAtomic(state, runsDir);
      });
      checkpointChain = next.catch(() => {});
      return next;
    };

    const invokeStageWithGuards = async (
      record: SpeciesRunRecord,
      stage: PipelineStage
    ): Promise<{
      outcome: StageExecutionOutcome;
      attempts: number;
      haltedByBudget: boolean;
    }> => {
      if (options.budgetTracker) {
        const budgetDecision = options.budgetTracker.canInvoke();
        if (
          !budgetDecision.allowed &&
          !(
            budgetDecision.status === 'blocked_budget_exhausted' &&
            isBudgetExemptStage(stage, Boolean(options.verifyChecksBudgetPerCall))
          )
        ) {
          const now = new Date().toISOString();
          return {
            haltedByBudget: true,
            attempts: 0,
            outcome: {
              ok: false,
              failureKind: budgetDecision.code === 'RATE_LIMITED' ? 'rate_limit' : 'budget_exhausted',
              ownerInterventionRequired: true,
              nextState: {
                status: budgetDecision.status,
                speciesSlug: record.speciesSlug,
                blockedStage: stage,
                reason: budgetDecision.reason,
                ownerInterventionRequired: true,
                updatedAt: now,
              },
            },
          };
        }
      }

      let attempts = 0;
      while (true) {
        attempts += 1;
        const startedAt = Date.now();
        let outcome: StageExecutionOutcome;

        try {
          outcome = await this.stageExecutor({
            runId: state.runId,
            workflow: state.workflow,
            speciesSlug: record.speciesSlug,
            targetSnapshotId: record.targetSnapshotId,
            targetRegionSlug: record.targetRegionSlug,
            stage,
            provider,
            workItem: record.workItem,
            completedStages: [...record.completedStages],
            verifiedSourceDigest: record.verifiedSourceDigest,
            localizedBundleDigest: record.localizedBundleDigest,
            revisionCount: record.revisionCount,
            priorFollowUpRoundsUsed:
              record.followUpRoundsByRevision?.[record.revisionCount] ?? 0,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          outcome = {
            ok: false,
            failureKind: 'unknown',
            durationMs: Date.now() - startedAt,
            nextState: {
              status: 'failed',
              speciesSlug: record.speciesSlug,
              failedStage: stage,
              errorCode: 'UNHANDLED_STAGE_ERROR',
              message,
              retryCount: attempts - 1,
              ownerInterventionRequired: false,
              updatedAt: new Date().toISOString(),
            },
          };
        }

        if (options.budgetTracker && outcome.telemetry) {
          const { budgetStatus } = options.budgetTracker.recordCall(outcome.telemetry);
          if (
            !budgetStatus.allowed &&
            !outcome.ok &&
            outcome.failureKind !== 'auth_error' &&
            outcome.failureKind !== 'schema_error'
          ) {
            return {
              haltedByBudget: true,
              attempts,
              outcome: {
                ...outcome,
                failureKind:
                  budgetStatus.code === 'RATE_LIMITED'
                    ? 'rate_limit'
                    : 'budget_exhausted',
                ownerInterventionRequired: true,
                nextState: {
                  status: budgetStatus.status,
                  speciesSlug: record.speciesSlug,
                  blockedStage: stage,
                  reason: budgetStatus.reason,
                  ownerInterventionRequired: true,
                  updatedAt: new Date().toISOString(),
                },
              },
            };
          }
          if (!budgetStatus.allowed && outcome.telemetry.quotaSignal.rateLimited) {
            return {
              haltedByBudget: true,
              attempts,
              outcome: {
                ok: false,
                failureKind: 'rate_limit',
                ownerInterventionRequired: true,
                nextState: {
                  status: 'blocked_rate_limit',
                  speciesSlug: record.speciesSlug,
                  blockedStage: stage,
                  reason: budgetStatus.reason,
                  ownerInterventionRequired: true,
                  updatedAt: new Date().toISOString(),
                },
              },
            };
          }
        }

        if (outcome.ok) {
          return { outcome, attempts, haltedByBudget: false };
        }

        const shouldRetry =
          outcome.failureKind === 'transient_transport' &&
          !outcome.retryExhausted &&
          attempts <= maxRetries;
        if (!shouldRetry) {
          return { outcome, attempts, haltedByBudget: false };
        }
      }
    };

    const recordStageOutcome = async (
      record: SpeciesRunRecord,
      stage: PipelineStage,
      outcome: StageExecutionOutcome,
      attempts: number
    ): Promise<{ shouldStopSpecies: boolean }> => {
      let shouldStopSpecies = false;

      await withCheckpointLock(() => {
        const previousVerifiedDigest = record.verifiedSourceDigest;
        const digestUpdates = extractDigestUpdates(outcome);

        if (digestUpdates.verifiedSourceDigest !== undefined) {
          if (
            previousVerifiedDigest !== null &&
            digestUpdates.verifiedSourceDigest !== previousVerifiedDigest
          ) {
            if (stage === 'verify') {
              const downstreamOfVerify = new Set<PipelineStage>([
                'localize_es',
                'integrate',
              ]);
              record.completedStages = record.completedStages.filter(
                (s) => !downstreamOfVerify.has(s)
              );
              for (const ds of downstreamOfVerify) {
                delete record.stageDigests[ds];
              }
              record.localizedBundleDigest = null;
              delete record.verificationVerdict;
              if (
                digestUpdates.verifiedSourceDigest !== null &&
                record.completedStages.includes('synthesize')
              ) {
                record.stageDigests.synthesize = digestUpdates.verifiedSourceDigest;
              }
              if (
                digestUpdates.verifiedSourceDigest !== null &&
                record.completedStages.includes('provenance_check')
              ) {
                record.stageDigests.provenance_check = digestUpdates.verifiedSourceDigest;
              }
            } else {
              invalidateDownstreamDigests(record);
            }
          }
          record.verifiedSourceDigest = digestUpdates.verifiedSourceDigest;
        }
        if (digestUpdates.localizedBundleDigest !== undefined) {
          record.localizedBundleDigest = digestUpdates.localizedBundleDigest;
        }

        if (
          typeof outcome.followUpRoundsExecuted === 'number' &&
          outcome.followUpRoundsExecuted > 0
        ) {
          const revKey = record.revisionCount;
          const prevForRev = record.followUpRoundsByRevision?.[revKey] ?? 0;
          record.followUpRounds += outcome.followUpRoundsExecuted;
          record.followUpRoundsByRevision = {
            ...(record.followUpRoundsByRevision ?? {}),
            [revKey]: prevForRev + outcome.followUpRoundsExecuted,
          };
        }

        if (outcome.failureKind === 'auth_error') {
          const message =
            outcome.nextState.status === 'failed'
              ? outcome.nextState.message
              : 'Authentication error encountered; owner intervention required.';
          record.workItem = {
            status: 'failed',
            speciesSlug: record.speciesSlug,
            failedStage: stage,
            errorCode: 'AUTH_ERROR',
            message,
            retryCount: Math.max(0, attempts - 1),
            ownerInterventionRequired: true,
            updatedAt: new Date().toISOString(),
          };
          state.ownerInterventionRequired = true;
          state.haltedReason = message;
          halted = true;
          shouldStopSpecies = true;
          return;
        }

        if (
          outcome.failureKind === 'rate_limit' ||
          outcome.nextState.status === 'blocked_rate_limit'
        ) {
          const reason =
            outcome.nextState.status === 'blocked_rate_limit'
              ? outcome.nextState.reason
              : outcome.nextState.status === 'failed'
                ? outcome.nextState.message
                : 'Rate limit or quota cap encountered.';
          record.workItem = {
            status: 'blocked_rate_limit',
            speciesSlug: record.speciesSlug,
            blockedStage: stage,
            reason,
            ownerInterventionRequired: true,
            updatedAt: new Date().toISOString(),
          };
          state.ownerInterventionRequired = true;
          state.haltedReason = reason;
          halted = true;
          shouldStopSpecies = true;
          return;
        }

        record.workItem = outcome.nextState;
        if (outcome.nextState.status === 'verified') {
          record.verificationVerdict = outcome.nextState.verdict;
        } else if (stage === 'verify' && !outcome.ok) {
          delete record.verificationVerdict;
        }

        if (outcome.requiresRevision) {
          // Deterministic provenance/pre-verify revision trigger: do not mark stage completed.
          return;
        }

        if (!outcome.ok || isTerminalBlockedOrFailed(outcome.nextState)) {
          if (isRunHaltingStatus(outcome.nextState, outcome.failureKind)) {
            state.ownerInterventionRequired = true;
            state.haltedReason =
              outcome.nextState.status === 'failed'
                ? outcome.nextState.message
                : outcome.nextState.status === 'blocked_budget_exhausted'
                  ? outcome.nextState.reason
                  : 'Run halted.';
            halted = true;
          }
          shouldStopSpecies = true;
          return;
        }

        if (stage === 'revise') {
          record.revisionCount += 1;
          invalidateDownstreamDigests(record);
          if (record.completedStages.includes('synthesize') && record.verifiedSourceDigest) {
            record.stageDigests.synthesize = record.verifiedSourceDigest;
          }
        } else {
          if (!record.completedStages.includes(stage)) {
            record.completedStages.push(stage);
          }
          const stageDigest =
            getExpectedDigestForStage(stage, record) ?? 'unhashed';
          record.stageDigests[stage] = stageDigest;
        }

        record.stageHistory.push({
          stage,
          provider,
          completedAt: new Date().toISOString(),
          durationMs: outcome.durationMs,
          ...(record.stageDigests[stage]
            ? { digest: record.stageDigests[stage] }
            : {}),
        });

        executedStages.push({
          speciesSlug: record.speciesSlug,
          stage,
          provider,
          attempts,
        });

        if (outcome.nextState.status === 'no_update_justified') {
          shouldStopSpecies = true;
          return;
        }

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

      return { shouldStopSpecies };
    };

    const runRevisionCycle = async (
      record: SpeciesRunRecord,
      initialNeedsProvenanceRevision = false
    ): Promise<{ resolved: boolean }> => {
      let needsProvenanceRevision = initialNeedsProvenanceRevision;
      while (
        !interrupted &&
        !halted &&
        (needsProvenanceRevision ||
          (record.workItem.status === 'verified' &&
            record.workItem.verdict === 'needs_revision') ||
          record.verificationVerdict === 'needs_revision')
      ) {
        const triggeredByProvenance = needsProvenanceRevision;
        needsProvenanceRevision = false;

        if (record.revisionCount >= maxRevisions) {
          await withCheckpointLock(() => {
            record.workItem = {
              status: 'blocked_verification_failed',
              speciesSlug: record.speciesSlug,
              targetSnapshotId: record.targetSnapshotId,
              verificationReportPath:
                record.workItem.status === 'verified'
                  ? record.workItem.verificationReportPath
                  : record.workItem.status === 'provenance_checked'
                    ? record.workItem.provenanceReportPath
                    : '',
              verdict: 'needs_revision',
              revisionCount: record.revisionCount,
              reason: triggeredByProvenance
                ? `Exceeded maxRevisions (${maxRevisions}) after deterministic provenance gate failures.`
                : `Exceeded maxRevisions (${maxRevisions}) with needs_revision verdict.`,
              updatedAt: new Date().toISOString(),
            };
          });
          return { resolved: false };
        }

        const reviseExec = await invokeStageWithGuards(record, 'revise');
        const reviseStatus = await recordStageOutcome(
          record,
          'revise',
          reviseExec.outcome,
          reviseExec.attempts
        );
        if (reviseStatus.shouldStopSpecies || interrupted || halted) {
          return { resolved: false };
        }

        if (stages.includes('provenance_check')) {
          if (interrupted || halted) {
            return { resolved: false };
          }
          const provExec = await invokeStageWithGuards(record, 'provenance_check');
          const provStatus = await recordStageOutcome(
            record,
            'provenance_check',
            provExec.outcome,
            provExec.attempts
          );
          if (provStatus.shouldStopSpecies || interrupted || halted) {
            return { resolved: false };
          }
          if (provExec.outcome.requiresRevision) {
            needsProvenanceRevision = true;
            continue;
          }
        }

        if (stages.includes('verify')) {
          if (interrupted || halted) {
            return { resolved: false };
          }
          const verifyExec = await invokeStageWithGuards(record, 'verify');
          const verifyStatus = await recordStageOutcome(
            record,
            'verify',
            verifyExec.outcome,
            verifyExec.attempts
          );
          if (verifyStatus.shouldStopSpecies || interrupted || halted) {
            return { resolved: false };
          }
        }
      }

      if (
        record.workItem.status === 'verified' &&
        record.workItem.verdict === 'fail'
      ) {
        await withCheckpointLock(() => {
          record.workItem = {
            status: 'blocked_verification_failed',
            speciesSlug: record.speciesSlug,
            targetSnapshotId: record.targetSnapshotId,
            verificationReportPath:
              record.workItem.status === 'verified'
                ? record.workItem.verificationReportPath
                : '',
            verdict: 'fail',
            revisionCount: record.revisionCount,
            reason: 'Verification verdict was fail.',
            updatedAt: new Date().toISOString(),
          };
        });
        return { resolved: false };
      }

      return { resolved: true };
    };

    const processSpecies = async (speciesSlug: string): Promise<void> => {
      const record: SpeciesRunRecord = state.species[speciesSlug];
      if (
        !record ||
        isTerminalBlockedOrFailed(record.workItem) ||
        record.workItem.status === 'no_update_justified'
      ) {
        return;
      }

      for (const stage of stages) {
        if (interrupted || halted) {
          return;
        }
        if (canSkipCompletedStage(stage, record)) {
          if (stage === 'verify') {
            const { resolved } = await runRevisionCycle(record);
            if (!resolved || interrupted || halted) {
              return;
            }
          }
          continue;
        }

        if (
          (stage === 'localize_es' || stage === 'integrate') &&
          !hasPassingVerificationVerdict(record)
        ) {
          const verdict: VerificationVerdict =
            record.workItem.status === 'verified'
              ? record.workItem.verdict
              : (record.verificationVerdict ?? 'fail');
          await withCheckpointLock(() => {
            record.workItem = {
              status: 'blocked_verification_failed',
              speciesSlug: record.speciesSlug,
              targetSnapshotId: record.targetSnapshotId,
              verificationReportPath:
                record.workItem.status === 'verified'
                  ? record.workItem.verificationReportPath
                  : '',
              verdict,
              revisionCount: record.revisionCount,
              reason: `Cannot run ${stage} without a passing verification verdict (status=${record.workItem.status}, verdict=${verdict}).`,
              updatedAt: new Date().toISOString(),
            };
          });
          return;
        }

        const exec = await invokeStageWithGuards(record, stage);
        const { shouldStopSpecies } = await recordStageOutcome(
          record,
          stage,
          exec.outcome,
          exec.attempts
        );

        if (shouldStopSpecies || interrupted || halted) {
          return;
        }

        if (stage === 'provenance_check' && exec.outcome.requiresRevision) {
          const { resolved } = await runRevisionCycle(record, true);
          if (!resolved || interrupted || halted) {
            return;
          }
        }

        if (stage === 'verify') {
          const { resolved } = await runRevisionCycle(record);
          if (!resolved || interrupted || halted) {
            return;
          }
        }
      }
    };

    const workerCount = Math.min(concurrency, speciesSlugs.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (!interrupted && !halted) {
        const index = nextIndex;
        nextIndex += 1;
        if (index >= speciesSlugs.length) {
          return;
        }
        await processSpecies(speciesSlugs[index]);
      }
    });

    await Promise.all(workers);

    const failureEntries = Object.values(state.species)
      .map((record) => describeWorkItemFailure(record.workItem))
      .filter((entry): entry is FailureSummaryEntry => entry !== null);

    let failureSummaryPath: string | undefined;
    if (failureEntries.length > 0) {
      const summary: FailureSummary = {
        schemaVersion: 1,
        runId: state.runId,
        generatedAt: new Date().toISOString(),
        runStatus: halted ? 'blocked' : 'partial_failure',
        ownerInterventionRequired:
          state.ownerInterventionRequired ||
          failureEntries.some((entry) => entry.ownerInterventionRequired),
        ...(state.haltedReason ? { haltedReason: state.haltedReason } : {}),
        entries: failureEntries,
      };
      failureSummaryPath = saveFailureSummaryAtomic(summary, runsDir);
    }

    if (interrupted && state.interruptedAtStage) {
      return {
        status: 'interrupted',
        state,
        statePath,
        ...(failureSummaryPath ? { failureSummaryPath } : {}),
        executedStages,
        interruptedAtStage: state.interruptedAtStage,
      };
    }

    if (halted) {
      return {
        status: 'blocked',
        state,
        statePath,
        ...(failureSummaryPath ? { failureSummaryPath } : {}),
        executedStages,
      };
    }

    if (failureEntries.length > 0) {
      const allBlocked = failureEntries.every((entry) =>
        entry.status.startsWith('blocked_')
      );
      return {
        status: allBlocked ? 'blocked' : 'partial_failure',
        state,
        statePath,
        ...(failureSummaryPath ? { failureSummaryPath } : {}),
        executedStages,
      };
    }

    return {
      status: 'completed',
      state,
      statePath,
      executedStages,
    };
  }
}
