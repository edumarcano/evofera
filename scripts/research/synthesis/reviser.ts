import type {
  ResolveModelConfigOptions,
  RoleModelOverrides,
} from '../config/defaults';
import type { HeadlessRunner, HeadlessRunnerResult } from '../runners/types';
import type { SeedDossier } from '../schemas/dossier';
import {
  StrictSynthesisDraftSchema,
  type ResearchDraft,
  type StrictSynthesisDraft,
} from '../schemas/draft';
import type { VerificationReport } from '../schemas/verification';
import type { ModelConfig, PipelineStage, RunTelemetryRecord } from '../types';
import type { VerificationEvidenceBundle } from '../verify/retrieve';
import { buildRevisionPrompt, type ProvenanceIssueInput } from './prompts';
import {
  computeDraftDigest,
  executeStrictRunnerStage,
  mapDraftWithAttribution,
  validateDraftIdentity,
  validateDraftMediaReferences,
} from './synthesizer';

export interface ReviseSpeciesOptions {
  runner?: HeadlessRunner;
  runId?: string;
  modelOverrides?: Partial<ModelConfig> | RoleModelOverrides;
  modelConfigOptions?: ResolveModelConfigOptions;
  timeoutMs?: number;
  maxRetries?: number;
  provenanceIssues?: readonly ProvenanceIssueInput[];
  verifyEvidence?: VerificationEvidenceBundle;
  mediaAssets?: readonly { id: string }[];
  onCallTelemetry?: (telemetry: Omit<RunTelemetryRecord, 'timestamp'>) => void;
}

export interface ReviseSpeciesResult {
  draft: ResearchDraft;
  strictDraft: StrictSynthesisDraft;
  previousVerifiedSourceDigest: string;
  verifiedSourceDigest: string;
  localizedBundleDigest: null;
  digestsInvalidated: true;
  invalidatedStages: readonly PipelineStage[];
  modelConfig: ModelConfig;
  runnerResult: HeadlessRunnerResult;
  telemetry: Omit<RunTelemetryRecord, 'timestamp'>;
  attempts: number;
}

const DOWNSTREAM_STAGES_TO_RECOMPUTE: readonly PipelineStage[] = [
  'provenance_check',
  'verify',
  'localize_es',
  'integrate',
];

/**
 * Invokes the research worker to repair defects flagged in a VerificationReport
 * and deterministic provenance checks, recomputing `verifiedSourceDigest` and
 * invalidating downstream verification/localization digests.
 */
export async function reviseSpeciesDraft(
  dossier: SeedDossier,
  priorDraft: ResearchDraft,
  verificationReport: VerificationReport,
  options: ReviseSpeciesOptions = {}
): Promise<ReviseSpeciesResult> {
  const provenanceIssues = options.provenanceIssues ?? [];
  const prompt = buildRevisionPrompt(
    dossier,
    priorDraft,
    verificationReport,
    provenanceIssues,
    options.verifyEvidence
  );
  const runId = options.runId ?? `revise-${dossier.speciesSlug}`;

  const outcome = await executeStrictRunnerStage({
    runner: options.runner,
    runId,
    stage: 'revise',
    role: 'research',
    speciesSlug: dossier.speciesSlug,
    prompt,
    schema: StrictSynthesisDraftSchema,
    modelOverrides: options.modelOverrides,
    modelConfigOptions: options.modelConfigOptions,
    timeoutMs: options.timeoutMs,
    maxRetries: options.maxRetries,
    onCallTelemetry: options.onCallTelemetry,
  });

  const revisedDraft = mapDraftWithAttribution(
    outcome.parsed,
    dossier.sources,
    options.verifyEvidence
  );
  validateDraftIdentity(revisedDraft, dossier);
  validateDraftMediaReferences(revisedDraft, dossier, options.mediaAssets);

  const previousVerifiedSourceDigest = computeDraftDigest(priorDraft);
  const verifiedSourceDigest = computeDraftDigest(revisedDraft);

  return {
    draft: revisedDraft,
    strictDraft: outcome.parsed,
    previousVerifiedSourceDigest,
    verifiedSourceDigest,
    localizedBundleDigest: null,
    digestsInvalidated: true,
    invalidatedStages: DOWNSTREAM_STAGES_TO_RECOMPUTE,
    modelConfig: outcome.modelConfig,
    runnerResult: outcome.runnerResult,
    telemetry: outcome.telemetry,
    attempts: outcome.attempts,
  };
}
