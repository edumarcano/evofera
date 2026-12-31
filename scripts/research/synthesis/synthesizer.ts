import type { z } from 'zod';
import {
  resolveModelConfig,
  resolvePipelineConfig,
  type ResolveModelConfigOptions,
  type RoleModelOverrides,
} from '../config/defaults';
import { CodexRunner } from '../runners/codex-runner';
import {
  invokeWithRetry,
  type HeadlessRunner,
  type HeadlessRunnerResult,
  type RunnerFailureKind,
} from '../runners/types';
import type { SeedDossier, SeedSourceEntry } from '../schemas/dossier';
import {
  mapStrictDraftToResearchDraft,
  StrictSynthesisDraftSchema,
  type ResearchDraft,
  type StrictSynthesisDraft,
} from '../schemas/draft';
import { canonicalSha256 } from '../schemas/evidence';
import { toStrictOpenAiJsonSchema } from '../schemas/strict';
import type {
  ModelConfig,
  PipelineStage,
  RunTelemetryRecord,
  WorkerRole,
} from '../types';
import { citationLookup } from '../verify/citations';
import type { VerificationEvidenceBundle } from '../verify/retrieve';
import { buildSynthesisPrompt, type SynthesisPromptOptions } from './prompts';

export class SynthesisMediaValidationError extends Error {
  readonly hallucinatedMediaIds: string[];

  constructor(hallucinatedMediaIds: string[], details: string) {
    super(details);
    this.name = 'SynthesisMediaValidationError';
    this.hallucinatedMediaIds = hallucinatedMediaIds;
  }
}

export class StageRunnerError extends Error {
  readonly stage: PipelineStage;
  readonly failureKind: RunnerFailureKind;
  readonly ownerInterventionRequired: boolean;
  readonly runnerResult?: HeadlessRunnerResult;
  readonly telemetry: Omit<RunTelemetryRecord, 'timestamp'>;

  constructor(params: {
    stage: PipelineStage;
    message: string;
    failureKind: RunnerFailureKind;
    ownerInterventionRequired: boolean;
    runnerResult?: HeadlessRunnerResult;
    telemetry: Omit<RunTelemetryRecord, 'timestamp'>;
  }) {
    super(params.message);
    this.name = 'StageRunnerError';
    this.stage = params.stage;
    this.failureKind = params.failureKind;
    this.ownerInterventionRequired = params.ownerInterventionRequired;
    this.runnerResult = params.runnerResult;
    this.telemetry = params.telemetry;
  }
}

export interface StrictRunnerStageOptions<TSchema extends z.ZodType> {
  runner?: HeadlessRunner;
  runId: string;
  stage: PipelineStage;
  role: WorkerRole;
  speciesSlug?: string;
  prompt: string;
  schema: TSchema;
  modelOverrides?: Partial<ModelConfig> | RoleModelOverrides;
  modelConfigOptions?: ResolveModelConfigOptions;
  timeoutMs?: number;
  maxRetries?: number;
  onCallTelemetry?: (telemetry: Omit<RunTelemetryRecord, 'timestamp'>) => void;
}

export interface StrictRunnerStageOutcome<T> {
  parsed: T;
  modelConfig: ModelConfig;
  runnerResult: HeadlessRunnerResult;
  telemetry: Omit<RunTelemetryRecord, 'timestamp'>;
  attempts: number;
}

export function buildStageTelemetry(params: {
  runId: string;
  stage: PipelineStage;
  role: WorkerRole;
  speciesSlug?: string;
  modelConfig: ModelConfig;
  runnerResult: HeadlessRunnerResult;
  schemaValid: boolean;
  error?: string;
}): Omit<RunTelemetryRecord, 'timestamp'> {
  const { runnerResult, modelConfig } = params;
  return {
    runId: params.runId,
    stage: params.stage,
    role: params.role,
    ...(params.speciesSlug ? { speciesSlug: params.speciesSlug } : {}),
    provider: modelConfig.provider,
    model: modelConfig.model,
    reasoningEffort: modelConfig.reasoningEffort,
    isolationMode: 'external_tmpdir',
    durationMs: runnerResult.durationMs,
    inputTokens: runnerResult.inputTokens,
    outputTokens: runnerResult.outputTokens,
    cachedTokens: runnerResult.cachedTokens,
    totalTokens: runnerResult.totalTokens,
    quotaSignal: runnerResult.quotaSignal,
    measurementSource: runnerResult.measurementSource,
    exitCode: runnerResult.exitCode,
    schemaValid: params.schemaValid,
    configUnchanged: runnerResult.configUnchanged,
    ownerInterventionRequired: runnerResult.ownerInterventionRequired,
    ...(params.error ? { error: params.error } : {}),
  };
}

/**
 * Shared runner wrapper for strict JSON Schema stages (`synthesize`, `revise`,
 * `assess_impact`, `localize_es`).
 */
