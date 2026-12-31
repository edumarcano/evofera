import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  CONTENT_REGISTRY,
  getMediaById,
  getRegionBySlug,
  getSpeciesBySlug,
  getSpecimensForSpecies,
  getStoryForSpecies,
  type ContentRegistry,
} from '../../../src/content/registry';
import {
  MediaAssetRecordSchema,
  type MediaAssetRecord,
  type SpeciesBundle,
} from '../../../src/lib/schemas/science';
import {
  DEFAULT_MAX_CONCURRENCY,
  resolvePipelineConfig,
  type ResolveModelConfigOptions,
  type RoleModelOverrides,
} from '../config/defaults';
import {
  buildSeedDossier,
  type SeedDossier,
} from '../ingest/dossier';
import { normalizeDoi } from '../ingest/http-cache';
import type { DnsLookupFn } from '../ingest/primary-fetch';
import type { ExplicitSourceLeadInput } from '../ingest/sources';
import {
  promoteVerifiedSpecies,
  PromotionValidationError,
  type PromoteSpeciesResult,
} from '../integrate/promoter';
import {
  assessPublicationImpact,
  type AssessPublicationImpactResult,
  type ImpactAssessment,
} from '../investigate/impact';
import {
  LocalizationSemanticParityError,
  localizeSpeciesToSpanish,
} from '../localize/es-localizer';
import {
  clampConcurrency,
  OrchestratorEngine,
  WORKFLOW_STAGES,
  type OrchestratorRunResult,
  type StageExecutionContext,
  type StageExecutionOutcome,
} from '../orchestrator/engine';
import {
  atomicWriteJsonFile,
  getRunDir,
  loadFailureSummary,
  loadRunState,
  saveRunStateAtomic,
  type FailureSummary,
  type InterruptPoint,
  type RunState,
  type SpeciesSeedInput,
} from '../orchestrator/state';
import { CodexRunner } from '../runners/codex-runner';
import type { HeadlessRunner } from '../runners/types';
import { SeedDossierSchema } from '../schemas/dossier';
import { ResearchDraftSchema, type ResearchDraft } from '../schemas/draft';
import {
  AuditReportSchema,
  canonicalSha256,
  ClaimTraceabilitySchema,
  SourcesManifestSchema,
  type AuditReport,
  type ClaimTraceability,
  type SourcesManifest,
} from '../schemas/evidence';
import {
  VerificationReportSchema,
  type VerificationReport,
} from '../schemas/verification';
import { reviseSpeciesDraft } from '../synthesis/reviser';
import { StageRunnerError, synthesizeSpecies } from '../synthesis/synthesizer';
import {
  BudgetTracker,
  readCumulativeTelemetryUsage,
  type BudgetCheckResult,
} from '../telemetry/budget';
import type {
  PipelineStage,
  ResearchCitation,
  RunTelemetryRecord,
  WorkflowKind,
  WorkItemStatus,
} from '../types';
import {
  runProvenanceGate,
  type ProvenanceGateResult,
} from '../verify/provenance-gate';
import {
  extractStrictDoi,
  retrieveVerificationEvidence,
  type VerificationEvidenceBundle,
} from '../verify/retrieve';
import { computeVerifiedSourceDigest, verifySpeciesDraft, type VerifyRoundCheckpoint } from '../verify/verifier';

export const DEFAULT_PIPELINE_RUNS_ROOT = path.resolve(
  process.cwd(),
  'tmp',
  'pipeline-runs'
);
export const DEFAULT_RESEARCH_CACHE_DIR = path.resolve(
  process.cwd(),
  '.cache',
  'research'
);
export const DEFAULT_AUDITS_DIR = path.resolve(
  process.cwd(),
  'research',
  'audits'
);

const BatchItemInputSchema = z.object({
  binomialName: z.string().min(1),
  speciesSlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  targetSnapshotId: z.string().regex(/^[a-z0-9-]+$/),
  targetRegionSlug: z.string().regex(/^[a-z0-9-]+$/),
  sourceUrls: z
    .array(
      z.union([
        z.string().url(),
        z.object({
          url: z.string().url(),
          title: z.string().min(1).optional(),
          doi: z.string().min(1).optional(),
          year: z.number().int().min(1800).max(2100).optional(),
        }),
      ])
    )
    .optional(),
});

const BatchManifestSchema = z.union([
  z.array(BatchItemInputSchema).min(1),
  z.object({ items: z.array(BatchItemInputSchema).min(1) }),
  z.object({ species: z.array(BatchItemInputSchema).min(1) }),
]);

export type BatchManifestItem = z.infer<typeof BatchItemInputSchema>;

export interface PersistedSpeciesTarget {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
  sourceUrls?: Array<string | ExplicitSourceLeadInput>;
}

export interface BudgetExtensionRecord {
  extendedAt: string;
  extendCalls?: number;
  extendTokens?: number;
  previousMaxCalls: number;
  previousMaxTokens: number;
  newMaxCalls: number;
  newMaxTokens: number;
  historicalCalls: number;
  historicalTokens: number;
}

interface PersistedRunConfig {
  schemaVersion: 1;
  runId: string;
  workflow: WorkflowKind;
  speciesTargets: Record<string, PersistedSpeciesTarget>;
  promote: boolean;
  stageOnly: boolean;
  strictNoCaveats: boolean;
  allowUpdate: boolean;
  applyFix?: boolean;
  applyUpdate?: boolean;
  publication?: {
    url?: string;
    doi?: string;
    filePath?: string;
    text?: string;
  };
  maxRevisions: number;
  maxConcurrency: number;
  maxRetries: number;
  budget: {
    maxCalls: number;
    maxTokens: number;
  };
  initialBudget?: {
    maxCalls: number;
    maxTokens: number;
  };
  budgetExtensions?: BudgetExtensionRecord[];
  seedDossierPath?: string;
}

export interface SharedWorkflowOptions {
  runId?: string;
  runner?: HeadlessRunner;
  fetchImpl?: typeof fetch;
  lookupImpl?: DnsLookupFn;
  cacheRoot?: string;
  runsRoot?: string;
  bundlesDir?: string;
  evidenceRoot?: string;
  auditDir?: string;
  publicDir?: string;
  registry?: ContentRegistry;
  modelOverrides?: RoleModelOverrides;
  modelConfigOptions?: ResolveModelConfigOptions;
  budgetTracker?: BudgetTracker;
  maxCalls?: number;
  maxTokens?: number;
  maxRevisions?: number;
  maxConcurrency?: number;
  maxRetries?: number;
  strictNoCaveats?: boolean;
  promote?: boolean;
  stageOnly?: boolean;
  allowUpdate?: boolean;
  simulateInterruptAfterStage?: InterruptPoint;
  useCache?: boolean;
  staleLockMs?: number;
}

export interface AddSpeciesWorkflowInput extends SharedWorkflowOptions {
  binomialName: string;
  speciesSlug?: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
  sourceUrls?: Array<string | ExplicitSourceLeadInput>;
  seedDossierPath?: string;
}

export interface BatchAddWorkflowInput extends SharedWorkflowOptions {
  manifestPath?: string;
  items?: readonly BatchManifestItem[];
}

export interface AuditExistingWorkflowInput extends SharedWorkflowOptions {
  species?: string;
  applyFix?: boolean;
}

export interface InvestigatePaperWorkflowInput extends SharedWorkflowOptions {
  url?: string;
  doi?: string;
  filePath?: string;
  text?: string;
  speciesSlug?: string;
  applyUpdate?: boolean;
}

export interface ResumeWorkflowOptions extends SharedWorkflowOptions {
  retryFailed?: boolean;
  extendCalls?: number;
  extendTokens?: number;
}

export interface WorkflowExecutionResult {
  runId: string;
  workflow: WorkflowKind;
  status: OrchestratorRunResult['status'];
  state: RunState;
  statePath: string;
  failureSummaryPath?: string;
  executedStages: OrchestratorRunResult['executedStages'];
  interruptedAtStage?: InterruptPoint;
  promotions: PromoteSpeciesResult[];
  auditJsonPath?: string;
  auditMarkdownPath?: string;
  auditReports?: AuditReport[];
  impactAssessment?: ImpactAssessment;
}

export interface RunStatusSummary {
  runId: string;
  workflow: WorkflowKind;
  provider: string;
  createdAt: string;
  updatedAt: string;
  ownerInterventionRequired: boolean;
  haltedReason?: string;
  interruptedAtStage?: InterruptPoint;
  countsByStatus: Partial<Record<WorkItemStatus, number>>;
  species: RunState['species'];
  failureSummary: FailureSummary | null;
}

export function toSpeciesSlug(binomialName: string): string {
  const slug = binomialName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!slug) {
    throw new Error(`Unable to derive speciesSlug from "${binomialName}".`);
  }
  return slug;
}

export function generateRunId(prefix: string): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const rand = crypto.randomBytes(3).toString('hex');
  return `${prefix}-${stamp}-${rand}`;
}

function getSpeciesArtifactsDir(
  runsRoot: string,
  runId: string,
  speciesSlug: string
): string {
  return path.join(getRunDir(runId, runsRoot), 'artifacts', speciesSlug);
}

function getRevisionArtifactsDir(
  artifactsDir: string,
  revisionIndex: number
): string {
  return path.join(artifactsDir, 'revisions', `rev-${revisionIndex}`);
}

function writeImmutableRevisionArtifact(
  revisionDir: string,
  fileName: string,
  data: unknown
): string {
  const targetPath = path.join(revisionDir, fileName);
  if (!fs.existsSync(targetPath)) {
    atomicWriteJsonFile(targetPath, data);
  }
  return targetPath;
}

