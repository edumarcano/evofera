export type WorkflowKind =
  | 'add_species'
  | 'batch_add'
  | 'audit_existing'
  | 'investigate_paper';

export type PipelineStage =
  | 'ingest'
  | 'assess_impact'
  | 'synthesize'
  | 'provenance_check'
  | 'verify'
  | 'revise'
  | 'localize_es'
  | 'integrate';

export type WorkItemStatus =
  | 'pending'
  | 'ingested'
  | 'impact_assessed'
  | 'synthesized'
  | 'provenance_checked'
  | 'verified'
  | 'localized'
  | 'integrated'
  | 'no_update_justified'
  | 'blocked_snapshot_mismatch'
  | 'blocked_geo_incompatibility'
  | 'blocked_paywall'
  | 'blocked_verification_failed'
  | 'blocked_rate_limit'
  | 'blocked_budget_exhausted'
  | 'failed';

export type WorkerRole = 'research' | 'verify' | 'localize';

export type ReasoningEffort = 'low' | 'medium' | 'high' | 'xhigh';

export interface ModelConfig {
  provider: 'codex';
  model: string;
  reasoningEffort: ReasoningEffort;
}

export interface ResearchCitation {
  label: string;
  url?: string;
  doi?: string;
  year?: number;
}

export type OaStatus = 'open' | 'closed' | 'unknown';

export type RetrievedContentLevel = 'full_text' | 'abstract' | 'metadata_only';

export type PdfExtractionStatus =
  | 'extracted_full_text'
  | 'partially_extracted'
  | 'scanned_image_only'
  | 'encrypted_or_corrupt'
  | 'fetch_blocked_or_paywalled'
  | 'not_applicable';

export type AccessStatus =
  | 'open_access'
  | 'abstract_only'
  | 'paywalled'
  | 'metadata_only';

export type CoordinateProvenanceBasis =
  | 'source_reported'
  | 'pbdb_verified'
  | 'gazetteer_centroid'
  | 'unavailable';

export interface CoordinateProvenance {
  basis: CoordinateProvenanceBasis;
  sourceUrl: string | null;
  note: string | null;
}

export type GeoCompatibilityStatus =
  | 'compatible'
  | 'incompatible'
  | 'insufficient_evidence';

export type ProviderDiagnosticStatus = 'ok' | 'error' | 'empty';

export interface ProviderDiagnostic {
  provider: string;
  status: ProviderDiagnosticStatus;
  message?: string;
  resultCount?: number;
}

export type VerificationVerdict =
  | 'pass'
  | 'pass_with_caveats'
  | 'needs_revision'
  | 'fail';

export type ClaimVerificationStatus =
  | 'verified_supported'
  | 'source_inaccessible'
  | 'overstated_certainty'
  | 'understated_certainty'
  | 'unsupported_or_contradicted';

export type WorkItemState =
  | {
      status: 'pending';
      speciesSlug: string;
      targetSnapshotId: string;
      targetRegionSlug?: string;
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
      status: 'impact_assessed';
      speciesSlug: string;
      targetSnapshotId: string;
      impactAssessmentPath: string;
      updateJustified: boolean;
      updatedAt: string;
    }
  | {
      status: 'synthesized';
      speciesSlug: string;
      targetSnapshotId: string;
      draftPath: string;
      verifiedSourceDigest: string;
      updatedAt: string;
    }
  | {
      status: 'provenance_checked';
      speciesSlug: string;
      targetSnapshotId: string;
      draftPath: string;
      provenanceReportPath: string;
      verifiedSourceDigest: string;
      updatedAt: string;
    }
  | {
      status: 'verified';
      speciesSlug: string;
      targetSnapshotId: string;
      verificationReportPath: string;
      verdict: VerificationVerdict;
      revisionCount: number;
      verifiedSourceDigest: string;
      updatedAt: string;
    }
  | {
      status: 'localized';
      speciesSlug: string;
      targetSnapshotId: string;
      localizedBundlePath: string;
      verifiedSourceDigest: string;
      localizedBundleDigest: string;
      updatedAt: string;
    }
  | {
      status: 'integrated';
      speciesSlug: string;
      targetSnapshotId: string;
      bundlePath: string;
      verifiedSourceDigest: string;
      localizedBundleDigest: string;
      integratedAt: string;
      updatedAt: string;
    }
  | {
      status: 'no_update_justified';
      speciesSlug: string;
      targetSnapshotId: string;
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
      status: 'blocked_geo_incompatibility';
      speciesSlug: string;
      targetSnapshotId: string;
      targetRegionSlug: string;
      reason: string;
      updatedAt: string;
    }
  | {
      status: 'blocked_paywall';
      speciesSlug: string;
      blockedStage: PipelineStage;
      blockedUrls: string[];
      reason: string;
      updatedAt: string;
    }
  | {
      status: 'blocked_verification_failed';
      speciesSlug: string;
      targetSnapshotId: string;
      verificationReportPath: string;
      verdict: VerificationVerdict;
      revisionCount: number;
      reason: string;
      updatedAt: string;
    }
  | {
      status: 'blocked_rate_limit';
      speciesSlug: string;
      blockedStage: PipelineStage;
      reason: string;
      ownerInterventionRequired: boolean;
      updatedAt: string;
    }
  | {
      status: 'blocked_budget_exhausted';
      speciesSlug: string;
      blockedStage: PipelineStage;
      reason: string;
      ownerInterventionRequired: boolean;
      updatedAt: string;
    }
  | {
      status: 'failed';
      speciesSlug: string;
      failedStage: PipelineStage;
      errorCode: string;
      message: string;
      retryCount: number;
      ownerInterventionRequired: boolean;
      updatedAt: string;
    };

export interface QuotaSignal {
  remainingPct: number | null;
  rateLimited: boolean;
  note?: string;
}

export type TelemetryMeasurementSource = 'measured' | 'estimated' | 'unavailable';

export interface RunTelemetryRecord {
  runId: string;
  stage: PipelineStage;
  role: WorkerRole;
  speciesSlug?: string;
  provider: ModelConfig['provider'];
  model: string;
  reasoningEffort: ReasoningEffort;
  isolationMode: 'external_tmpdir' | 'none';
  durationMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  totalTokens: number | null;
  quotaSignal: QuotaSignal;
  measurementSource: TelemetryMeasurementSource;
  exitCode: number | null;
  schemaValid: boolean;
  configUnchanged: boolean;
  ownerInterventionRequired: boolean;
  timestamp: string;
  error?: string;
}

export type StageTimeoutsMs = Record<PipelineStage, number>;

export interface BudgetCaps {
  maxCalls: number;
  maxTokens: number;
}

export interface PipelineConfig {
  models: Record<WorkerRole, ModelConfig>;
  stageTimeoutsMs: StageTimeoutsMs;
  maxRevisions: number;
  maxFollowUpRounds: number;
  maxFollowUpRequests: number;
  maxConcurrency: number;
  maxRetries: number;
  budget: BudgetCaps;
}
