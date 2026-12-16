import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  RunnerProvider,
  WorkItemStage,
  WorkItemState,
} from '../types';

export const DEFAULT_RUNS_DIR = path.resolve(
  process.cwd(),
  'tmp',
  'phase-5a',
  'runs'
);

export interface StageExecutionRecord {
  stage: WorkItemStage;
  provider: RunnerProvider;
  completedAt: string;
  durationMs?: number;
}

export interface SpeciesRunRecord {
  speciesSlug: string;
  targetSnapshotId: string;
  workItem: WorkItemState;
  completedStages: WorkItemStage[];
  stageHistory: StageExecutionRecord[];
  interruptedAtStage?: WorkItemStage;
}

export interface InterruptPoint {
  speciesSlug: string;
  stage: WorkItemStage;
}

export interface RunState {
  runId: string;
  provider: RunnerProvider;
  createdAt: string;
  updatedAt: string;
  interruptedAtStage?: InterruptPoint;
  species: Record<string, SpeciesRunRecord>;
}

export interface SpeciesSeedInput {
  speciesSlug: string;
  targetSnapshotId: string;
}

function assertSafeRunId(runId: string): void {
  if (
    !runId ||
    runId.includes('..') ||
    runId.includes('/') ||
    runId.includes('\\')
  ) {
    throw new Error(`Invalid runId "${runId}": must be a non-empty single path segment.`);
  }
}

export function getRunDir(
  runId: string,
  runsDir: string = DEFAULT_RUNS_DIR
): string {
  assertSafeRunId(runId);
  return path.join(runsDir, runId);
}

export function getRunStatePath(
  runId: string,
  runsDir: string = DEFAULT_RUNS_DIR
): string {
  return path.join(getRunDir(runId, runsDir), 'state.json');
}

export function createSpeciesRunRecord(
  seed: SpeciesSeedInput,
  now: string = new Date().toISOString()
): SpeciesRunRecord {
  return {
    speciesSlug: seed.speciesSlug,
    targetSnapshotId: seed.targetSnapshotId,
    workItem: {
      status: 'pending',
      speciesSlug: seed.speciesSlug,
      targetSnapshotId: seed.targetSnapshotId,
      updatedAt: now,
    },
    completedStages: [],
    stageHistory: [],
  };
}

export function createInitialRunState(options: {
  runId: string;
  provider: RunnerProvider;
  items: readonly SpeciesSeedInput[];
}): RunState {
  assertSafeRunId(options.runId);
  const now = new Date().toISOString();
  const species: Record<string, SpeciesRunRecord> = {};

  for (const item of options.items) {
    species[item.speciesSlug] = createSpeciesRunRecord(item, now);
  }

  return {
    runId: options.runId,
    provider: options.provider,
    createdAt: now,
    updatedAt: now,
    species,
  };
}

export function loadRunState(
  runId: string,
  runsDir: string = DEFAULT_RUNS_DIR
): RunState | null {
  const statePath = getRunStatePath(runId, runsDir);
  if (!fs.existsSync(statePath)) {
    return null;
  }

  const raw = fs.readFileSync(statePath, 'utf8');
  const parsed = JSON.parse(raw) as RunState;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    typeof parsed.runId !== 'string' ||
    typeof parsed.species !== 'object' ||
    parsed.species === null
  ) {
    throw new Error(`Corrupt run state at "${statePath}".`);
  }

  return parsed;
}

export function saveRunStateAtomic(
  state: RunState,
  runsDir: string = DEFAULT_RUNS_DIR
): string {
  const statePath = getRunStatePath(state.runId, runsDir);
  const dirPath = path.dirname(statePath);
  fs.mkdirSync(dirPath, { recursive: true });

  const rand = crypto.randomBytes(6).toString('hex');
  const tmpPath = `${statePath}.tmp.${process.pid}.${rand}`;

  const payload: RunState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };

  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    fs.renameSync(tmpPath, statePath);
  } catch (err) {
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      // Best-effort cleanup of temp file on write/rename failure.
    }
    throw err;
  }

  return statePath;
}