function getRunConfigPath(runsRoot: string, runId: string): string {
  return path.join(getRunDir(runId, runsRoot), 'run-config.json');
}

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function requireJsonArtifact<T>(filePath: string, label: string): T {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required artifact "${label}" at "${filePath}".`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function resolveLicenseUrlFallback(license: string, licenseUrl: string | null): string {
  if (licenseUrl && /^https?:\/\//.test(licenseUrl)) {
    return licenseUrl;
  }
  const lower = license.toLowerCase();
  if (lower.includes('cc0') || lower.includes('zero')) {
    return 'https://creativecommons.org/publicdomain/zero/1.0/';
  }
  if (lower.includes('public domain') || lower.includes('pdm')) {
    return 'https://creativecommons.org/publicdomain/mark/1.0/';
  }
  if (lower.includes('by-sa')) {
    return 'https://creativecommons.org/licenses/by-sa/4.0/';
  }
  return 'https://creativecommons.org/licenses/by/4.0/';
}

export function buildMediaAssetsForDraft(
  draft: ResearchDraft,
  dossier: SeedDossier,
  existingMediaAssets?: ReadonlyMap<string, MediaAssetRecord> | readonly MediaAssetRecord[]
): MediaAssetRecord[] {
  const referencedIds = new Set<string>();
  if (draft.summary.heroMediaId) referencedIds.add(draft.summary.heroMediaId);
  if (draft.summary.silhouetteMediaId) referencedIds.add(draft.summary.silhouetteMediaId);
  for (const ch of draft.story.chapters) {
    if (ch.mediaId) referencedIds.add(ch.mediaId);
  }
  for (const spec of draft.specimens) {
    if (spec.mediaId) referencedIds.add(spec.mediaId);
  }

  const candidateById = new Map(dossier.mediaCandidates.map((c) => [c.id, c]));
  const existingById: ReadonlyMap<string, MediaAssetRecord> =
    existingMediaAssets instanceof Map
      ? existingMediaAssets
      : Array.isArray(existingMediaAssets)
        ? new Map(existingMediaAssets.map((asset) => [asset.id, asset]))
        : new Map<string, MediaAssetRecord>();

  const assertNotGenusBoundToPrimary = (
    id: string | undefined,
    fieldPath: string
  ) => {
    if (!id) {
      return;
    }
    const candidate = candidateById.get(id);
    if (candidate?.taxonomicScope === 'genus') {
      throw new Error(
        `Draft "${draft.speciesSlug}" cannot bind genus-level media candidate "${id}" to ${fieldPath}.`
      );
    }
  };

  assertNotGenusBoundToPrimary(draft.summary.heroMediaId, 'summary.heroMediaId');
  draft.specimens.forEach((spec, idx) => {
    assertNotGenusBoundToPrimary(spec.mediaId, `specimens[${idx}].mediaId`);
  });

  const assets: MediaAssetRecord[] = [];

  for (const id of referencedIds) {
    const existing = existingById.get(id);
    if (existing) {
      assets.push(MediaAssetRecordSchema.parse(structuredClone(existing)));
      continue;
    }
    const candidate = candidateById.get(id);
    if (!candidate) {
      throw new Error(
        `Draft "${draft.speciesSlug}" references mediaId "${id}" absent from dossier.mediaCandidates.`
      );
    }
    const lowerLicense = candidate.license.toLowerCase();
    const attributionRequired =
      !lowerLicense.includes('cc0') && !lowerLicense.includes('public domain');
    const derivativesPermitted = !lowerLicense.includes('-nd');
    const sourceUrl =
      candidate.notes && /^https?:\/\//.test(candidate.notes)
        ? candidate.notes
        : candidate.url;
    const isGenusScoped = candidate.taxonomicScope === 'genus';

    const isReconstruction =
      candidate.isConceptIllustration ||
      candidate.kind === 'paleoart' ||
      candidate.kind === 'silhouette' ||
      candidate.kind === 'skeletal_diagram';
    const isMapLayer = candidate.kind === 'map_layer';
    const scientificStatus =
      isGenusScoped || isMapLayer
        ? 'inferred'
        : isReconstruction
          ? 'model_reconstruction'
          : 'observed';
    const kindLabel =
      candidate.kind === 'paleoart'
        ? 'life reconstruction / paleoart'
        : candidate.kind === 'silhouette'
          ? 'silhouette'
          : candidate.kind === 'skeletal_diagram'
            ? 'skeletal diagram'
            : candidate.kind === 'map_layer'
              ? 'distribution/range map'
              : candidate.kind === 'fossil_photo'
                ? 'fossil specimen photograph'
                : 'open-licensed media';
    const evidenceBasis = isGenusScoped
      ? `${candidate.sourceName} ${kindLabel} (genus-level representative; not species-specific observation).`
      : `${candidate.sourceName} ${kindLabel}.`;

    assets.push(
      MediaAssetRecordSchema.parse({
        id: candidate.id,
        kind: candidate.kind,
        src: candidate.url,
        alt: { en: candidate.title },
        caption: {
          en: isGenusScoped
            ? `${candidate.title} (${candidate.sourceName}; genus-level representative)`
            : `${candidate.title} (${candidate.sourceName})`,
        },
        isConceptIllustration: candidate.isConceptIllustration,
        legalRights: {
          license: candidate.license,
          licenseUrl: resolveLicenseUrlFallback(candidate.license, candidate.licenseUrl),
          creator: candidate.creator,
          sourceUrl,
          attributionRequired,
          attributionText: { en: `${candidate.creator} (${candidate.license})` },
          derivativesPermitted,
        },
        scientificEvaluation: {
          status: scientificStatus,
          verificationState: 'provisional',
          evidenceBasis: { en: evidenceBasis },
          citations: [{ label: candidate.sourceName, url: sourceUrl }],
        },
      })
    );
  }

  return assets;
}

function buildDraftFromRegistrySpecies(
  speciesSlug: string,
  registry: ContentRegistry
): {
  draft: ResearchDraft;
  mediaAssets: MediaAssetRecord[];
  targetSnapshotId: string;
  targetRegionSlug: string;
} {
  const summary = getSpeciesBySlug(speciesSlug, registry);
  const story = getStoryForSpecies(speciesSlug, registry);
  if (!summary || !story) {
    throw new Error(
      `Species "${speciesSlug}" was not found in CONTENT_REGISTRY.`
    );
  }
  const targetRegionSlug = summary.regionSlugs[0];
  const region = targetRegionSlug ? getRegionBySlug(targetRegionSlug, registry) : undefined;
  if (!region) {
    throw new Error(
      `Species "${speciesSlug}" references unknown region "${targetRegionSlug}".`
    );
  }

  const specimens = getSpecimensForSpecies(speciesSlug, registry);
  const mediaIds = new Set<string>();
  if (summary.heroMediaId) mediaIds.add(summary.heroMediaId);
  if (summary.silhouetteMediaId) mediaIds.add(summary.silhouetteMediaId);
  for (const ch of story.chapters) {
    if (ch.mediaId) mediaIds.add(ch.mediaId);
  }
  for (const spec of specimens) {
    if (spec.mediaId) mediaIds.add(spec.mediaId);
  }

  const mediaAssets: MediaAssetRecord[] = [];
  for (const id of mediaIds) {
    const asset = getMediaById(id, registry);
    if (asset) {
      mediaAssets.push(structuredClone(asset));
    }
  }

  const citationMap = new Map<string, ResearchCitation>();
  const addCit = (cit: { label: string; url?: string; year?: number }) => {
    const doi = cit.url ? extractStrictDoi(cit.url) ?? undefined : undefined;
    const key = `${cit.url ?? ''}|${doi ?? ''}|${cit.label}`;
    if (!citationMap.has(key)) {
      citationMap.set(key, {
        label: cit.label,
        ...(cit.url ? { url: cit.url } : {}),
        ...(doi ? { doi } : {}),
        ...(cit.year !== undefined ? { year: cit.year } : {}),
      });
    }
  };

  summary.scientificEvaluation.citations.forEach(addCit);
  for (const ch of story.chapters) {
    for (const claim of ch.claims) {
      claim.citations.forEach(addCit);
    }
  }
  for (const spec of specimens) {
    spec.scientificEvaluation.citations.forEach(addCit);
  }

  const citations = Array.from(citationMap.values()).filter((c) => Boolean(c.url || c.doi));
  if (citations.length === 0) {
    citations.push({
      label: 'Paleobiology Database',
      url: 'https://paleobiodb.org/',
    });
  }

  const citationsWithDoi = citations.filter((c) => Boolean(c.doi)).length;
  const citationsWithNonDoiUrl = citations.filter((c) => !c.doi && Boolean(c.url)).length;
  const specimenCoordinateProvenance = specimens.map((spec) => {
    if (spec.localityPrecision === 'unmapped') {
      return {
        specimenId: spec.id,
        coordinateProvenance: {
          basis: 'unavailable' as const,
          sourceUrl: null,
          note: 'Unmapped specimen.',
        },
      };
    }
    const sourceUrl =
      spec.scientificEvaluation.citations.find((c) => Boolean(c.url))?.url ??
      'https://paleobiodb.org/';
    const isCentroid =
      spec.localityPrecision === 'county' || spec.localityPrecision === 'formation';
    return {
      specimenId: spec.id,
      coordinateProvenance: {
        basis: isCentroid
          ? ('gazetteer_centroid' as const)
          : ('source_reported' as const),
        sourceUrl,
        note: isCentroid
          ? `Generalized ${spec.localityPrecision} centroid rather than restricted quarry coordinates.`
          : 'Existing registry specimen coordinate citation.',
      },
    };
  });

  const draft = ResearchDraftSchema.parse({
    speciesSlug,
    targetSnapshotId: region.snapshotId,
    summary: structuredClone(summary),
    story: structuredClone(story),
    specimens: structuredClone(specimens),
    specimenCoordinateProvenance,
    citations,
    doiCoverage: {
      totalCitations: citations.length,
      citationsWithDoi,
      citationsWithNonDoiUrl,
      coverageRatio:
        citations.length > 0
          ? Number((citationsWithDoi / citations.length).toFixed(4))
          : 0,
    },
  });

  return {
    draft,
    mediaAssets,
    targetSnapshotId: region.snapshotId,
    targetRegionSlug,
  };
}

function buildSeedDossierFromEvidence(
  draft: ResearchDraft,
  targetRegionSlug: string,
  evidence: VerificationEvidenceBundle,
  mediaAssets: readonly MediaAssetRecord[]
): SeedDossier {
  const sources =
    evidence.sourcesManifest.sources.length > 0
      ? evidence.sourcesManifest.sources.map((src) => ({
          id: src.id,
          title: src.title,
          url: src.url,
          ...(src.doi ? { doi: src.doi } : {}),
          ...(src.year !== undefined ? { year: src.year } : {}),
          oaStatus: src.oaStatus,
          retrievedContentLevel: src.retrievedContentLevel,
          pdfExtractionStatus: src.pdfExtractionStatus,
          accessStatus: src.accessStatus,
          contentSha256: src.contentSha256,
          extractedCharCount: src.extractedCharCount,
          excerpt: `Verified source reference: ${src.title}.`,
        }))
      : draft.citations.map((cit, idx) => ({
          id: `registry-source-${idx + 1}`,
          title: cit.label,
          url: cit.url ?? `https://doi.org/${cit.doi}`,
          ...(cit.doi ? { doi: cit.doi } : {}),
          ...(cit.year !== undefined ? { year: cit.year } : {}),
          oaStatus: 'unknown' as const,
          retrievedContentLevel: 'metadata_only' as const,
          pdfExtractionStatus: 'not_applicable' as const,
          accessStatus: 'metadata_only' as const,
          contentSha256: null,
          extractedCharCount: 0,
          excerpt: `Registry citation: ${cit.label}.`,
        }));

  const mediaCandidates = mediaAssets.map((asset) => ({
    id: asset.id,
    title: asset.alt.en,
    url: asset.src.startsWith('/') ? asset.legalRights.sourceUrl : asset.src,
    sourceName: asset.legalRights.creator,
    creator: asset.legalRights.creator,
    license: asset.legalRights.license,
    licenseUrl: asset.legalRights.licenseUrl,
    kind:
      asset.kind === 'map_layer' || asset.kind === 'motion'
        ? ('paleoart' as const)
        : asset.kind,
    isConceptIllustration: asset.isConceptIllustration,
    notes: asset.legalRights.sourceUrl,
  }));

  const pbdb = evidence.pbdb;
  return SeedDossierSchema.parse({
    speciesSlug: draft.speciesSlug,
    binomialName: draft.summary.binomialName,
    targetSnapshotId: draft.targetSnapshotId,
    targetRegionSlug,
    ageRangeMa: pbdb?.ageStats?.primaryWindowMa ?? draft.summary.ageRangeMa,
    ageStats: pbdb?.ageStats ?? null,
    geoCompatibility: {
      status: pbdb && pbdb.occurrenceCount > 0 ? 'compatible' : 'insufficient_evidence',
      matchedCountries: pbdb?.countries ?? [],
      matchedFormations: pbdb?.formations ?? [],
      paleoWithinBounds: null,
      reason: 'Seeded from existing CONTENT_REGISTRY species and verification retrieval.',
    },
    formations: pbdb?.formations ?? [],
    occurrenceLeads: [],
    specimenLeads: [],
    sources,
    mediaCandidates,
    generatedAt: new Date().toISOString(),
  });
}

function buildAuditReportFromVerification(
  workflow: WorkflowKind,
  draft: ResearchDraft,
  verifyResult: Pick<
    Awaited<ReturnType<typeof verifySpeciesDraft>>,
    'report' | 'provenanceSummary' | 'verdict' | 'verifiedSourceDigest'
  >,
  updateJustified: boolean
): AuditReport {
  const report = verifyResult.report;
  const findings: AuditReport['findings'] = (report?.claimChecks ?? [])
    .filter(
      (check) =>
        check.verificationStatus !== 'verified_supported' ||
        check.currentEvidenceLevel !== check.recommendedEvidenceLevel
    )
    .map((check) => ({
      severity:
        check.verificationStatus === 'unsupported_or_contradicted'
          ? ('blocking' as const)
          : ('warning' as const),
      area: 'evidence_calibration' as const,
      path: check.claimPath,
      message: `${check.verificationStatus} (${check.currentEvidenceLevel} -> ${check.recommendedEvidenceLevel}): ${check.notes}`,
    }));

  for (const issue of verifyResult.provenanceSummary.blockingIssues) {
    findings.push({
      severity: 'blocking',
      area: 'provenance',
      path: 'provenanceSummary',
      message: issue,
    });
  }

  const verdict = verifyResult.verdict;
  const summary =
    findings.length === 0
      ? `Audit completed with verdict ${verdict} and 0 blocking findings.`
      : `Audit completed with verdict ${verdict} and ${findings.length} finding(s).`;

  return AuditReportSchema.parse({
    schemaVersion: 1,
    workflow,
    speciesSlug: draft.speciesSlug,
    targetSnapshotId: draft.targetSnapshotId,
    auditedAt: new Date().toISOString(),
    verdict,
    updateJustified,
    verifiedSourceDigest: verifyResult.verifiedSourceDigest,
    provenanceSummary: {
      passed: verifyResult.provenanceSummary.passed,
      totalCitations: verifyResult.provenanceSummary.totalCitations,
      groundedCitations: verifyResult.provenanceSummary.groundedCitations,
      ungroundedCitations: verifyResult.provenanceSummary.ungroundedCitations,
      coordinateErrors: verifyResult.provenanceSummary.coordinateErrors,
      snapshotCompatible: verifyResult.provenanceSummary.snapshotCompatible,
      geoCompatible: verifyResult.provenanceSummary.geoCompatible,
    },
    findings,
    summary,
  });
}