export async function executeStrictRunnerStage<TSchema extends z.ZodType>(
  options: StrictRunnerStageOptions<TSchema>
): Promise<StrictRunnerStageOutcome<z.infer<TSchema>>> {
  const runner = options.runner ?? new CodexRunner();
  const pipelineDefaults = resolvePipelineConfig();
  const modelConfig = resolveModelConfig(
    options.role,
    options.modelOverrides,
    options.modelConfigOptions
  );
  const timeoutMs =
    options.timeoutMs ?? pipelineDefaults.stageTimeoutsMs[options.stage];
  const maxRetries = options.maxRetries ?? pipelineDefaults.maxRetries;
  const outputSchema = toStrictOpenAiJsonSchema(options.schema);

  const { result, attempts } = await invokeWithRetry(
    runner,
    {
      runId: options.runId,
      stage: options.stage,
      role: options.role,
      ...(options.speciesSlug ? { speciesSlug: options.speciesSlug } : {}),
      prompt: options.prompt,
      model: modelConfig.model,
      reasoningEffort: modelConfig.reasoningEffort,
      timeoutMs,
      outputSchema,
    },
    maxRetries
  );

  if (!result.ok) {
    const message =
      result.error ??
      `Stage "${options.stage}" runner failed (${result.failureKind}).`;
    throw new StageRunnerError({
      stage: options.stage,
      message,
      failureKind: result.failureKind,
      ownerInterventionRequired: result.ownerInterventionRequired,
      runnerResult: result,
      telemetry: buildStageTelemetry({
        runId: options.runId,
        stage: options.stage,
        role: options.role,
        speciesSlug: options.speciesSlug,
        modelConfig,
        runnerResult: result,
        schemaValid: false,
        error: message,
      }),
    });
  }

  const parsedResult = options.schema.safeParse(result.parsedOutput);
  if (!parsedResult.success) {
    const message = `Stage "${options.stage}" output failed schema validation: ${parsedResult.error.message}`;
    throw new StageRunnerError({
      stage: options.stage,
      message,
      failureKind: 'schema_error',
      ownerInterventionRequired: !result.configUnchanged,
      runnerResult: result,
      telemetry: buildStageTelemetry({
        runId: options.runId,
        stage: options.stage,
        role: options.role,
        speciesSlug: options.speciesSlug,
        modelConfig,
        runnerResult: result,
        schemaValid: false,
        error: message,
      }),
    });
  }

  const telemetry = buildStageTelemetry({
    runId: options.runId,
    stage: options.stage,
    role: options.role,
    speciesSlug: options.speciesSlug,
    modelConfig,
    runnerResult: result,
    schemaValid: true,
  });
  options.onCallTelemetry?.(telemetry);

  return {
    parsed: parsedResult.data,
    modelConfig,
    runnerResult: result,
    telemetry,
    attempts,
  };
}

export function computeDraftDigest(draft: ResearchDraft): string {
  return canonicalSha256(draft);
}

// Match citations before the application mapping drops DOI fields on nested references.
export function mapDraftWithAttribution(
  draft: StrictSynthesisDraft,
  dossierSources: SeedSourceEntry[],
  verifyEvidence?: VerificationEvidenceBundle
): ResearchDraft {
  const lookup = citationLookup(verifyEvidence, dossierSources);
  const normalizeOne = (citation: StrictSynthesisDraft['citations'][number]) => {
    const attribution = lookup(citation);
    return attribution ? { ...citation, ...attribution } : citation;
  };

  const normalizeWidget = (
    widget: NonNullable<StrictSynthesisDraft['story']['heroWidgets']>[number]
  ) => ({
    ...widget,
    ...(widget.scaleComparison?.citations
      ? {
          scaleComparison: {
            ...widget.scaleComparison,
            citations: widget.scaleComparison.citations.map(normalizeOne),
          },
        }
      : {}),
    ...(widget.revealCard?.citations
      ? {
          revealCard: {
            ...widget.revealCard,
            citations: widget.revealCard.citations.map(normalizeOne),
          },
        }
      : {}),
  });

  return mapStrictDraftToResearchDraft({
    ...draft,
    citations: draft.citations.map(normalizeOne),
    summary: {
      ...draft.summary,
      ...(draft.summary.nameDetails
        ? {
            nameDetails: {
              ...draft.summary.nameDetails,
              citations: draft.summary.nameDetails.citations.map(normalizeOne),
            },
          }
        : {}),
      scientificEvaluation: {
        ...draft.summary.scientificEvaluation,
        citations: draft.summary.scientificEvaluation.citations.map(normalizeOne),
      },
    },
    story: {
      ...draft.story,
      ...(draft.story.heroWidgets
        ? { heroWidgets: draft.story.heroWidgets.map(normalizeWidget) }
        : {}),
      chapters: draft.story.chapters.map((chapter) => ({
        ...chapter,
        claims: chapter.claims.map((claim) => ({
          ...claim,
          citations: claim.citations.map(normalizeOne),
        })),
        ...(chapter.widgets
          ? { widgets: chapter.widgets.map(normalizeWidget) }
          : {}),
      })),
    },
    specimens: draft.specimens.map((spec) => ({
      ...spec,
      scientificEvaluation: {
        ...spec.scientificEvaluation,
        citations: spec.scientificEvaluation.citations.map(normalizeOne),
      },
    })),
  });
}

