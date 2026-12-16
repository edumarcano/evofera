export type RunnerProvider = 'codex' | 'antigravity';

export type WorkItemStage =
  | 'ingest'
  | 'synthesize'
  | 'verify'
  | 'localize_es'
  | 'integrate_candidate';

export type WorkItemState =
  | {
      status: 'pending';
      speciesSlug: string;
      targetSnapshotId: string;
      updatedAt: string;
    }
  | {
      status: 'ingested';
      speciesSlug: string;
      targetSnapshotId: string;
      seedDossierPath: string;
      sourceCount: number;
      updatedAt: string;
    }
  | {
      status: 'synthesized';
      speciesSlug: string;
      targetSnapshotId: string;
      draftPath: string;
      doiCoverageRatio: number;
      updatedAt: string;
    }
  | {
      status: 'verified';
      speciesSlug: string;
      targetSnapshotId: string;
      verificationReportPath: string;
      claimCount: number;
      updatedAt: string;
    }
  | {
      status: 'localized';
      speciesSlug: string;
      targetSnapshotId: string;
      localizedDraftPath: string;
      locale: 'es';
      updatedAt: string;
    }
  | {
      status: 'candidate_validated';
      speciesSlug: string;
      targetSnapshotId: string;
      bundlePath: string;
      validatedAt: string;
      updatedAt: string;
    }
  | {
      status: 'blocked_paywall';
      speciesSlug: string;
      blockedStage: WorkItemStage;
      blockedUrls: string[];
      reason: string;
      updatedAt: string;
    }
  | {
      status: 'blocked_snapshot_mismatch';
      speciesSlug: string;
      expectedSnapshotId: string;
      observedAgeRangeMa: [number, number];
      reason: string;
      updatedAt: string;
    }
  | {
      status: 'failed';
      speciesSlug: string;
      failedStage: WorkItemStage;
      errorCode: string;
      message: string;
      retryCount: number;
      updatedAt: string;
    };

export type StageTimeoutMap = Record<WorkItemStage, number>;

export interface QuotaBudgetConfig {
  perGateCallCap: number;
  reserveThresholdPct: number;
  maxRetries: number;
  stageTimeoutsMs: StageTimeoutMap;
}

export const DEFAULT_STAGE_TIMEOUTS_MS: StageTimeoutMap = {
  ingest: 120_000,
  synthesize: 180_000,
  verify: 180_000,
  localize_es: 120_000,
  integrate_candidate: 90_000,
};

export function createQuotaBudgetConfig(
  perGateCallCap: number,
  overrides?: Partial<Omit<QuotaBudgetConfig, 'perGateCallCap' | 'stageTimeoutsMs'>> & {
    stageTimeoutsMs?: Partial<StageTimeoutMap>;
  }
): QuotaBudgetConfig {
  return {
    perGateCallCap,
    reserveThresholdPct: overrides?.reserveThresholdPct ?? 35,
    maxRetries: overrides?.maxRetries ?? 1,
    stageTimeoutsMs: {
      ...DEFAULT_STAGE_TIMEOUTS_MS,
      ...overrides?.stageTimeoutsMs,
    },
  };
}

export interface QuotaSignal {
  remainingPct: number | null;
  rateLimited: boolean;
  note?: string;
}

export type TelemetryMeasurementSource = 'measured' | 'estimated' | 'unavailable';

export interface RunTelemetryRecord {
  runId: string;
  gate: string;
  provider: RunnerProvider;
  model: string;
  reasoningEffort: string;
  isolationMode: 'external_tmpdir' | 'repo_worktree' | 'none';
  durationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  quotaSignal: QuotaSignal;
  measurementSource: TelemetryMeasurementSource;
  exitCode: number | null;
  schemaValid: boolean;
  ownerInterventionRequired: boolean;
  timestamp?: string;
  stage?: WorkItemStage;
  error?: string;
}