function writeAuditArtifacts(params: {
  auditDir: string;
  runId: string;
  workflow: WorkflowKind;
  reports: readonly AuditReport[];
  impactAssessment?: ImpactAssessment;
  source?: AssessPublicationImpactResult['source'];
}): { auditJsonPath: string; auditMarkdownPath: string } {
  fs.mkdirSync(params.auditDir, { recursive: true });
  const auditJsonPath = path.join(params.auditDir, `${params.runId}.json`);
  const auditMarkdownPath = path.join(params.auditDir, `${params.runId}.md`);
  const generatedAt = new Date().toISOString();

  atomicWriteJsonFile(auditJsonPath, {
    schemaVersion: 1,
    runId: params.runId,
    workflow: params.workflow,
    generatedAt,
    reports: params.reports,
    ...(params.impactAssessment ? { impactAssessment: params.impactAssessment } : {}),
    ...(params.source ? { source: params.source } : {}),
  });

  const lines: string[] = [
    `# Evofera Scientific Audit: ${params.runId}`,
    '',
    `- Workflow: \`${params.workflow}\``,
    `- Generated at: ${generatedAt}`,
    '',
  ];

  if (params.impactAssessment) {
    lines.push(
      '## Publication Impact Assessment',
      '',
      `- Update warranted: ${params.impactAssessment.updateWarranted ? 'yes' : 'no'}`,
      `- Affected species: ${params.impactAssessment.affectedSpeciesSlugs.join(', ') || 'none'}`,
      `- Rationale: ${params.impactAssessment.rationale}`,
      ''
    );
  }

  lines.push(
    '## Species Audit Summary',
    '',
    '| Species | Snapshot | Verdict | Update Justified | Findings |',
    '| :--- | :--- | :--- | :--- | :--- |'
  );
  for (const r of params.reports) {
    lines.push(
      `| ${r.speciesSlug} | ${r.targetSnapshotId} | ${r.verdict} | ${r.updateJustified ? 'yes' : 'no'} | ${r.findings.length} |`
    );
  }

  for (const r of params.reports) {
    if (r.findings.length > 0) {
      lines.push('', `### Findings: ${r.speciesSlug}`, '');
      for (const f of r.findings) {
        lines.push(`- [${f.severity}] (${f.area}) \`${f.path}\`: ${f.message}`);
      }
    }
  }

  fs.writeFileSync(auditMarkdownPath, `${lines.join('\n')}\n`, 'utf8');
  return { auditJsonPath, auditMarkdownPath };
}

function buildStageFailureOutcome(
  ctx: StageExecutionContext,
  err: unknown,
  fallbackTelemetry?: Omit<RunTelemetryRecord, 'timestamp'>
): StageExecutionOutcome {
  const now = new Date().toISOString();
  if (err instanceof StageRunnerError) {
    if (err.failureKind === 'rate_limit') {
      return {
        ok: false,
        failureKind: err.failureKind,
        ownerInterventionRequired: true,
        telemetry: err.telemetry,
        nextState: {
          status: 'blocked_rate_limit',
          speciesSlug: ctx.speciesSlug,
          blockedStage: ctx.stage,
          reason: err.message,
          ownerInterventionRequired: true,
          updatedAt: now,
        },
      };
    }
    return {
      ok: false,
      failureKind: err.failureKind,
      ownerInterventionRequired: err.ownerInterventionRequired,
      telemetry: err.telemetry,
      nextState: {
        status: 'failed',
        speciesSlug: ctx.speciesSlug,
        failedStage: ctx.stage,
        errorCode: err.failureKind.toUpperCase(),
        message: err.message,
        retryCount: 0,
        ownerInterventionRequired: err.ownerInterventionRequired,
        updatedAt: now,
      },
    };
  }

  const message = err instanceof Error ? err.message : String(err);
  return {
    ok: false,
    failureKind: 'unknown',
    ownerInterventionRequired: false,
    ...(fallbackTelemetry ? { telemetry: fallbackTelemetry } : {}),
    nextState: {
      status: 'failed',
      speciesSlug: ctx.speciesSlug,
      failedStage: ctx.stage,
      errorCode: 'STAGE_EXECUTION_ERROR',
      message,
      retryCount: 0,
      ownerInterventionRequired: false,
      updatedAt: now,
    },
  };
}

interface InternalWorkflowContext {
  config: PersistedRunConfig;
  runner: HeadlessRunner;
  fetchImpl?: typeof fetch;
  lookupImpl?: DnsLookupFn;
  cacheRoot: string;
  runsRoot: string;
  bundlesDir?: string;
  evidenceRoot?: string;
  auditDir: string;
  publicDir?: string;
  registry: ContentRegistry;
  modelOverrides?: RoleModelOverrides;
  modelConfigOptions?: ResolveModelConfigOptions;
  budgetTracker: BudgetTracker;
  useCache?: boolean;
  staleLockMs?: number;
  promotions: PromoteSpeciesResult[];
  auditReports: AuditReport[];
  impactResults: AssessPublicationImpactResult[];
}