/**
 * Verifies every referenced `heroMediaId`, `silhouetteMediaId`, chapter `mediaId`,
 * specimen `mediaId`, and optional `mediaAssets[].id` exists in `dossier.mediaCandidates`.
 */
export function validateDraftMediaReferences(
  draft: ResearchDraft,
  dossier: SeedDossier,
  mediaAssets?: readonly { id: string }[]
): void {
  const validMediaIds = new Set(dossier.mediaCandidates.map((candidate) => candidate.id));
  const violations: Array<{ path: string; id: string }> = [];

  const checkId = (pathLabel: string, id: string | undefined) => {
    if (id !== undefined && !validMediaIds.has(id)) {
      violations.push({ path: pathLabel, id });
    }
  };

  checkId('summary.heroMediaId', draft.summary.heroMediaId);
  checkId('summary.silhouetteMediaId', draft.summary.silhouetteMediaId);

  draft.story.chapters.forEach((chapter, idx) => {
    checkId(`story.chapters[${idx}].mediaId`, chapter.mediaId);
  });

  draft.specimens.forEach((specimen, idx) => {
    checkId(`specimens[${idx}].mediaId`, specimen.mediaId);
  });

  if (mediaAssets) {
    mediaAssets.forEach((asset, idx) => {
      checkId(`mediaAssets[${idx}].id`, asset.id);
    });
  }

  if (violations.length > 0) {
    const hallucinatedIds = Array.from(new Set(violations.map((v) => v.id)));
    const formatted = violations.map((v) => `${v.path}="${v.id}"`).join(', ');
    throw new SynthesisMediaValidationError(
      hallucinatedIds,
      `Draft "${draft.speciesSlug}" references media ID(s) absent from dossier.mediaCandidates: ${formatted}`
    );
  }
}

export function validateDraftIdentity(draft: ResearchDraft, dossier: SeedDossier): void {
  if (
    draft.speciesSlug !== dossier.speciesSlug ||
    draft.summary.slug !== dossier.speciesSlug ||
    draft.story.speciesSlug !== dossier.speciesSlug
  ) {
    throw new Error(
      `Synthesized draft speciesSlug mismatch: expected "${dossier.speciesSlug}", got draft="${draft.speciesSlug}", summary="${draft.summary.slug}", story="${draft.story.speciesSlug}".`
    );
  }
  if (draft.targetSnapshotId !== dossier.targetSnapshotId) {
    throw new Error(
      `Synthesized draft targetSnapshotId mismatch: expected "${dossier.targetSnapshotId}", got "${draft.targetSnapshotId}".`
    );
  }
  if (!draft.summary.regionSlugs.includes(dossier.targetRegionSlug)) {
    throw new Error(
      `Synthesized draft summary.regionSlugs must include targetRegionSlug "${dossier.targetRegionSlug}".`
    );
  }
  for (const specimen of draft.specimens) {
    if (specimen.speciesSlug !== dossier.speciesSlug) {
      throw new Error(
        `Specimen "${specimen.id}" has speciesSlug="${specimen.speciesSlug}", expected "${dossier.speciesSlug}".`
      );
    }
  }
}

export interface SynthesizeSpeciesOptions {
  runner?: HeadlessRunner;
  runId?: string;
  modelOverrides?: Partial<ModelConfig> | RoleModelOverrides;
  modelConfigOptions?: ResolveModelConfigOptions;
  timeoutMs?: number;
  maxRetries?: number;
  promptOptions?: SynthesisPromptOptions;
  mediaAssets?: readonly { id: string }[];
  onCallTelemetry?: (telemetry: Omit<RunTelemetryRecord, 'timestamp'>) => void;
}

export interface SynthesizeSpeciesResult {
  draft: ResearchDraft;
  strictDraft: StrictSynthesisDraft;
  verifiedSourceDigest: string;
  modelConfig: ModelConfig;
  runnerResult: HeadlessRunnerResult;
  telemetry: Omit<RunTelemetryRecord, 'timestamp'>;
  attempts: number;
}

/**
 * Synthesizes an English-first `ResearchDraft` from a `SeedDossier`, validating
 * strict schema compliance and rejecting any hallucinated media IDs.
 */
export async function synthesizeSpecies(
  dossier: SeedDossier,
  options: SynthesizeSpeciesOptions = {}
): Promise<SynthesizeSpeciesResult> {
  const prompt = buildSynthesisPrompt(dossier, options.promptOptions);
  const runId = options.runId ?? `synthesize-${dossier.speciesSlug}`;

  const outcome = await executeStrictRunnerStage({
    runner: options.runner,
    runId,
    stage: 'synthesize',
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

  const draft = mapDraftWithAttribution(outcome.parsed, dossier.sources);
  validateDraftIdentity(draft, dossier);
  validateDraftMediaReferences(draft, dossier, options.mediaAssets);

  return {
    draft,
    strictDraft: outcome.parsed,
    verifiedSourceDigest: computeDraftDigest(draft),
    modelConfig: outcome.modelConfig,
    runnerResult: outcome.runnerResult,
    telemetry: outcome.telemetry,
    attempts: outcome.attempts,
  };
}
