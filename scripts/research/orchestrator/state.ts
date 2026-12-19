import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  ModelConfig,
  PipelineStage,
  VerificationVerdict,
  WorkItemState,
  WorkItemStatus,
  WorkflowKind,
} from '../types';

export const DEFAULT_RUNS_DIR = path.resolve(
  process.cwd(),
  'tmp',
  'research',
  'runs'
);

export interface StageExecutionRecord {
  stage: PipelineStage;
  provider: ModelConfig['provider'];
  completedAt: string;
  durationMs?: number;
  digest?: string;
}

export interface SpeciesRunRecord {
  speciesSlug: string;
  targetSnapshotId: string;
  targetRegionSlug?: string;
  workItem: WorkItemState;
  completedStages: PipelineStage[];
  stageHistory: StageExecutionRecord[];
  verifiedSourceDigest: string | null;
  localizedBundleDigest: string | null;
  stageDigests: Partial<Record<PipelineStage, string>>;
  revisionCount: number;
  followUpRounds: number;
  followUpRoundsByRevision?: Record<number, number>;
  verificationVerdict?: VerificationVerdict;
  interruptedAtStage?: PipelineStage;
}

export interface InterruptPoint {
  speciesSlug: string;
  stage: PipelineStage;
}

export interface RunState {
  schemaVersion: 1;
  runId: string;
  workflow: WorkflowKind;
  provider: ModelConfig['provider'];
  createdAt: string;
  updatedAt: string;
  ownerInterventionRequired: boolean;
  haltedReason?: string;
  interruptedAtStage?: InterruptPoint;
  species: Record<string, SpeciesRunRecord>;
}

export interface SpeciesSeedInput {
  speciesSlug: string;
  targetSnapshotId: string;
  targetRegionSlug?: string;
}

export interface FailureSummaryEntry {
  speciesSlug: string;
  status: WorkItemStatus;
  stage?: PipelineStage;
  reason: string;
  ownerInterventionRequired: boolean;
  blockedUrls?: string[];
  updatedAt: string;
}

export interface FailureSummary {
  schemaVersion: 1;
  runId: string;
  generatedAt: string;
  runStatus: 'blocked' | 'partial_failure';
  ownerInterventionRequired: boolean;
  haltedReason?: string;
  entries: FailureSummaryEntry[];
}

function assertSafeRunId(runId: string): void {
  if (
    !runId ||
    runId.trim().length === 0 ||
    runId.includes('..') ||
    runId.includes('/') ||
    runId.includes('\\')
  ) {
    throw new Error(
      `Invalid runId "${runId}": must be a non-empty single path segment.`
    );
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

export function getFailureSummaryPath(
  runId: string,
  runsDir: string = DEFAULT_RUNS_DIR
): string {
  return path.join(getRunDir(runId, runsDir), 'failure-summary.json');
}

/**
 * Persists a JSON payload using strict write-temp-fsync-rename so crash recovery
 * never observes a half-written file.
 */
export function atomicWriteJsonFile(filePath: string, data: unknown): string {
  const dirPath = path.dirname(filePath);
  fs.mkdirSync(dirPath, { recursive: true });

  const rand = crypto.randomBytes(6).toString('hex');
  const tmpPath = `${filePath}.tmp.${process.pid}.${rand}`;
  const serialized = `${JSON.stringify(data, null, 2)}\n`;

  let fd: number | undefined;
  try {
    fd = fs.openSync(tmpPath, 'w');
    fs.writeFileSync(fd, serialized, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Best-effort close on failure.
      }
    }
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      // Best-effort cleanup of temp file.
    }
    throw err;
  }

  return filePath;
}

export function createSpeciesRunRecord(
  seed: SpeciesSeedInput,
  now: string = new Date().toISOString()
): SpeciesRunRecord {
  return {
    speciesSlug: seed.speciesSlug,
    targetSnapshotId: seed.targetSnapshotId,
    ...(seed.targetRegionSlug ? { targetRegionSlug: seed.targetRegionSlug } : {}),
    workItem: {
      status: 'pending',
      speciesSlug: seed.speciesSlug,
      targetSnapshotId: seed.targetSnapshotId,
      ...(seed.targetRegionSlug ? { targetRegionSlug: seed.targetRegionSlug } : {}),
      updatedAt: now,
    },
    completedStages: [],
    stageHistory: [],
    verifiedSourceDigest: null,
    localizedBundleDigest: null,
    stageDigests: {},
    revisionCount: 0,
    followUpRounds: 0,
    followUpRoundsByRevision: {},
  };
}

export function createInitialRunState(options: {
  runId: string;
  workflow?: WorkflowKind;
  provider?: ModelConfig['provider'];
  items: readonly SpeciesSeedInput[];
}): RunState {
  assertSafeRunId(options.runId);
  const now = new Date().toISOString();
  const species: Record<string, SpeciesRunRecord> = {};

  for (const item of options.items) {
    species[item.speciesSlug] = createSpeciesRunRecord(item, now);
  }

  return {
    schemaVersion: 1,
    runId: options.runId,
    workflow: options.workflow ?? 'add_species',
    provider: options.provider ?? 'codex',
    createdAt: now,
    updatedAt: now,
    ownerInterventionRequired: false,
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
  const payload: RunState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  return atomicWriteJsonFile(statePath, payload);
}

export function saveFailureSummaryAtomic(
  summary: FailureSummary,
  runsDir: string = DEFAULT_RUNS_DIR
): string {
  const summaryPath = getFailureSummaryPath(summary.runId, runsDir);
  return atomicWriteJsonFile(summaryPath, summary);
}

export function loadFailureSummary(
  runId: string,
  runsDir: string = DEFAULT_RUNS_DIR
): FailureSummary | null {
  const summaryPath = getFailureSummaryPath(runId, runsDir);
  if (!fs.existsSync(summaryPath)) {
    return null;
  }
  const raw = fs.readFileSync(summaryPath, 'utf8');
  return JSON.parse(raw) as FailureSummary;
}