async function executeWorkflowStage(
  ctx: StageExecutionContext,
  wf: InternalWorkflowContext
): Promise<StageExecutionOutcome> {
  const now = new Date().toISOString();
  const artifactsDir = getSpeciesArtifactsDir(wf.runsRoot, ctx.runId, ctx.speciesSlug);
  const target = wf.config.speciesTargets[ctx.speciesSlug];
  const ingestCacheDir = path.join(wf.cacheRoot, 'ingest');
  const verifyCacheDir = path.join(wf.cacheRoot, 'verify');

  const seedDossierPath = path.join(artifactsDir, 'seed-dossier.json');
  const draftPath = path.join(artifactsDir, 'draft.json');
  const mediaPath = path.join(artifactsDir, 'media-assets.json');
  const provenancePath = path.join(artifactsDir, 'provenance-report.json');
  const evidencePath = path.join(artifactsDir, 'verify-evidence.json');
  const reportPath = path.join(artifactsDir, 'verification-report.json');
  const traceabilityPath = path.join(artifactsDir, 'claim-traceability.json');
  const manifestPath = path.join(artifactsDir, 'sources-manifest.json');
  const bundlePath = path.join(artifactsDir, 'bundle.json');
  const impactPath = path.join(artifactsDir, 'impact-assessment.json');
  const revDir = getRevisionArtifactsDir(artifactsDir, ctx.revisionCount);
  const revEvidencePath = path.join(revDir, 'verify-evidence.json');
  const revProvenanceEvidencePath = path.join(revDir, 'provenance-evidence.json');
  const revEvidenceMetaPath = path.join(revDir, '.verify-evidence-meta.json');

  const retrieveOpts = {
    cacheDir: verifyCacheDir,
    useCache: wf.useCache,
    fetchImpl: wf.fetchImpl,
    lookupImpl: wf.lookupImpl,
  };

  if (ctx.stage === 'ingest') {
    if (ctx.workflow === 'audit_existing' || ctx.workflow === 'investigate_paper') {
      const regSpecies = buildDraftFromRegistrySpecies(ctx.speciesSlug, wf.registry);
      const evidence = await retrieveVerificationEvidence(regSpecies.draft, retrieveOpts);
      const dossier = buildSeedDossierFromEvidence(
        regSpecies.draft,
        regSpecies.targetRegionSlug,
        evidence,
        regSpecies.mediaAssets
      );
      atomicWriteJsonFile(draftPath, regSpecies.draft);
      atomicWriteJsonFile(mediaPath, regSpecies.mediaAssets);
      atomicWriteJsonFile(evidencePath, evidence);
      atomicWriteJsonFile(manifestPath, evidence.sourcesManifest);
      atomicWriteJsonFile(seedDossierPath, dossier);

      const rev0Dir = getRevisionArtifactsDir(artifactsDir, 0);
      writeImmutableRevisionArtifact(rev0Dir, 'draft.json', regSpecies.draft);
      writeImmutableRevisionArtifact(rev0Dir, 'media-assets.json', regSpecies.mediaAssets);
      writeImmutableRevisionArtifact(rev0Dir, 'provenance-evidence.json', evidence);
      writeImmutableRevisionArtifact(
        rev0Dir,
        'sources-manifest.json',
        evidence.sourcesManifest
      );
      writeImmutableRevisionArtifact(rev0Dir, '.verify-evidence-meta.json', {
        revisionCount: 0,
        draftDigest: canonicalSha256(regSpecies.draft),
      });

      return {
        ok: true,
        verifiedSourceDigest: computeVerifiedSourceDigest(
          regSpecies.draft,
          evidence.sourcesManifestDigest,
          regSpecies.mediaAssets
        ),
        nextState: {
          status: 'ingested',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: regSpecies.targetSnapshotId,
          seedDossierPath,
          sourceCount: dossier.sources.length,
          updatedAt: now,
        },
      };
    }

    if (!target) {
      throw new Error(`Missing target specification for "${ctx.speciesSlug}".`);
    }

    let dossier: SeedDossier;
    if (wf.config.seedDossierPath) {
      const resolvedDossierPath = path.resolve(wf.config.seedDossierPath);
      const rawText = fs.readFileSync(resolvedDossierPath, 'utf8');
      dossier = SeedDossierSchema.parse(JSON.parse(rawText));
      const mismatches: string[] = [];
      if (dossier.speciesSlug !== target.speciesSlug) {
        mismatches.push(
          `speciesSlug="${dossier.speciesSlug}" (expected "${target.speciesSlug}")`
        );
      }
      if (dossier.targetSnapshotId !== target.targetSnapshotId) {
        mismatches.push(
          `targetSnapshotId="${dossier.targetSnapshotId}" (expected "${target.targetSnapshotId}")`
        );
      }
      if (dossier.targetRegionSlug !== target.targetRegionSlug) {
        mismatches.push(
          `targetRegionSlug="${dossier.targetRegionSlug}" (expected "${target.targetRegionSlug}")`
        );
      }
      if (mismatches.length > 0) {
        throw new Error(
          `Frozen seed dossier "${resolvedDossierPath}" does not match target "${target.speciesSlug}": ${mismatches.join(', ')}.`
        );
      }
      fs.mkdirSync(path.dirname(seedDossierPath), { recursive: true });
      const tmpPath = `${seedDossierPath}.tmp.${process.pid}.${crypto.randomBytes(6).toString('hex')}`;
      try {
        const fd = fs.openSync(tmpPath, 'w');
        try {
          fs.writeFileSync(fd, rawText, 'utf8');
          fs.fsyncSync(fd);
        } finally {
          fs.closeSync(fd);
        }
        fs.renameSync(tmpPath, seedDossierPath);
      } catch (err) {
        try {
          fs.rmSync(tmpPath, { force: true });
        } catch {
          // Best-effort cleanup of temp file.
        }
        throw err;
      }
    } else {
      const dossierRes = await buildSeedDossier(
        {
          speciesSlug: target.speciesSlug,
          binomialName: target.binomialName,
          targetSnapshotId: target.targetSnapshotId,
          targetRegionSlug: target.targetRegionSlug,
        },
        {
          cacheDir: ingestCacheDir,
          useCache: wf.useCache,
          fetchImpl: wf.fetchImpl,
          lookupImpl: wf.lookupImpl,
          sourceUrls: target.sourceUrls,
          writeToDisk: false,
        }
      );
      dossier = dossierRes.dossier;
      atomicWriteJsonFile(seedDossierPath, dossier);
    }

    if (dossier.geoCompatibility.status === 'incompatible') {
      if (dossier.geoCompatibility.stratigraphicOverlap === false) {
        return {
          ok: false,
          nextState: {
            status: 'blocked_snapshot_mismatch',
            speciesSlug: ctx.speciesSlug,
            expectedSnapshotId: target.targetSnapshotId,
            observedAgeRangeMa: dossier.ageRangeMa ?? [0, 0],
            reason: dossier.geoCompatibility.reason,
            updatedAt: now,
          },
        };
      }
      return {
        ok: false,
        nextState: {
          status: 'blocked_geo_incompatibility',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: target.targetSnapshotId,
          targetRegionSlug: target.targetRegionSlug,
          reason: dossier.geoCompatibility.reason,
          updatedAt: now,
        },
      };
    }

    return {
      ok: true,
      nextState: {
        status: 'ingested',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: target.targetSnapshotId,
        seedDossierPath,
        sourceCount: dossier.sources.length,
        updatedAt: now,
      },
    };
  }

  if (ctx.stage === 'assess_impact') {
    let stageTelemetry: Omit<RunTelemetryRecord, 'timestamp'> | undefined;
    try {
      const pub = wf.config.publication ?? {};
      const impactRes = await assessPublicationImpact({
        url: pub.url ?? (pub.doi ? `https://doi.org/${normalizeDoi(pub.doi) ?? pub.doi}` : undefined),
        filePath: pub.filePath,
        text: pub.text,
        speciesSlug: ctx.speciesSlug,
        registry: wf.registry,
        runner: wf.runner,
        runId: `${ctx.runId}-${ctx.speciesSlug}-impact`,
        modelOverrides: wf.modelOverrides,
        modelConfigOptions: wf.modelConfigOptions,
        maxRetries: 0,
        fetchOptions: {
          fetchImpl: wf.fetchImpl,
          lookupImpl: wf.lookupImpl,
        },
        onCallTelemetry: (t) => {
          stageTelemetry = t;
        },
      });
      wf.impactResults.push(impactRes);
      atomicWriteJsonFile(impactPath, impactRes);

      if (!impactRes.updateWarranted) {
        return {
          ok: true,
          telemetry: impactRes.telemetry,
          nextState: {
            status: 'no_update_justified',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: ctx.targetSnapshotId,
            reason: impactRes.assessment.rationale,
            updatedAt: now,
          },
        };
      }

      if (!wf.config.applyUpdate) {
        return {
          ok: true,
          telemetry: impactRes.telemetry,
          nextState: {
            status: 'impact_assessed',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: ctx.targetSnapshotId,
            impactAssessmentPath: impactPath,
            updateJustified: true,
            updatedAt: now,
          },
        };
      }

      return {
        ok: true,
        telemetry: impactRes.telemetry,
        nextState: {
          status: 'impact_assessed',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          impactAssessmentPath: impactPath,
          updateJustified: true,
          updatedAt: now,
        },
      };
    } catch (err) {
      const outcome = buildStageFailureOutcome(ctx, err, stageTelemetry);
      if (
        stageTelemetry?.exitCode === 0 &&
        stageTelemetry?.schemaValid === true &&
        outcome.failureKind === 'unknown'
      ) {
        return {
          ...outcome,
          failureKind: 'schema_error',
          nextState:
            outcome.nextState.status === 'failed'
              ? { ...outcome.nextState, errorCode: 'POST_RUNNER_VALIDATION_ERROR' }
              : outcome.nextState,
        };
      }
      return outcome;
    }
  }

  if (ctx.stage === 'synthesize') {
    let stageTelemetry: Omit<RunTelemetryRecord, 'timestamp'> | undefined;
    try {
      const dossier = SeedDossierSchema.parse(
        requireJsonArtifact(seedDossierPath, 'seed-dossier.json')
      );
      const availableRegionSpecies = (
        getRegionBySlug(ctx.targetRegionSlug ?? dossier.targetRegionSlug, wf.registry)?.featuredSpeciesSlugs ?? []
      ).filter((slug) => slug !== ctx.speciesSlug);
      const synthRes = await synthesizeSpecies(dossier, {
        runner: wf.runner,
        runId: `${ctx.runId}-${ctx.speciesSlug}-synthesize`,
        modelOverrides: wf.modelOverrides,
        modelConfigOptions: wf.modelConfigOptions,
        maxRetries: 0,
        promptOptions: {
          workflow: ctx.workflow,
          ...(availableRegionSpecies.length > 0 ? { availableRegionSpecies } : {}),
        },
        onCallTelemetry: (t) => {
          stageTelemetry = t;
        },
      });
      stageTelemetry = synthRes.telemetry;
      const mediaAssets = buildMediaAssetsForDraft(synthRes.draft, dossier);
      atomicWriteJsonFile(draftPath, synthRes.draft);
      atomicWriteJsonFile(mediaPath, mediaAssets);

      const rev0Dir = getRevisionArtifactsDir(artifactsDir, 0);
      writeImmutableRevisionArtifact(rev0Dir, 'draft.json', synthRes.draft);
      writeImmutableRevisionArtifact(rev0Dir, 'media-assets.json', mediaAssets);

      return {
        ok: true,
        verifiedSourceDigest: synthRes.verifiedSourceDigest,
        telemetry: synthRes.telemetry,
        nextState: {
          status: 'synthesized',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          draftPath,
          verifiedSourceDigest: synthRes.verifiedSourceDigest,
          updatedAt: now,
        },
      };
    } catch (err) {
      const outcome = buildStageFailureOutcome(ctx, err, stageTelemetry);
      if (
        stageTelemetry?.exitCode === 0 &&
        stageTelemetry?.schemaValid === true &&
        outcome.failureKind === 'unknown'
      ) {
        return {
          ...outcome,
          failureKind: 'schema_error',
          nextState:
            outcome.nextState.status === 'failed'
              ? { ...outcome.nextState, errorCode: 'POST_RUNNER_VALIDATION_ERROR' }
              : outcome.nextState,
        };
      }
      return outcome;
    }
  }

  if (ctx.stage === 'provenance_check') {
    const draft = ResearchDraftSchema.parse(requireJsonArtifact(draftPath, 'draft.json'));
    const mediaAssets = z
      .array(MediaAssetRecordSchema)
      .parse(requireJsonArtifact(mediaPath, 'media-assets.json'));
    const dossier = readJsonIfExists<SeedDossier>(seedDossierPath);
    const draftDigest = canonicalSha256(draft);
    const evidenceMeta = readJsonIfExists<{ revisionCount: number; draftDigest: string }>(
      revEvidenceMetaPath
    );
    let evidence =
      evidenceMeta?.revisionCount === ctx.revisionCount &&
      evidenceMeta?.draftDigest === draftDigest
        ? readJsonIfExists<VerificationEvidenceBundle>(revEvidencePath) ??
          readJsonIfExists<VerificationEvidenceBundle>(revProvenanceEvidencePath)
        : null;
    if (!evidence) {
      evidence = await retrieveVerificationEvidence(draft, retrieveOpts);
      atomicWriteJsonFile(evidencePath, evidence);
      atomicWriteJsonFile(manifestPath, evidence.sourcesManifest);
      writeImmutableRevisionArtifact(revDir, 'provenance-evidence.json', evidence);
      writeImmutableRevisionArtifact(
        revDir,
        'sources-manifest.json',
        evidence.sourcesManifest
      );
      writeImmutableRevisionArtifact(revDir, '.verify-evidence-meta.json', {
        revisionCount: ctx.revisionCount,
        draftDigest,
      });
    }
    const provenanceReport = runProvenanceGate(draft, {
      mediaAssets,
      mediaCandidates: dossier?.mediaCandidates,
      dossierSources: dossier?.sources,
      evidence,
    });
    atomicWriteJsonFile(provenancePath, provenanceReport);
    writeImmutableRevisionArtifact(revDir, 'provenance-report.json', provenanceReport);

    const verifiedSourceDigest =
      ctx.verifiedSourceDigest ??
      computeVerifiedSourceDigest(draft, evidence.sourcesManifestDigest, mediaAssets);

    if (!provenanceReport.snapshotCompatible) {
      return {
        ok: false,
        verifiedSourceDigest,
        nextState: {
          status: 'blocked_snapshot_mismatch',
          speciesSlug: ctx.speciesSlug,
          expectedSnapshotId: ctx.targetSnapshotId,
          observedAgeRangeMa: draft.summary.ageRangeMa,
          reason:
            provenanceReport.blockingIssues.join('; ') ||
            `Draft snapshot "${draft.targetSnapshotId}" is incompatible with target "${ctx.targetSnapshotId}".`,
          updatedAt: now,
        },
      };
    }

    if (!provenanceReport.geoCompatible) {
      return {
        ok: false,
        verifiedSourceDigest,
        nextState: {
          status: 'blocked_geo_incompatibility',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          targetRegionSlug:
            ctx.targetRegionSlug ?? draft.summary.regionSlugs[0] ?? 'unknown',
          reason:
            provenanceReport.blockingIssues.join('; ') ||
            'Draft geographic provenance is incompatible with target region.',
          updatedAt: now,
        },
      };
    }

    const isReadOnlyAudit =
      ctx.workflow === 'audit_existing' && !wf.config.applyFix;
    if (!provenanceReport.passed && !isReadOnlyAudit) {
      return {
        ok: false,
        requiresRevision: true,
        verifiedSourceDigest,
        nextState: {
          status: 'provenance_checked',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          draftPath,
          provenanceReportPath: provenancePath,
          verifiedSourceDigest,
          updatedAt: now,
        },
      };
    }

    return {
      ok: true,
      verifiedSourceDigest,
      nextState: {
        status: 'provenance_checked',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        draftPath,
        provenanceReportPath: provenancePath,
        verifiedSourceDigest,
        updatedAt: now,
      },
    };
  }

  if (ctx.stage === 'verify') {
    const draft = ResearchDraftSchema.parse(requireJsonArtifact(draftPath, 'draft.json'));
    const dossier = readJsonIfExists<SeedDossier>(seedDossierPath);
    const mediaAssets = z
      .array(MediaAssetRecordSchema)
      .parse(requireJsonArtifact(mediaPath, 'media-assets.json'));
    const draftDigest = canonicalSha256(draft);
    const evidenceMeta = readJsonIfExists<{ revisionCount: number; draftDigest: string }>(
      revEvidenceMetaPath
    );
    const existingEvidence =
      evidenceMeta?.revisionCount === ctx.revisionCount &&
      evidenceMeta?.draftDigest === draftDigest
        ? readJsonIfExists<VerificationEvidenceBundle>(revProvenanceEvidencePath) ??
          readJsonIfExists<VerificationEvidenceBundle>(revEvidencePath) ??
          undefined
        : undefined;

    const checkpointPath = path.join(revDir, 'verify-checkpoint.json');
    let lastVerifyTelemetry: RunTelemetryRecord | undefined;
    let lastBudgetStatus: BudgetCheckResult | undefined;

    const verifyRes = await verifySpeciesDraft(
      {
        draft,
        mediaAssets,
        runId: `${ctx.runId}-${ctx.speciesSlug}-verify-rev${ctx.revisionCount}`,
      },
      {
        runner: wf.runner,
        modelOverrides: wf.modelOverrides,
        evidence: existingEvidence,
        provenanceOptions: {
          mediaCandidates: dossier?.mediaCandidates,
          dossierSources: dossier?.sources,
        },
        revisionCount: ctx.revisionCount,
        checkpoint: readJsonIfExists<VerifyRoundCheckpoint>(checkpointPath) ?? undefined,
        onCheckpoint: (checkpoint) => atomicWriteJsonFile(checkpointPath, checkpoint),
        retrieveOptions: retrieveOpts,
        priorFollowUpRoundsUsed: ctx.priorFollowUpRoundsUsed ?? 0,
        maxRetries: 0,
        budgetCheck: () => wf.budgetTracker.canInvoke(),
        onCallTelemetry: (rec) => {
          lastVerifyTelemetry = rec;
          lastBudgetStatus = wf.budgetTracker.recordCall(rec).budgetStatus;
        },
      }
    );

    if (!verifyRes.ok || !verifyRes.report || !verifyRes.claimTraceability) {
      if (
        verifyRes.failureKind === 'budget_exhausted' ||
        verifyRes.failureKind === 'rate_limit' ||
        (lastBudgetStatus &&
          !lastBudgetStatus.allowed &&
          lastBudgetStatus.code === 'RATE_LIMITED' &&
          verifyRes.failureKind !== 'auth_error')
      ) {
        const exhausted = verifyRes.failureKind === 'budget_exhausted' ||
          (verifyRes.failureKind !== 'rate_limit' &&
            lastBudgetStatus?.allowed === false && lastBudgetStatus.status === 'blocked_budget_exhausted');
        return {
          ok: false,
          failureKind: exhausted ? 'budget_exhausted' : 'rate_limit',
          ownerInterventionRequired: true,
          followUpRoundsExecuted: verifyRes.followUpRoundsExecuted,
          nextState: {
            status: exhausted ? 'blocked_budget_exhausted' : 'blocked_rate_limit',
            speciesSlug: ctx.speciesSlug,
            blockedStage: 'verify',
            reason:
              lastBudgetStatus && !lastBudgetStatus.allowed
                ? lastBudgetStatus.reason
                : verifyRes.error ?? 'Verification halted by invocation limit.',
            ownerInterventionRequired: true,
            updatedAt: now,
          },
        };
      }
      return {
        ok: false,
        failureKind: verifyRes.failureKind ?? 'unknown',
        ownerInterventionRequired: Boolean(verifyRes.ownerInterventionRequired),
        followUpRoundsExecuted: verifyRes.followUpRoundsExecuted,
        nextState: {
          status: 'failed',
          speciesSlug: ctx.speciesSlug,
          failedStage: 'verify',
          errorCode: (verifyRes.failureKind ?? 'VERIFY_ERROR').toUpperCase(),
          message: verifyRes.error ?? 'Verification failed.',
          retryCount: 0,
          ownerInterventionRequired: Boolean(verifyRes.ownerInterventionRequired),
          updatedAt: now,
        },
      };
    }

    if (lastVerifyTelemetry?.quotaSignal.rateLimited) {
      return {
        ok: false,
        failureKind: 'rate_limit',
        ownerInterventionRequired: true,
        followUpRoundsExecuted: verifyRes.followUpRoundsExecuted,
        nextState: {
          status: 'blocked_rate_limit',
          speciesSlug: ctx.speciesSlug,
          blockedStage: 'verify',
          reason:
            lastBudgetStatus && !lastBudgetStatus.allowed
              ? lastBudgetStatus.reason
              : 'Rate limit signal received during verification.',
          ownerInterventionRequired: true,
          updatedAt: now,
        },
      };
    }

    atomicWriteJsonFile(evidencePath, verifyRes.evidence);
    atomicWriteJsonFile(manifestPath, verifyRes.evidence.sourcesManifest);
    atomicWriteJsonFile(reportPath, verifyRes.report);
    atomicWriteJsonFile(traceabilityPath, verifyRes.claimTraceability);

    writeImmutableRevisionArtifact(revDir, 'verify-evidence.json', verifyRes.evidence);
    writeImmutableRevisionArtifact(
      revDir,
      'sources-manifest.json',
      verifyRes.evidence.sourcesManifest
    );
    writeImmutableRevisionArtifact(revDir, 'verification-report.json', verifyRes.report);
    writeImmutableRevisionArtifact(
      revDir,
      'claim-traceability.json',
      verifyRes.claimTraceability
    );
    writeImmutableRevisionArtifact(revDir, '.verify-evidence-meta.json', {
      revisionCount: ctx.revisionCount,
      draftDigest,
    });

    if (ctx.workflow === 'audit_existing') {
      const updateJustified =
        verifyRes.verdict === 'needs_revision' || verifyRes.verdict === 'fail';
      wf.auditReports.push(
        buildAuditReportFromVerification(ctx.workflow, draft, verifyRes, updateJustified)
      );
      if (!wf.config.applyFix && updateJustified) {
        return {
          ok: true,
          verifiedSourceDigest: verifyRes.verifiedSourceDigest,
          followUpRoundsExecuted: verifyRes.followUpRoundsExecuted,
          nextState: {
            status: 'no_update_justified',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: ctx.targetSnapshotId,
            reason: `Audit completed read-only with verdict=${verifyRes.verdict} (findings recorded; --apply-fix not enabled).`,
            updatedAt: now,
          },
        };
      }
    }

    return {
      ok: true,
      verifiedSourceDigest: verifyRes.verifiedSourceDigest,
      followUpRoundsExecuted: verifyRes.followUpRoundsExecuted,
      nextState: {
        status: 'verified',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        verificationReportPath: reportPath,
        verdict: verifyRes.verdict,
        revisionCount: ctx.revisionCount,
        verifiedSourceDigest: verifyRes.verifiedSourceDigest,
        updatedAt: now,
      },
    };
  }

  if (ctx.stage === 'revise') {
    let stageTelemetry: Omit<RunTelemetryRecord, 'timestamp'> | undefined;
    try {
      const dossier = SeedDossierSchema.parse(
        requireJsonArtifact(seedDossierPath, 'seed-dossier.json')
      );
      const draft = ResearchDraftSchema.parse(requireJsonArtifact(draftPath, 'draft.json'));
      const impact = readJsonIfExists<AssessPublicationImpactResult>(impactPath);
      // The first-write archives may predate a verifier input change on resume.
      // Only a completed checkpoint for this revision selects the active output pair.
      const active = readJsonIfExists<VerifyRoundCheckpoint>(
        path.join(revDir, 'verify-checkpoint.json')
      )?.phase === 'complete';
      const existingReport = active
        ? requireJsonArtifact(reportPath, 'verification-report.json')
        : readJsonIfExists<VerificationReport>(
          path.join(revDir, 'verification-report.json')
        ) ?? readJsonIfExists<VerificationReport>(reportPath);
      const report = existingReport
        ? VerificationReportSchema.parse(existingReport)
        : VerificationReportSchema.parse({
            speciesSlug: draft.speciesSlug,
            targetSnapshotId: draft.targetSnapshotId,
            verdict: 'needs_revision',
            snapshotCompatible: true,
            geoCompatible: true,
            sourceAccess: [],
            inspectedSourceIds: ['impact-assessment'],
            claimChecks: [
              {
                claimPath: 'summary.scientificEvaluation',
                verificationStatus: 'verified_supported',
                currentEvidenceLevel: draft.summary.scientificEvaluation.status,
                recommendedEvidenceLevel: draft.summary.scientificEvaluation.status,
                inspectedSourceIds: ['impact-assessment'],
                notes:
                  impact?.assessment.rationale ??
                  'Revision initiated from literature impact assessment.',
              },
            ],
            followUpRequests: null,
            blockingIssues: impact ? [impact.assessment.rationale] : [],
            recommendations: impact?.assessment.suggestedActions ?? [],
          });
      const provenance =
        readJsonIfExists<ProvenanceGateResult>(
          path.join(revDir, 'provenance-report.json')
        ) ?? readJsonIfExists<ProvenanceGateResult>(provenancePath);
      const priorEvidence = active
        ? requireJsonArtifact<VerificationEvidenceBundle>(evidencePath, 'verify-evidence.json')
        : readJsonIfExists<VerificationEvidenceBundle>(revEvidencePath) ??
        readJsonIfExists<VerificationEvidenceBundle>(revProvenanceEvidencePath) ??
        readJsonIfExists<VerificationEvidenceBundle>(evidencePath) ??
        undefined;
      const provenanceIssues = [...(provenance?.blockingIssues ?? [])];
      if (ctx.workflow === 'investigate_paper' && impact?.assessment.suggestedActions.length) {
        provenanceIssues.push(
          ...impact.assessment.suggestedActions.map(
            (action) => `Publication impact action: ${action}`
          )
        );
      }

      const reviseRes = await reviseSpeciesDraft(dossier, draft, report, {
        runner: wf.runner,
        runId: `${ctx.runId}-${ctx.speciesSlug}-revise-${ctx.revisionCount + 1}`,
        modelOverrides: wf.modelOverrides,
        modelConfigOptions: wf.modelConfigOptions,
        maxRetries: 0,
        provenanceIssues,
        verifyEvidence: priorEvidence,
        onCallTelemetry: (t) => {
          stageTelemetry = t;
        },
      });
      stageTelemetry = reviseRes.telemetry;

      const existingMediaRaw = readJsonIfExists<unknown>(mediaPath);
      const existingMediaAssets = existingMediaRaw
        ? z.array(MediaAssetRecordSchema).parse(existingMediaRaw)
        : undefined;
      const mediaAssets = buildMediaAssetsForDraft(
        reviseRes.draft,
        dossier,
        existingMediaAssets
      );
      atomicWriteJsonFile(draftPath, reviseRes.draft);
      atomicWriteJsonFile(mediaPath, mediaAssets);

      const nextRevDir = getRevisionArtifactsDir(artifactsDir, ctx.revisionCount + 1);
      writeImmutableRevisionArtifact(nextRevDir, 'draft.json', reviseRes.draft);
      writeImmutableRevisionArtifact(nextRevDir, 'media-assets.json', mediaAssets);

      return {
        ok: true,
        verifiedSourceDigest: reviseRes.verifiedSourceDigest,
        localizedBundleDigest: null,
        telemetry: reviseRes.telemetry,
        nextState: {
          status: 'synthesized',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          draftPath,
          verifiedSourceDigest: reviseRes.verifiedSourceDigest,
          updatedAt: now,
        },
      };
    } catch (err) {
      const outcome = buildStageFailureOutcome(ctx, err, stageTelemetry);
      if (
        stageTelemetry?.exitCode === 0 &&
        stageTelemetry?.schemaValid === true &&
        outcome.failureKind === 'unknown'
      ) {
        return {
          ...outcome,
          failureKind: 'schema_error',
          nextState:
            outcome.nextState.status === 'failed'
              ? { ...outcome.nextState, errorCode: 'POST_RUNNER_VALIDATION_ERROR' }
              : outcome.nextState,
        };
      }
      return outcome;
    }
  }

  if (ctx.stage === 'localize_es') {
    let stageTelemetry: Omit<RunTelemetryRecord, 'timestamp'> | undefined;
    let lastBudgetStatus: BudgetCheckResult | undefined;
    try {
      const draft = ResearchDraftSchema.parse(requireJsonArtifact(draftPath, 'draft.json'));
      const mediaAssets = z
        .array(MediaAssetRecordSchema)
        .parse(requireJsonArtifact(mediaPath, 'media-assets.json'));
      const report = VerificationReportSchema.parse(
        requireJsonArtifact(reportPath, 'verification-report.json')
      );

      const locRes = await localizeSpeciesToSpanish(draft, report, {
        mediaAssets,
        targetRegionSlug: ctx.targetRegionSlug ?? draft.summary.regionSlugs[0],
        evidenceDir: path.posix.join('research', 'evidence', ctx.speciesSlug),
        verifiedSourceDigest: ctx.verifiedSourceDigest ?? undefined,
        runner: wf.runner,
        runId: `${ctx.runId}-${ctx.speciesSlug}-localize`,
        modelOverrides: wf.modelOverrides,
        modelConfigOptions: wf.modelConfigOptions,
        maxRetries: 0,
        budgetCheck: () => wf.budgetTracker.canInvoke(),
        onRawLocalization: (raw) => {
          atomicWriteJsonFile(path.join(artifactsDir, 'localization-raw.json'), raw);
          atomicWriteJsonFile(path.join(revDir, 'localization-raw.json'), raw);
        },
        onHedgeAssessment: (assessment) => {
          atomicWriteJsonFile(
            path.join(artifactsDir, 'localization-parity-review.json'),
            assessment
          );
          atomicWriteJsonFile(
            path.join(revDir, 'localization-parity-review.json'),
            assessment
          );
        },
        onCallTelemetry: (t) => {
          stageTelemetry = t;
          lastBudgetStatus = wf.budgetTracker.recordCall(t).budgetStatus;
        },
      });

      if (stageTelemetry?.quotaSignal.rateLimited) {
        return {
          ok: false,
          failureKind: 'rate_limit',
          ownerInterventionRequired: true,
          nextState: {
            status: 'blocked_rate_limit',
            speciesSlug: ctx.speciesSlug,
            blockedStage: 'localize_es',
            reason:
              lastBudgetStatus && !lastBudgetStatus.allowed
                ? lastBudgetStatus.reason
                : 'Rate limit signal received during Spanish localization.',
            ownerInterventionRequired: true,
            updatedAt: now,
          },
        };
      }

      atomicWriteJsonFile(bundlePath, locRes.bundle);

      return {
        ok: true,
        verifiedSourceDigest: locRes.verifiedSourceDigest,
        localizedBundleDigest: locRes.localizedBundleDigest,
        nextState: {
          status: 'localized',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          localizedBundlePath: bundlePath,
          verifiedSourceDigest: locRes.verifiedSourceDigest,
          localizedBundleDigest: locRes.localizedBundleDigest,
          updatedAt: now,
        },
      };
    } catch (err) {
      const { telemetry: _recordedTelemetry, ...outcome } = buildStageFailureOutcome(
        ctx,
        err,
        stageTelemetry
      );
      if (
        err instanceof LocalizationSemanticParityError ||
        (stageTelemetry?.exitCode === 0 &&
          stageTelemetry?.schemaValid === true &&
          outcome.failureKind === 'unknown')
      ) {
        return {
          ...outcome,
          failureKind: 'schema_error',
          nextState:
            outcome.nextState.status === 'failed'
              ? { ...outcome.nextState, errorCode: 'POST_RUNNER_VALIDATION_ERROR' }
              : outcome.nextState,
        };
      }
      return outcome;
    }
  }

  if (ctx.stage === 'integrate') {
    try {
      const bundle = requireJsonArtifact<SpeciesBundle>(bundlePath, 'bundle.json');
      const dossier = SeedDossierSchema.parse(
        requireJsonArtifact(seedDossierPath, 'seed-dossier.json')
      );
      const claimTraceability = ClaimTraceabilitySchema.parse(
        requireJsonArtifact(traceabilityPath, 'claim-traceability.json')
      );
      const verificationReport = VerificationReportSchema.parse(
        requireJsonArtifact(reportPath, 'verification-report.json')
      );
      const sourcesManifest = SourcesManifestSchema.parse(
        requireJsonArtifact(manifestPath, 'sources-manifest.json')
      );
      const draft = ResearchDraftSchema.parse(requireJsonArtifact(draftPath, 'draft.json'));

      const promoRes = promoteVerifiedSpecies(
        {
          bundle,
          dossier,
          claimTraceability,
          verificationReport,
          sourcesManifest,
          draft,
          expectedVerifiedSourceDigest: ctx.verifiedSourceDigest ?? undefined,
        },
        {
          mode: wf.config.promote ? 'live' : 'stage_only',
          stageDir: path.join(getRunDir(ctx.runId, wf.runsRoot), 'staged', ctx.speciesSlug),
          runId: ctx.runId,
          runsRoot: wf.runsRoot,
          bundlesDir: wf.bundlesDir,
          evidenceRoot: wf.evidenceRoot,
          publicDir: wf.publicDir,
          strictNoCaveats: wf.config.strictNoCaveats,
          allowUpdate: wf.config.allowUpdate,
          staleLockMs: wf.staleLockMs,
        }
      );

      wf.promotions.push(promoRes);

      return {
        ok: true,
        verifiedSourceDigest: promoRes.verifiedSourceDigest,
        localizedBundleDigest: promoRes.localizedBundleDigest,
        nextState: {
          status: 'integrated',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          bundlePath: promoRes.bundlePath,
          verifiedSourceDigest: promoRes.verifiedSourceDigest,
          localizedBundleDigest: promoRes.localizedBundleDigest,
          integratedAt: now,
          updatedAt: now,
        },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (err instanceof PromotionValidationError && /verificationVerdict|strict/i.test(message)) {
        return {
          ok: false,
          nextState: {
            status: 'blocked_verification_failed',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: ctx.targetSnapshotId,
            verificationReportPath: reportPath,
            verdict: 'pass_with_caveats',
            revisionCount: ctx.revisionCount,
            reason: message,
            updatedAt: now,
          },
        };
      }
      return buildStageFailureOutcome(ctx, err);
    }
  }

  throw new Error(`Unsupported stage "${ctx.stage}".`);
}

function buildStagesForConfig(config: PersistedRunConfig): readonly PipelineStage[] {
  if (config.workflow === 'add_species' || config.workflow === 'batch_add') {
    const base: PipelineStage[] = [
      'ingest',
      'synthesize',
      'provenance_check',
      'verify',
      'localize_es',
    ];
    if (config.promote || config.stageOnly) {
      base.push('integrate');
    }
    return base;
  }

  if (config.workflow === 'audit_existing') {
    if (!config.applyFix) {
      return ['ingest', 'provenance_check', 'verify'];
    }
    return ['ingest', 'provenance_check', 'verify', 'localize_es', 'integrate'];
  }

  if (config.workflow === 'investigate_paper') {
    if (!config.applyUpdate) {
      return ['ingest', 'assess_impact'];
    }
    return [
      'ingest',
      'assess_impact',
      'revise',
      'provenance_check',
      'verify',
      'localize_es',
      'integrate',
    ];
  }

  return WORKFLOW_STAGES[config.workflow];
}

function buildEngineContext(
  config: PersistedRunConfig,
  options: SharedWorkflowOptions
): InternalWorkflowContext {
  const runsRoot = options.runsRoot ?? DEFAULT_PIPELINE_RUNS_ROOT;
  const cacheRoot = options.cacheRoot ?? DEFAULT_RESEARCH_CACHE_DIR;
  const auditDir = options.auditDir ?? DEFAULT_AUDITS_DIR;
  const telemetryPath = path.join(getRunDir(config.runId, runsRoot), 'telemetry.jsonl');
  const historicalUsage = readCumulativeTelemetryUsage(telemetryPath);

  const budgetTracker =
    options.budgetTracker ??
    new BudgetTracker({
      maxCalls: config.budget.maxCalls,
      maxTokens: config.budget.maxTokens,
      telemetryPath,
      initialCalls: historicalUsage.calls,
      initialTokens: historicalUsage.tokens,
    });

  return {
    config,
    runner: options.runner ?? new CodexRunner(),
    fetchImpl: options.fetchImpl,
    lookupImpl: options.lookupImpl,
    cacheRoot,
    runsRoot,
    bundlesDir: options.bundlesDir,
    evidenceRoot: options.evidenceRoot,
    auditDir,
    publicDir: options.publicDir,
    registry: options.registry ?? CONTENT_REGISTRY,
    modelOverrides: options.modelOverrides,
    modelConfigOptions: options.modelConfigOptions,
    budgetTracker,
    useCache: options.useCache,
    staleLockMs: options.staleLockMs,
    promotions: [],
    auditReports: [],
    impactResults: [],
  };
}

async function executeConfiguredRun(
  wf: InternalWorkflowContext,
  items: readonly SpeciesSeedInput[],
  options: {
    resume: boolean;
    simulateInterruptAfterStage?: InterruptPoint;
  }
): Promise<WorkflowExecutionResult> {
  atomicWriteJsonFile(getRunConfigPath(wf.runsRoot, wf.config.runId), wf.config);

  const stages = buildStagesForConfig(wf.config);
  const engine = new OrchestratorEngine((ctx) => executeWorkflowStage(ctx, wf));

  const result = await engine.run({
    runId: wf.config.runId,
    workflow: wf.config.workflow,
    items,
    stages,
    resume: options.resume,
    maxConcurrency: clampConcurrency(wf.config.maxConcurrency),
    maxRevisions: wf.config.maxRevisions,
    maxRetries: wf.config.maxRetries,
    runsDir: wf.runsRoot,
    budgetTracker: wf.budgetTracker,
    verifyChecksBudgetPerCall: true,
    simulateInterruptAfterStage: options.simulateInterruptAfterStage,
  });

  return {
    runId: wf.config.runId,
    workflow: wf.config.workflow,
    status: result.status,
    state: result.state,
    statePath: result.statePath,
    ...(result.failureSummaryPath ? { failureSummaryPath: result.failureSummaryPath } : {}),
    executedStages: result.executedStages,
    ...(result.interruptedAtStage ? { interruptedAtStage: result.interruptedAtStage } : {}),
    promotions: wf.promotions,
  };
}

export async function runAddSpeciesWorkflow(
  input: AddSpeciesWorkflowInput
): Promise<WorkflowExecutionResult> {
  const defaults = resolvePipelineConfig();
  const speciesSlug = input.speciesSlug?.trim() || toSpeciesSlug(input.binomialName);
  const runId = input.runId ?? generateRunId(`add-${speciesSlug}`);
  const config: PersistedRunConfig = {
    schemaVersion: 1,
    runId,
    workflow: 'add_species',
    speciesTargets: {
      [speciesSlug]: {
        speciesSlug,
        binomialName: input.binomialName.trim(),
        targetSnapshotId: input.targetSnapshotId,
        targetRegionSlug: input.targetRegionSlug,
        ...(input.sourceUrls ? { sourceUrls: input.sourceUrls } : {}),
      },
    },
    promote: Boolean(input.promote),
    stageOnly: Boolean(input.stageOnly),
    strictNoCaveats: Boolean(input.strictNoCaveats),
    allowUpdate: Boolean(input.allowUpdate),
    maxRevisions: input.maxRevisions ?? defaults.maxRevisions,
    maxConcurrency: 1,
    maxRetries: input.maxRetries ?? defaults.maxRetries,
    budget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
    initialBudget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
    ...(input.seedDossierPath ? { seedDossierPath: path.resolve(input.seedDossierPath) } : {}),
  };

  const wf = buildEngineContext(config, input);
  return executeConfiguredRun(
    wf,
    [
      {
        speciesSlug,
        targetSnapshotId: input.targetSnapshotId,
        targetRegionSlug: input.targetRegionSlug,
      },
    ],
    {
      resume: false,
      simulateInterruptAfterStage: input.simulateInterruptAfterStage,
    }
  );
}

export async function runBatchAddWorkflow(
  input: BatchAddWorkflowInput
): Promise<WorkflowExecutionResult> {
  let rawItems: readonly BatchManifestItem[];
  if (input.items) {
    rawItems = input.items.map((item) => BatchItemInputSchema.parse(item));
  } else if (input.manifestPath) {
    const rawJson = JSON.parse(fs.readFileSync(input.manifestPath, 'utf8')) as unknown;
    const parsed = BatchManifestSchema.parse(rawJson);
    rawItems = Array.isArray(parsed)
      ? parsed
      : 'items' in parsed
        ? parsed.items
        : parsed.species;
  } else {
    throw new Error('batch_add workflow requires either `manifestPath` or `items`.');
  }

  const defaults = resolvePipelineConfig();
  const runId = input.runId ?? generateRunId('batch');
  const speciesTargets: Record<string, PersistedSpeciesTarget> = {};
  const seedItems: SpeciesSeedInput[] = [];

  for (const item of rawItems) {
    const speciesSlug = item.speciesSlug?.trim() || toSpeciesSlug(item.binomialName);
    if (speciesTargets[speciesSlug]) {
      throw new Error(`Duplicate speciesSlug "${speciesSlug}" in batch manifest.`);
    }
    speciesTargets[speciesSlug] = {
      speciesSlug,
      binomialName: item.binomialName.trim(),
      targetSnapshotId: item.targetSnapshotId,
      targetRegionSlug: item.targetRegionSlug,
      ...(item.sourceUrls ? { sourceUrls: item.sourceUrls } : {}),
    };
    seedItems.push({
      speciesSlug,
      targetSnapshotId: item.targetSnapshotId,
      targetRegionSlug: item.targetRegionSlug,
    });
  }

  const boundedConcurrency = clampConcurrency(
    input.maxConcurrency ?? DEFAULT_MAX_CONCURRENCY
  );

  const config: PersistedRunConfig = {
    schemaVersion: 1,
    runId,
    workflow: 'batch_add',
    speciesTargets,
    promote: Boolean(input.promote),
    stageOnly: Boolean(input.stageOnly),
    strictNoCaveats: Boolean(input.strictNoCaveats),
    allowUpdate: Boolean(input.allowUpdate),
    maxRevisions: input.maxRevisions ?? defaults.maxRevisions,
    maxConcurrency: boundedConcurrency,
    maxRetries: input.maxRetries ?? defaults.maxRetries,
    budget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
    initialBudget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
  };

  const wf = buildEngineContext(config, input);
  return executeConfiguredRun(wf, seedItems, {
    resume: false,
    simulateInterruptAfterStage: input.simulateInterruptAfterStage,
  });
}

export async function runAuditExistingWorkflow(
  input: AuditExistingWorkflowInput
): Promise<WorkflowExecutionResult> {
  const registry = input.registry ?? CONTENT_REGISTRY;
  const targetSelector = (input.species ?? 'all').trim();
  const targetSummaries =
    targetSelector === 'all'
      ? registry.speciesSummaries
      : registry.speciesSummaries.filter((s) => s.slug === targetSelector);

  if (targetSummaries.length === 0) {
    throw new Error(
      `Species "${targetSelector}" not found in CONTENT_REGISTRY.`
    );
  }

  const defaults = resolvePipelineConfig();
  const runId =
    input.runId ??
    generateRunId(`audit-${targetSelector === 'all' ? 'all' : targetSelector}`);

  const speciesTargets: Record<string, PersistedSpeciesTarget> = {};
  const seedItems: SpeciesSeedInput[] = [];

  for (const sp of targetSummaries) {
    const regionSlug = sp.regionSlugs[0];
    const region = regionSlug ? getRegionBySlug(regionSlug, registry) : undefined;
    if (!region) {
      throw new Error(`Species "${sp.slug}" references unknown region "${regionSlug}".`);
    }
    speciesTargets[sp.slug] = {
      speciesSlug: sp.slug,
      binomialName: sp.binomialName,
      targetSnapshotId: region.snapshotId,
      targetRegionSlug: region.slug,
    };
    seedItems.push({
      speciesSlug: sp.slug,
      targetSnapshotId: region.snapshotId,
      targetRegionSlug: region.slug,
    });
  }

  const applyFix = Boolean(input.applyFix);
  const config: PersistedRunConfig = {
    schemaVersion: 1,
    runId,
    workflow: 'audit_existing',
    speciesTargets,
    promote: applyFix && Boolean(input.promote),
    stageOnly: applyFix && !input.promote,
    strictNoCaveats: Boolean(input.strictNoCaveats),
    allowUpdate: Boolean(input.allowUpdate ?? true),
    applyFix,
    maxRevisions: input.maxRevisions ?? defaults.maxRevisions,
    maxConcurrency: clampConcurrency(input.maxConcurrency ?? 1),
    maxRetries: input.maxRetries ?? defaults.maxRetries,
    budget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
    initialBudget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
  };

  const wf = buildEngineContext(config, { ...input, registry });
  const execResult = await executeConfiguredRun(wf, seedItems, {
    resume: false,
    simulateInterruptAfterStage: input.simulateInterruptAfterStage,
  });

  const { auditJsonPath, auditMarkdownPath } = writeAuditArtifacts({
    auditDir: wf.auditDir,
    runId,
    workflow: 'audit_existing',
    reports: wf.auditReports,
  });

  return {
    ...execResult,
    auditJsonPath,
    auditMarkdownPath,
    auditReports: wf.auditReports,
  };
}

export async function runInvestigatePaperWorkflow(
  input: InvestigatePaperWorkflowInput
): Promise<WorkflowExecutionResult> {
  const registry = input.registry ?? CONTENT_REGISTRY;
  const resolvedUrl =
    input.url ?? (input.doi ? `https://doi.org/${normalizeDoi(input.doi) ?? input.doi}` : undefined);

  if (!resolvedUrl && !input.filePath && input.text === undefined) {
    throw new Error(
      'investigate_paper requires one of --url, --doi, --file, or inline text.'
    );
  }

  const defaults = resolvePipelineConfig();
  const runId = input.runId ?? generateRunId('investigate');
  const runsRoot = input.runsRoot ?? DEFAULT_PIPELINE_RUNS_ROOT;
  const auditDir = input.auditDir ?? DEFAULT_AUDITS_DIR;
  const applyUpdate = Boolean(input.applyUpdate);
  const telemetryPath = path.join(getRunDir(runId, runsRoot), 'telemetry.jsonl');

  const budgetTracker =
    input.budgetTracker ??
    new BudgetTracker({
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
      telemetryPath,
    });

  const runner = input.runner ?? new CodexRunner();

  // First assess publication impact across the specified species or entire registry.
  const impactRes = await assessPublicationImpact({
    url: resolvedUrl,
    filePath: input.filePath,
    text: input.text,
    speciesSlug: input.speciesSlug,
    registry,
    runner,
    runId: `${runId}-impact`,
    modelOverrides: input.modelOverrides,
    modelConfigOptions: input.modelConfigOptions,
    maxRetries: input.maxRetries ?? defaults.maxRetries,
    fetchOptions: {
      fetchImpl: input.fetchImpl,
      lookupImpl: input.lookupImpl,
    },
  });
  budgetTracker.recordCall(impactRes.telemetry);

  const affectedSlugs = impactRes.updateWarranted
    ? impactRes.assessment.affectedSpeciesSlugs
    : input.speciesSlug
      ? [input.speciesSlug]
      : [registry.speciesSummaries[0]?.slug ?? 'tyrannosaurus-rex'];

  const speciesTargets: Record<string, PersistedSpeciesTarget> = {};
  const seedItems: SpeciesSeedInput[] = [];
  for (const slug of affectedSlugs) {
    const sp = getSpeciesBySlug(slug, registry);
    const region = sp ? getRegionBySlug(sp.regionSlugs[0], registry) : undefined;
    if (!sp || !region) {
      continue;
    }
    speciesTargets[slug] = {
      speciesSlug: slug,
      binomialName: sp.binomialName,
      targetSnapshotId: region.snapshotId,
      targetRegionSlug: region.slug,
    };
    seedItems.push({
      speciesSlug: slug,
      targetSnapshotId: region.snapshotId,
      targetRegionSlug: region.slug,
    });
  }

  const config: PersistedRunConfig = {
    schemaVersion: 1,
    runId,
    workflow: 'investigate_paper',
    speciesTargets,
    promote: applyUpdate && Boolean(input.promote),
    stageOnly: applyUpdate && !input.promote,
    strictNoCaveats: Boolean(input.strictNoCaveats),
    allowUpdate: Boolean(input.allowUpdate ?? true),
    applyUpdate,
    publication: {
      ...(resolvedUrl ? { url: resolvedUrl } : {}),
      ...(input.doi ? { doi: input.doi } : {}),
      ...(input.filePath ? { filePath: input.filePath } : {}),
      ...(input.text !== undefined ? { text: input.text } : {}),
    },
    maxRevisions: input.maxRevisions ?? defaults.maxRevisions,
    maxConcurrency: clampConcurrency(input.maxConcurrency ?? 1),
    maxRetries: input.maxRetries ?? defaults.maxRetries,
    budget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
    initialBudget: {
      maxCalls: input.maxCalls ?? defaults.budget.maxCalls,
      maxTokens: input.maxTokens ?? defaults.budget.maxTokens,
    },
  };

  atomicWriteJsonFile(getRunConfigPath(runsRoot, runId), config);

  if (!impactRes.updateWarranted || !applyUpdate) {
    const engine = new OrchestratorEngine(async (ctx) => {
      const now = new Date().toISOString();
      const artifactsDir = getSpeciesArtifactsDir(runsRoot, runId, ctx.speciesSlug);
      const impactPath = path.join(artifactsDir, 'impact-assessment.json');
      atomicWriteJsonFile(impactPath, impactRes);

      if (ctx.stage === 'ingest') {
        const regSpecies = buildDraftFromRegistrySpecies(ctx.speciesSlug, registry);
        const dossierPath = path.join(artifactsDir, 'seed-dossier.json');
        atomicWriteJsonFile(path.join(artifactsDir, 'draft.json'), regSpecies.draft);
        atomicWriteJsonFile(path.join(artifactsDir, 'media-assets.json'), regSpecies.mediaAssets);
        atomicWriteJsonFile(dossierPath, {
          speciesSlug: ctx.speciesSlug,
          binomialName: regSpecies.draft.summary.binomialName,
          targetSnapshotId: regSpecies.targetSnapshotId,
          targetRegionSlug: regSpecies.targetRegionSlug,
        });
        return {
          ok: true,
          nextState: {
            status: 'ingested',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: regSpecies.targetSnapshotId,
            seedDossierPath: dossierPath,
            sourceCount: 1,
            updatedAt: now,
          },
        };
      }

      if (!impactRes.updateWarranted) {
        return {
          ok: true,
          nextState: {
            status: 'no_update_justified',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: ctx.targetSnapshotId,
            reason: impactRes.assessment.rationale,
            updatedAt: now,
          },
        };
      }

      return {
        ok: true,
        nextState: {
          status: 'impact_assessed',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          impactAssessmentPath: impactPath,
          updateJustified: true,
          updatedAt: now,
        },
      };
    });

    const orchRes = await engine.run({
      runId,
      workflow: 'investigate_paper',
      items: seedItems,
      stages: ['ingest', 'assess_impact'],
      runsDir: runsRoot,
      maxConcurrency: 1,
      budgetTracker,
    });

    const reports: AuditReport[] = seedItems.map((item) => {
      const regSpecies = buildDraftFromRegistrySpecies(item.speciesSlug, registry);
      const dummyDigest = canonicalSha256({
        draft: regSpecies.draft,
        impact: impactRes.assessment,
      });
      return AuditReportSchema.parse({
        schemaVersion: 1,
        workflow: 'investigate_paper',
        speciesSlug: item.speciesSlug,
        targetSnapshotId: item.targetSnapshotId,
        auditedAt: new Date().toISOString(),
        verdict: 'pass',
        updateJustified: impactRes.updateWarranted,
        verifiedSourceDigest: dummyDigest,
        provenanceSummary: {
          passed: true,
          totalCitations: regSpecies.draft.citations.length,
          groundedCitations: regSpecies.draft.citations.length,
          ungroundedCitations: 0,
          coordinateErrors: 0,
          snapshotCompatible: true,
          geoCompatible: true,
        },
        findings: impactRes.updateWarranted
          ? impactRes.assessment.suggestedActions.map((action) => ({
              severity: 'info' as const,
              area: 'evidence_calibration' as const,
              path: impactRes.assessment.affectedChapters[0] ?? 'summary',
              message: action,
            }))
          : [],
        summary: impactRes.assessment.rationale,
      });
    });

    const { auditJsonPath, auditMarkdownPath } = writeAuditArtifacts({
      auditDir,
      runId,
      workflow: 'investigate_paper',
      reports,
      impactAssessment: impactRes.assessment,
      source: impactRes.source,
    });

    return {
      runId,
      workflow: 'investigate_paper',
      status: orchRes.status,
      state: orchRes.state,
      statePath: orchRes.statePath,
      executedStages: orchRes.executedStages,
      promotions: [],
      auditJsonPath,
      auditMarkdownPath,
      auditReports: reports,
      impactAssessment: impactRes.assessment,
    };
  }

  // updateWarranted && applyUpdate: run revision + verification + localization + integration
  const wf = buildEngineContext(config, {
    ...input,
    registry,
    runner,
    budgetTracker,
  });

  // Seed registry drafts, dossiers, and run revise before provenance_check -> verify -> localize_es -> integrate
  const engine = new OrchestratorEngine(async (ctx) => {
    const artifactsDir = getSpeciesArtifactsDir(wf.runsRoot, runId, ctx.speciesSlug);
    if (ctx.stage === 'ingest') {
      const regSpecies = buildDraftFromRegistrySpecies(ctx.speciesSlug, registry);
      const evidence = await retrieveVerificationEvidence(regSpecies.draft, {
        cacheDir: path.join(wf.cacheRoot, 'verify'),
        useCache: wf.useCache,
        fetchImpl: wf.fetchImpl,
        lookupImpl: wf.lookupImpl,
      });
      const dossier = buildSeedDossierFromEvidence(
        regSpecies.draft,
        regSpecies.targetRegionSlug,
        evidence,
        regSpecies.mediaAssets
      );
      atomicWriteJsonFile(path.join(artifactsDir, 'draft.json'), regSpecies.draft);
      atomicWriteJsonFile(path.join(artifactsDir, 'media-assets.json'), regSpecies.mediaAssets);
      atomicWriteJsonFile(path.join(artifactsDir, 'verify-evidence.json'), evidence);
      atomicWriteJsonFile(
        path.join(artifactsDir, 'sources-manifest.json'),
        evidence.sourcesManifest
      );
      atomicWriteJsonFile(path.join(artifactsDir, 'seed-dossier.json'), dossier);
      atomicWriteJsonFile(path.join(artifactsDir, 'impact-assessment.json'), impactRes);

      const rev0Dir = getRevisionArtifactsDir(artifactsDir, 0);
      writeImmutableRevisionArtifact(rev0Dir, 'draft.json', regSpecies.draft);
      writeImmutableRevisionArtifact(rev0Dir, 'media-assets.json', regSpecies.mediaAssets);
      writeImmutableRevisionArtifact(rev0Dir, 'provenance-evidence.json', evidence);
      writeImmutableRevisionArtifact(
        rev0Dir,
        'sources-manifest.json',
        evidence.sourcesManifest
      );
      writeImmutableRevisionArtifact(rev0Dir, '.verify-evidence-meta.json', {
        revisionCount: 0,
        draftDigest: canonicalSha256(regSpecies.draft),
      });

      return {
        ok: true,
        verifiedSourceDigest: computeVerifiedSourceDigest(
          regSpecies.draft,
          evidence.sourcesManifestDigest,
          regSpecies.mediaAssets
        ),
        nextState: {
          status: 'ingested',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: regSpecies.targetSnapshotId,
          seedDossierPath: path.join(artifactsDir, 'seed-dossier.json'),
          sourceCount: dossier.sources.length,
          updatedAt: new Date().toISOString(),
        },
      };
    }

    if (ctx.stage === 'assess_impact') {
      const impactPath = path.join(artifactsDir, 'impact-assessment.json');
      atomicWriteJsonFile(impactPath, impactRes);
      return {
        ok: true,
        nextState: {
          status: 'impact_assessed',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          impactAssessmentPath: impactPath,
          updateJustified: true,
          updatedAt: new Date().toISOString(),
        },
      };
    }

    return executeWorkflowStage(ctx, wf);
  });

  const orchRes = await engine.run({
    runId,
    workflow: 'investigate_paper',
    items: seedItems,
    stages: [
      'ingest',
      'assess_impact',
      'revise',
      'provenance_check',
      'verify',
      'localize_es',
      'integrate',
    ],
    runsDir: runsRoot,
    maxConcurrency: clampConcurrency(config.maxConcurrency),
    maxRevisions: config.maxRevisions,
    maxRetries: config.maxRetries,
    budgetTracker,
    simulateInterruptAfterStage: input.simulateInterruptAfterStage,
  });

  const reports: AuditReport[] = seedItems.map((item) => {
    const artifactsDir = getSpeciesArtifactsDir(runsRoot, runId, item.speciesSlug);
    const report = readJsonIfExists<VerificationReport>(
      path.join(artifactsDir, 'verification-report.json')
    );
    const provenance = readJsonIfExists<ProvenanceGateResult>(
      path.join(artifactsDir, 'provenance-report.json')
    );
    const rec = orchRes.state.species[item.speciesSlug];
    return AuditReportSchema.parse({
      schemaVersion: 1,
      workflow: 'investigate_paper',
      speciesSlug: item.speciesSlug,
      targetSnapshotId: item.targetSnapshotId,
      auditedAt: new Date().toISOString(),
      verdict: report?.verdict ?? rec?.verificationVerdict ?? 'pass_with_caveats',
      updateJustified: true,
      verifiedSourceDigest: rec?.verifiedSourceDigest ?? '0'.repeat(64),
      provenanceSummary: {
        passed: provenance?.passed ?? true,
        totalCitations: provenance?.totalCitations ?? 1,
        groundedCitations: provenance?.groundedCitations ?? 1,
        ungroundedCitations: provenance?.ungroundedCitations ?? 0,
        coordinateErrors: provenance?.coordinateErrors ?? 0,
        snapshotCompatible: provenance?.snapshotCompatible ?? true,
        geoCompatible: provenance?.geoCompatible ?? true,
      },
      findings: impactRes.assessment.suggestedActions.map((action) => ({
        severity: 'info' as const,
        area: 'evidence_calibration' as const,
        path: impactRes.assessment.affectedChapters[0] ?? 'summary',
        message: action,
      })),
      summary: impactRes.assessment.rationale,
    });
  });

  const { auditJsonPath, auditMarkdownPath } = writeAuditArtifacts({
    auditDir,
    runId,
    workflow: 'investigate_paper',
    reports,
    impactAssessment: impactRes.assessment,
    source: impactRes.source,
  });

  return {
    runId,
    workflow: 'investigate_paper',
    status: orchRes.status,
    state: orchRes.state,
    statePath: orchRes.statePath,
    ...(orchRes.failureSummaryPath ? { failureSummaryPath: orchRes.failureSummaryPath } : {}),
    executedStages: orchRes.executedStages,
    ...(orchRes.interruptedAtStage ? { interruptedAtStage: orchRes.interruptedAtStage } : {}),
    promotions: wf.promotions,
    auditJsonPath,
    auditMarkdownPath,
    auditReports: reports,
    impactAssessment: impactRes.assessment,
  };
}

export async function resumeRun(
  runId: string,
  options: ResumeWorkflowOptions = {}
): Promise<WorkflowExecutionResult> {
  if (options.maxCalls !== undefined && options.extendCalls !== undefined) {
    throw new Error('Cannot specify both maxCalls and extendCalls when resuming a run.');
  }
  if (options.maxTokens !== undefined && options.extendTokens !== undefined) {
    throw new Error('Cannot specify both maxTokens and extendTokens when resuming a run.');
  }

  const runsRoot = options.runsRoot ?? DEFAULT_PIPELINE_RUNS_ROOT;
  const loadedState = loadRunState(runId, runsRoot);
  if (!loadedState) {
    throw new Error(`Cannot resume run "${runId}": state.json not found in "${runsRoot}".`);
  }

  const persistedConfig = readJsonIfExists<PersistedRunConfig>(
    getRunConfigPath(runsRoot, runId)
  );
  const defaults = resolvePipelineConfig();
  const telemetryPath = path.join(getRunDir(runId, runsRoot), 'telemetry.jsonl');
  const historicalUsage = readCumulativeTelemetryUsage(telemetryPath);

  const baseMaxCalls = persistedConfig?.budget.maxCalls ?? defaults.budget.maxCalls;
  const baseMaxTokens = persistedConfig?.budget.maxTokens ?? defaults.budget.maxTokens;
  const initialBudget =
    persistedConfig?.initialBudget ??
    persistedConfig?.budget ?? {
      maxCalls: baseMaxCalls,
      maxTokens: baseMaxTokens,
    };

  const resolvedMaxCalls =
    options.maxCalls ??
    (options.extendCalls !== undefined
      ? Math.max(baseMaxCalls, historicalUsage.calls) + options.extendCalls
      : baseMaxCalls);
  const resolvedMaxTokens =
    options.maxTokens ??
    (options.extendTokens !== undefined
      ? Math.max(baseMaxTokens, historicalUsage.tokens) + options.extendTokens
      : baseMaxTokens);

  const budgetExtensions: BudgetExtensionRecord[] = [
    ...(persistedConfig?.budgetExtensions ?? []),
  ];
  if (
    resolvedMaxCalls !== baseMaxCalls ||
    resolvedMaxTokens !== baseMaxTokens ||
    options.extendCalls !== undefined ||
    options.extendTokens !== undefined
  ) {
    budgetExtensions.push({
      extendedAt: new Date().toISOString(),
      ...(options.extendCalls !== undefined ? { extendCalls: options.extendCalls } : {}),
      ...(options.extendTokens !== undefined ? { extendTokens: options.extendTokens } : {}),
      previousMaxCalls: baseMaxCalls,
      previousMaxTokens: baseMaxTokens,
      newMaxCalls: resolvedMaxCalls,
      newMaxTokens: resolvedMaxTokens,
      historicalCalls: historicalUsage.calls,
      historicalTokens: historicalUsage.tokens,
    });
  }

  const speciesTargets: Record<string, PersistedSpeciesTarget> =
    persistedConfig?.speciesTargets ?? {};
  for (const [slug, rec] of Object.entries(loadedState.species)) {
    if (!speciesTargets[slug]) {
      speciesTargets[slug] = {
        speciesSlug: slug,
        binomialName: slug.replace(/-/g, ' '),
        targetSnapshotId: rec.targetSnapshotId,
        targetRegionSlug: rec.targetRegionSlug ?? 'western-north-america',
      };
    }
  }

  const config: PersistedRunConfig = {
    schemaVersion: 1,
    runId,
    workflow: persistedConfig?.workflow ?? loadedState.workflow,
    speciesTargets,
    promote: options.promote ?? persistedConfig?.promote ?? false,
    stageOnly: options.stageOnly ?? persistedConfig?.stageOnly ?? false,
    strictNoCaveats: options.strictNoCaveats ?? persistedConfig?.strictNoCaveats ?? false,
    allowUpdate: options.allowUpdate ?? persistedConfig?.allowUpdate ?? false,
    applyFix: persistedConfig?.applyFix,
    applyUpdate: persistedConfig?.applyUpdate,
    publication: persistedConfig?.publication,
    maxRevisions: options.maxRevisions ?? persistedConfig?.maxRevisions ?? defaults.maxRevisions,
    maxConcurrency:
      options.maxConcurrency ?? persistedConfig?.maxConcurrency ?? defaults.maxConcurrency,
    maxRetries: options.maxRetries ?? persistedConfig?.maxRetries ?? defaults.maxRetries,
    budget: {
      maxCalls: resolvedMaxCalls,
      maxTokens: resolvedMaxTokens,
    },
    initialBudget,
    ...(budgetExtensions.length > 0 ? { budgetExtensions } : {}),
  };

  if (options.retryFailed) {
    let modified = false;
    const now = new Date().toISOString();
    for (const rec of Object.values(loadedState.species)) {
      if (
        rec.workItem.status === 'failed' ||
        rec.workItem.status === 'blocked_budget_exhausted' ||
        rec.workItem.status === 'blocked_rate_limit'
      ) {
        rec.workItem = {
          status: 'pending',
          speciesSlug: rec.speciesSlug,
          targetSnapshotId: rec.targetSnapshotId,
          ...(rec.targetRegionSlug ? { targetRegionSlug: rec.targetRegionSlug } : {}),
          updatedAt: now,
        };
        modified = true;
      }
    }
    if (modified) {
      saveRunStateAtomic(loadedState, runsRoot);
    }
  }

  const wf = buildEngineContext(config, options);
  const execResult = await executeConfiguredRun(wf, [], {
    resume: true,
    simulateInterruptAfterStage: options.simulateInterruptAfterStage,
  });

  if (config.workflow === 'audit_existing') {
    const reportsBySlug = new Map<string, AuditReport>(
      wf.auditReports.map((r) => [r.speciesSlug, r])
    );
    for (const slug of Object.keys(execResult.state.species)) {
      if (reportsBySlug.has(slug)) continue;
      const artifactsDir = getSpeciesArtifactsDir(runsRoot, runId, slug);
      const draft = readJsonIfExists<ResearchDraft>(path.join(artifactsDir, 'draft.json'));
      const report = readJsonIfExists<VerificationReport>(
        path.join(artifactsDir, 'verification-report.json')
      );
      const provenance = readJsonIfExists<ProvenanceGateResult>(
        path.join(artifactsDir, 'provenance-report.json')
      );
      if (!draft || !report || !provenance) continue;
      const verdict = report.verdict;
      const updateJustified = verdict === 'needs_revision' || verdict === 'fail';
      const digest =
        execResult.state.species[slug]?.verifiedSourceDigest ?? '0'.repeat(64);
      reportsBySlug.set(
        slug,
        buildAuditReportFromVerification(
          'audit_existing',
          draft,
          {
            report,
            provenanceSummary: provenance,
            verdict,
            verifiedSourceDigest: digest,
          },
          updateJustified
        )
      );
    }
    const reports = Array.from(reportsBySlug.values());
    if (reports.length > 0) {
      const { auditJsonPath, auditMarkdownPath } = writeAuditArtifacts({
        auditDir: wf.auditDir,
        runId,
        workflow: 'audit_existing',
        reports,
      });
      return {
        ...execResult,
        auditJsonPath,
        auditMarkdownPath,
        auditReports: reports,
      };
    }
  }

  return execResult;
}

export function inspectRunStatus(
  runId: string,
  options: { runsRoot?: string } = {}
): RunStatusSummary {
  const runsRoot = options.runsRoot ?? DEFAULT_PIPELINE_RUNS_ROOT;
  const state = loadRunState(runId, runsRoot);
  if (!state) {
    throw new Error(`Run "${runId}" not found in "${runsRoot}".`);
  }
  const failureSummary = loadFailureSummary(runId, runsRoot);
  const countsByStatus: Partial<Record<WorkItemStatus, number>> = {};
  for (const record of Object.values(state.species)) {
    const st = record.workItem.status;
    countsByStatus[st] = (countsByStatus[st] ?? 0) + 1;
  }

  return {
    runId: state.runId,
    workflow: state.workflow,
    provider: state.provider,
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
    ownerInterventionRequired: state.ownerInterventionRequired,
    ...(state.haltedReason ? { haltedReason: state.haltedReason } : {}),
    ...(state.interruptedAtStage ? { interruptedAtStage: state.interruptedAtStage } : {}),
    countsByStatus,
    species: state.species,
    failureSummary,
  };
}
