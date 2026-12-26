import path from 'node:path';
import { z } from 'zod';
import {
  SpeciesBundleSchema,
  type EvidenceLevel,
  type LocalizedText,
  type MediaAssetRecord,
  type SpeciesBundle,
} from '../../../src/lib/schemas/science';
import type {
  ResolveModelConfigOptions,
  RoleModelOverrides,
} from '../config/defaults';
import type { HeadlessRunner, HeadlessRunnerResult } from '../runners/types';
import type { ResearchDraft } from '../schemas/draft';
import { canonicalSha256 } from '../schemas/evidence';
import {
  StrictSpanishLocalizationSchema,
  type StrictSpanishLocalization,
} from '../schemas/localization';
import type { VerificationReport } from '../schemas/verification';
import { executeStrictRunnerStage } from '../synthesis/synthesizer';
import type { BudgetCheckResult } from '../telemetry/budget';
import type { ModelConfig, RunTelemetryRecord } from '../types';

export class LocalizationInvarianceError extends Error {
  readonly violations: string[];

  constructor(violations: string[]) {
    super(`Localization structural invariance violated:\n- ${violations.join('\n- ')}`);
    this.name = 'LocalizationInvarianceError';
    this.violations = violations;
  }
}

export class LocalizationSemanticParityError extends Error {
  readonly violations: string[];

  constructor(violations: string[]) {
    super(`Localization semantic parity violated:\n- ${violations.join('\n- ')}`);
    this.name = 'LocalizationSemanticParityError';
    this.violations = violations;
  }
}

export type LocalizationDraftLike =
  | ResearchDraft
  | SpeciesBundle
  | {
      draft: ResearchDraft;
      mediaAssets?: readonly MediaAssetRecord[];
    };

export type LocalizationTargetPayload =
  | StrictSpanishLocalization
  | ResearchDraft
  | SpeciesBundle
  | {
      draft: ResearchDraft;
      mediaAssets?: readonly MediaAssetRecord[];
    };

interface NormalizedEnglishSource {
  speciesSlug: string;
  targetSnapshotId: string;
  targetRegionSlug?: string;
  summary: ResearchDraft['summary'];
  story: ResearchDraft['story'];
  specimens: ResearchDraft['specimens'];
  citations?: ResearchDraft['citations'];
  specimenCoordinateProvenance?: ResearchDraft['specimenCoordinateProvenance'];
  mediaAssets: readonly MediaAssetRecord[];
}

interface TextParityPair {
  path: string;
  en: string;
  es: string;
  evidenceLevel?: EvidenceLevel;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStrictSpanishLocalization(
  payload: LocalizationTargetPayload
): payload is StrictSpanishLocalization {
  if (!isRecord(payload) || !('summary' in payload) || !isRecord(payload.summary)) {
    return false;
  }
  return typeof payload.summary.hook === 'string';
}

function normalizeEnglishSource(input: LocalizationDraftLike): NormalizedEnglishSource {
  if ('draft' in input) {
    return {
      speciesSlug: input.draft.speciesSlug,
      targetSnapshotId: input.draft.targetSnapshotId,
      summary: input.draft.summary,
      story: input.draft.story,
      specimens: input.draft.specimens,
      citations: input.draft.citations,
      specimenCoordinateProvenance: input.draft.specimenCoordinateProvenance,
      mediaAssets: input.mediaAssets ?? [],
    };
  }
  if ('schemaVersion' in input) {
    return {
      speciesSlug: input.speciesSlug,
      targetSnapshotId: input.targetSnapshotId,
      targetRegionSlug: input.targetRegionSlug,
      summary: input.summary,
      story: input.story,
      specimens: input.specimens,
      mediaAssets: input.mediaAssets,
    };
  }
  return {
    speciesSlug: input.speciesSlug,
    targetSnapshotId: input.targetSnapshotId,
    summary: input.summary,
    story: input.story,
    specimens: input.specimens,
    citations: input.citations,
    specimenCoordinateProvenance: input.specimenCoordinateProvenance,
    mediaAssets: [],
  };
}

function canonicalJson(val: unknown): string {
  if (Array.isArray(val)) {
    return `[${val.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (val !== null && typeof val === 'object') {
    const entries = Object.entries(val as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(val);
}

function checkEqual(
  violations: string[],
  label: string,
  expected: unknown,
  actual: unknown
): void {
  const expectedJson = canonicalJson(expected);
  const actualJson = canonicalJson(actual);
  if (expectedJson !== actualJson) {
    violations.push(`${label} mismatch: expected=${expectedJson}, actual=${actualJson}`);
  }
}

function checkLocalizedPairInvariance(
  violations: string[],
  label: string,
  enField: LocalizedText | undefined,
  esField: LocalizedText | undefined
): void {
  if (!enField && !esField) {
    return;
  }
  if (!enField || !esField) {
    violations.push(`${label} presence mismatch during localization.`);
    return;
  }
  if (enField.en !== esField.en) {
    violations.push(`${label}.en altered during localization.`);
  }
  if (!esField.es || esField.es.trim().length === 0) {
    violations.push(`${label}.es is missing or empty.`);
  }
}

function assertStrictPayloadInvariance(
  en: NormalizedEnglishSource,
  es: StrictSpanishLocalization,
  violations: string[]
): void {
  if (es.speciesSlug !== en.speciesSlug) {
    violations.push(
      `speciesSlug mismatch: expected "${en.speciesSlug}", got "${es.speciesSlug}".`
    );
  }

  const requireNonEmpty = (label: string, val: string | null) => {
    if (val === null || val.trim().length === 0) {
      violations.push(`Missing Spanish translation for "${label}".`);
    }
  };
  const checkOptionalMatch = (
    label: string,
    enVal: LocalizedText | undefined,
    esVal: string | null
  ) => {
    if (enVal) {
      requireNonEmpty(label, esVal);
    } else if (esVal !== null) {
      violations.push(`Expected null for "${label}" because English field is absent.`);
    }
  };

  checkOptionalMatch('summary.commonLabel', en.summary.commonLabel, es.summary.commonLabel);
  requireNonEmpty('summary.cladeLabel', es.summary.cladeLabel);
  requireNonEmpty('summary.hook', es.summary.hook);
  requireNonEmpty('summary.distinguishingFeature', es.summary.distinguishingFeature);
  requireNonEmpty('summary.ecologicalSummary', es.summary.ecologicalSummary);
  checkOptionalMatch(
    'summary.scientificEvaluationNotes',
    en.summary.scientificEvaluation.notes,
    es.summary.scientificEvaluationNotes
  );

  requireNonEmpty('story.subtitle', es.story.subtitle);
  requireNonEmpty('story.overview', es.story.overview);

  if (es.story.chapters.length !== en.story.chapters.length) {
    violations.push(
      `story.chapters length mismatch: expected ${en.story.chapters.length}, got ${es.story.chapters.length}.`
    );
  } else {
    for (let i = 0; i < en.story.chapters.length; i += 1) {
      const enCh = en.story.chapters[i];
      const esCh = es.story.chapters[i];
      if (esCh.id !== enCh.id) {
        violations.push(
          `story.chapters[${i}].id order/identity mismatch: expected "${enCh.id}", got "${esCh.id}".`
        );
        continue;
      }
      requireNonEmpty(`story.chapters[${i}].title`, esCh.title);
      requireNonEmpty(`story.chapters[${i}].summary`, esCh.summary);
      if (esCh.claims.length !== enCh.claims.length) {
        violations.push(
          `story.chapters[${i}].claims length mismatch: expected ${enCh.claims.length}, got ${esCh.claims.length}.`
        );
      } else {
        esCh.claims.forEach((claimEs, j) => {
          requireNonEmpty(`story.chapters[${i}].claims[${j}]`, claimEs);
        });
      }

      const kindMismatch = (field: string, expectedNonNull: boolean, actual: unknown) => {
        if (expectedNonNull && actual === null) {
          violations.push(
            `story.chapters[${i}] (${enCh.kind}) is missing required "${field}".`
          );
        } else if (!expectedNonNull && actual !== null) {
          violations.push(
            `story.chapters[${i}] (${enCh.kind}) must keep "${field}" as null.`
          );
        }
      };

      kindMismatch('body', enCh.kind === 'narrative', esCh.body);
      kindMismatch('items', enCh.kind === 'comparison', esCh.items);
      kindMismatch(
        'preservedElements',
        enCh.kind === 'evidence_breakdown',
        esCh.preservedElements
      );
      kindMismatch(
        'inferredElements',
        enCh.kind === 'evidence_breakdown',
        esCh.inferredElements
      );
      kindMismatch(
        'uncertainQuestions',
        enCh.kind === 'evidence_breakdown',
        esCh.uncertainQuestions
      );
      kindMismatch(
        'timelineStages',
        enCh.kind === 'timeline_sequence',
        esCh.timelineStages
      );
      kindMismatch('ontogenyStages', enCh.kind === 'ontogeny', esCh.ontogenyStages);
      kindMismatch('measurements', enCh.kind === 'biomechanics', esCh.measurements);
      kindMismatch('coexistingTaxaNote', enCh.kind === 'ecology', esCh.coexistingTaxaNote);
      kindMismatch(
        'recoveredSummary',
        enCh.kind === 'fossil_evidence',
        esCh.recoveredSummary
      );
      kindMismatch(
        'reconstructedSummary',
        enCh.kind === 'fossil_evidence',
        esCh.reconstructedSummary
      );
      kindMismatch('traitName', enCh.kind === 'adaptive_trait', esCh.traitName);
      kindMismatch(
        'evolutionaryContext',
        enCh.kind === 'adaptive_trait',
        esCh.evolutionaryContext
      );

      if (enCh.kind === 'comparison' && esCh.items && esCh.items.length !== enCh.items.length) {
        violations.push(`story.chapters[${i}].items length mismatch.`);
      }
      if (
        enCh.kind === 'timeline_sequence' &&
        esCh.timelineStages &&
        esCh.timelineStages.length !== enCh.stages.length
      ) {
        violations.push(`story.chapters[${i}].timelineStages length mismatch.`);
      }
      if (
        enCh.kind === 'ontogeny' &&
        esCh.ontogenyStages &&
        esCh.ontogenyStages.length !== enCh.stages.length
      ) {
        violations.push(`story.chapters[${i}].ontogenyStages length mismatch.`);
      }
      if (
        enCh.kind === 'biomechanics' &&
        esCh.measurements &&
        esCh.measurements.length !== enCh.measurements.length
      ) {
        violations.push(`story.chapters[${i}].measurements length mismatch.`);
      }
    }
  }

  if (es.specimens.length !== en.specimens.length) {
    violations.push(
      `specimens length mismatch: expected ${en.specimens.length}, got ${es.specimens.length}.`
    );
  } else {
    for (let i = 0; i < en.specimens.length; i += 1) {
      const enSpec = en.specimens[i];
      const esSpec = es.specimens[i];
      if (esSpec.id !== enSpec.id) {
        violations.push(
          `specimens[${i}].id order/identity mismatch: expected "${enSpec.id}", got "${esSpec.id}".`
        );
        continue;
      }
      requireNonEmpty(`specimens[${i}].localityLabel`, esSpec.localityLabel);
      requireNonEmpty(`specimens[${i}].preservedMaterial`, esSpec.preservedMaterial);
      requireNonEmpty(`specimens[${i}].reconstructedNote`, esSpec.reconstructedNote);
      requireNonEmpty(`specimens[${i}].revealsNote`, esSpec.revealsNote);
      checkOptionalMatch(
        `specimens[${i}].scientificEvaluationNotes`,
        enSpec.scientificEvaluation.notes,
        esSpec.scientificEvaluationNotes
      );
    }
  }

  if (es.mediaAssets.length !== en.mediaAssets.length) {
    violations.push(
      `mediaAssets length mismatch: expected ${en.mediaAssets.length}, got ${es.mediaAssets.length}.`
    );
  } else {
    for (let i = 0; i < en.mediaAssets.length; i += 1) {
      const enAsset = en.mediaAssets[i];
      const esAsset = es.mediaAssets[i];
      if (esAsset.id !== enAsset.id) {
        violations.push(
          `mediaAssets[${i}].id order/identity mismatch: expected "${enAsset.id}", got "${esAsset.id}".`
        );
        continue;
      }
      requireNonEmpty(`mediaAssets[${i}].alt`, esAsset.alt);
      checkOptionalMatch(`mediaAssets[${i}].caption`, enAsset.caption, esAsset.caption);
      checkOptionalMatch(
        `mediaAssets[${i}].scientificEvaluationNotes`,
        enAsset.scientificEvaluation.notes,
        esAsset.scientificEvaluationNotes
      );
    }
  }
}

/**
 * Deterministic structural invariance check: verifies slug, IDs, coordinates,
 * citations, dates (`ageRangeMa`), chapter order/kinds, evidence levels, and
 * English source strings remain unchanged after localization.
 */
export function assertLocalizationStructuralInvariance(
  enDraft: LocalizationDraftLike,
  esPayload: LocalizationTargetPayload
): void {
  const en = normalizeEnglishSource(enDraft);
  const violations: string[] = [];

  if (isStrictSpanishLocalization(esPayload)) {
    const parsedStrict = StrictSpanishLocalizationSchema.parse(esPayload);
    assertStrictPayloadInvariance(en, parsedStrict, violations);
    if (violations.length > 0) {
      throw new LocalizationInvarianceError(violations);
    }
    return;
  }

  const es = normalizeEnglishSource(esPayload);

  checkEqual(violations, 'speciesSlug', en.speciesSlug, es.speciesSlug);
  checkEqual(violations, 'targetSnapshotId', en.targetSnapshotId, es.targetSnapshotId);
  if (en.targetRegionSlug && es.targetRegionSlug) {
    checkEqual(
      violations,
      'targetRegionSlug',
      en.targetRegionSlug,
      es.targetRegionSlug
    );
  }

  checkEqual(violations, 'summary.slug', en.summary.slug, es.summary.slug);
  checkEqual(
    violations,
    'summary.binomialName',
    en.summary.binomialName,
    es.summary.binomialName
  );
  checkEqual(
    violations,
    'summary.dietCategory',
    en.summary.dietCategory,
    es.summary.dietCategory
  );
  checkEqual(violations, 'summary.ageRangeMa', en.summary.ageRangeMa, es.summary.ageRangeMa);
  checkEqual(violations, 'summary.regionSlugs', en.summary.regionSlugs, es.summary.regionSlugs);
  checkEqual(violations, 'summary.heroMediaId', en.summary.heroMediaId, es.summary.heroMediaId);
  checkEqual(
    violations,
    'summary.silhouetteMediaId',
    en.summary.silhouetteMediaId,
    es.summary.silhouetteMediaId
  );
  checkEqual(
    violations,
    'summary.scientificEvaluation.status',
    en.summary.scientificEvaluation.status,
    es.summary.scientificEvaluation.status
  );
  checkEqual(
    violations,
    'summary.scientificEvaluation.verificationState',
    en.summary.scientificEvaluation.verificationState,
    es.summary.scientificEvaluation.verificationState
  );
  checkEqual(
    violations,
    'summary.scientificEvaluation.evidenceBasis',
    en.summary.scientificEvaluation.evidenceBasis,
    es.summary.scientificEvaluation.evidenceBasis
  );
  checkEqual(
    violations,
    'summary.scientificEvaluation.citations',
    en.summary.scientificEvaluation.citations,
    es.summary.scientificEvaluation.citations
  );

  checkLocalizedPairInvariance(
    violations,
    'summary.commonLabel',
    en.summary.commonLabel,
    es.summary.commonLabel
  );
  checkLocalizedPairInvariance(
    violations,
    'summary.cladeLabel',
    en.summary.cladeLabel,
    es.summary.cladeLabel
  );
  checkLocalizedPairInvariance(violations, 'summary.hook', en.summary.hook, es.summary.hook);
  checkLocalizedPairInvariance(
    violations,
    'summary.distinguishingFeature',
    en.summary.distinguishingFeature,
    es.summary.distinguishingFeature
  );
  checkLocalizedPairInvariance(
    violations,
    'summary.ecologicalSummary',
    en.summary.ecologicalSummary,
    es.summary.ecologicalSummary
  );
  checkLocalizedPairInvariance(
    violations,
    'summary.scientificEvaluation.notes',
    en.summary.scientificEvaluation.notes,
    es.summary.scientificEvaluation.notes
  );

  if (en.citations && es.citations) {
    checkEqual(violations, 'citations', en.citations, es.citations);
  }
  if (en.specimenCoordinateProvenance && es.specimenCoordinateProvenance) {
    checkEqual(
      violations,
      'specimenCoordinateProvenance',
      en.specimenCoordinateProvenance,
      es.specimenCoordinateProvenance
    );
  }

  checkEqual(violations, 'story.speciesSlug', en.story.speciesSlug, es.story.speciesSlug);
  checkLocalizedPairInvariance(
    violations,
    'story.subtitle',
    en.story.subtitle,
    es.story.subtitle
  );
  checkLocalizedPairInvariance(
    violations,
    'story.overview',
    en.story.overview,
    es.story.overview
  );
  checkEqual(
    violations,
    'story.chapters.length',
    en.story.chapters.length,
    es.story.chapters.length
  );

  const chapterCount = Math.min(en.story.chapters.length, es.story.chapters.length);
  for (let i = 0; i < chapterCount; i += 1) {
    const enCh = en.story.chapters[i];
    const esCh = es.story.chapters[i];
    checkEqual(violations, `story.chapters[${i}].id`, enCh.id, esCh.id);
    checkEqual(violations, `story.chapters[${i}].kind`, enCh.kind, esCh.kind);
    checkEqual(violations, `story.chapters[${i}].mediaId`, enCh.mediaId, esCh.mediaId);
    checkLocalizedPairInvariance(
      violations,
      `story.chapters[${i}].title`,
      enCh.title,
      esCh.title
    );
    checkLocalizedPairInvariance(
      violations,
      `story.chapters[${i}].summary`,
      enCh.summary,
      esCh.summary
    );
    checkEqual(
      violations,
      `story.chapters[${i}].claims.length`,
      enCh.claims.length,
      esCh.claims.length
    );

    const claimCount = Math.min(enCh.claims.length, esCh.claims.length);
    for (let j = 0; j < claimCount; j += 1) {
      const enClaim = enCh.claims[j];
      const esClaim = esCh.claims[j];
      checkLocalizedPairInvariance(
        violations,
        `story.chapters[${i}].claims[${j}].text`,
        enClaim.text,
        esClaim.text
      );
      checkEqual(
        violations,
        `story.chapters[${i}].claims[${j}].evidenceLevel`,
        enClaim.evidenceLevel,
        esClaim.evidenceLevel
      );
      checkEqual(
        violations,
        `story.chapters[${i}].claims[${j}].verificationState`,
        enClaim.verificationState,
        esClaim.verificationState
      );
      checkEqual(
        violations,
        `story.chapters[${i}].claims[${j}].citations`,
        enClaim.citations,
        esClaim.citations
      );
    }

    if (enCh.kind === 'comparison' && esCh.kind === 'comparison') {
      checkEqual(
        violations,
        `story.chapters[${i}].items.evidenceLevel`,
        enCh.items.map((item) => item.evidenceLevel),
        esCh.items.map((item) => item.evidenceLevel)
      );
    } else if (enCh.kind === 'timeline_sequence' && esCh.kind === 'timeline_sequence') {
      checkEqual(
        violations,
        `story.chapters[${i}].stages.evidenceLevel`,
        enCh.stages.map((stage) => stage.evidenceLevel),
        esCh.stages.map((stage) => stage.evidenceLevel)
      );
    } else if (enCh.kind === 'ontogeny' && esCh.kind === 'ontogeny') {
      checkEqual(
        violations,
        `story.chapters[${i}].stages.evidenceLevel`,
        enCh.stages.map((stage) => stage.evidenceLevel),
        esCh.stages.map((stage) => stage.evidenceLevel)
      );
    } else if (enCh.kind === 'biomechanics' && esCh.kind === 'biomechanics') {
      checkEqual(
        violations,
        `story.chapters[${i}].measurements.evidenceLevel`,
        enCh.measurements.map((m) => m.evidenceLevel),
        esCh.measurements.map((m) => m.evidenceLevel)
      );
    } else if (enCh.kind === 'ecology' && esCh.kind === 'ecology') {
      checkEqual(
        violations,
        `story.chapters[${i}].linkedSpeciesSlugs`,
        enCh.linkedSpeciesSlugs,
        esCh.linkedSpeciesSlugs
      );
    } else if (enCh.kind === 'fossil_evidence' && esCh.kind === 'fossil_evidence') {
      checkEqual(
        violations,
        `story.chapters[${i}].specimenIds`,
        enCh.specimenIds,
        esCh.specimenIds
      );
    }
  }

  checkEqual(violations, 'specimens.length', en.specimens.length, es.specimens.length);
  const specCount = Math.min(en.specimens.length, es.specimens.length);
  for (let i = 0; i < specCount; i += 1) {
    const enSpec = en.specimens[i];
    const esSpec = es.specimens[i];
    checkEqual(violations, `specimens[${i}].id`, enSpec.id, esSpec.id);
    checkEqual(
      violations,
      `specimens[${i}].catalogNumber`,
      enSpec.catalogNumber,
      esSpec.catalogNumber
    );
    checkEqual(violations, `specimens[${i}].nickname`, enSpec.nickname, esSpec.nickname);
    checkEqual(
      violations,
      `specimens[${i}].speciesSlug`,
      enSpec.speciesSlug,
      esSpec.speciesSlug
    );
    checkEqual(
      violations,
      `specimens[${i}].repository`,
      enSpec.repository,
      esSpec.repository
    );
    checkEqual(
      violations,
      `specimens[${i}].formation`,
      enSpec.formation,
      esSpec.formation
    );
    checkEqual(
      violations,
      `specimens[${i}].ageRangeMa`,
      enSpec.ageRangeMa,
      esSpec.ageRangeMa
    );
    checkEqual(
      violations,
      `specimens[${i}].localityPrecision`,
      enSpec.localityPrecision,
      esSpec.localityPrecision
    );
    checkEqual(
      violations,
      `specimens[${i}].coordinatesLonLat`,
      enSpec.coordinatesLonLat,
      esSpec.coordinatesLonLat
    );
    checkEqual(violations, `specimens[${i}].mediaId`, enSpec.mediaId, esSpec.mediaId);
    checkEqual(
      violations,
      `specimens[${i}].scientificEvaluation.status`,
      enSpec.scientificEvaluation.status,
      esSpec.scientificEvaluation.status
    );
    checkEqual(
      violations,
      `specimens[${i}].scientificEvaluation.verificationState`,
      enSpec.scientificEvaluation.verificationState,
      esSpec.scientificEvaluation.verificationState
    );
    checkEqual(
      violations,
      `specimens[${i}].scientificEvaluation.evidenceBasis`,
      enSpec.scientificEvaluation.evidenceBasis,
      esSpec.scientificEvaluation.evidenceBasis
    );
    checkEqual(
      violations,
      `specimens[${i}].scientificEvaluation.citations`,
      enSpec.scientificEvaluation.citations,
      esSpec.scientificEvaluation.citations
    );
    checkLocalizedPairInvariance(
      violations,
      `specimens[${i}].localityLabel`,
      enSpec.localityLabel,
      esSpec.localityLabel
    );
    checkLocalizedPairInvariance(
      violations,
      `specimens[${i}].preservedMaterial`,
      enSpec.preservedMaterial,
      esSpec.preservedMaterial
    );
    checkLocalizedPairInvariance(
      violations,
      `specimens[${i}].reconstructedNote`,
      enSpec.reconstructedNote,
      esSpec.reconstructedNote
    );
    checkLocalizedPairInvariance(
      violations,
      `specimens[${i}].revealsNote`,
      enSpec.revealsNote,
      esSpec.revealsNote
    );
    checkLocalizedPairInvariance(
      violations,
      `specimens[${i}].scientificEvaluation.notes`,
      enSpec.scientificEvaluation.notes,
      esSpec.scientificEvaluation.notes
    );
  }

  if (en.mediaAssets.length > 0 || es.mediaAssets.length > 0) {
    checkEqual(
      violations,
      'mediaAssets.length',
      en.mediaAssets.length,
      es.mediaAssets.length
    );
    const assetCount = Math.min(en.mediaAssets.length, es.mediaAssets.length);
    for (let i = 0; i < assetCount; i += 1) {
      const enAsset = en.mediaAssets[i];
      const esAsset = es.mediaAssets[i];
      checkEqual(violations, `mediaAssets[${i}].id`, enAsset.id, esAsset.id);
      checkEqual(violations, `mediaAssets[${i}].kind`, enAsset.kind, esAsset.kind);
      checkEqual(violations, `mediaAssets[${i}].src`, enAsset.src, esAsset.src);
      checkEqual(
        violations,
        `mediaAssets[${i}].aspectHint`,
        enAsset.aspectHint,
        esAsset.aspectHint
      );
      checkEqual(
        violations,
        `mediaAssets[${i}].isConceptIllustration`,
        enAsset.isConceptIllustration,
        esAsset.isConceptIllustration
      );
      checkEqual(
        violations,
        `mediaAssets[${i}].legalRights`,
        enAsset.legalRights,
        esAsset.legalRights
      );
      checkEqual(
        violations,
        `mediaAssets[${i}].scientificEvaluation.status`,
        enAsset.scientificEvaluation.status,
        esAsset.scientificEvaluation.status
      );
      checkEqual(
        violations,
        `mediaAssets[${i}].scientificEvaluation.verificationState`,
        enAsset.scientificEvaluation.verificationState,
        esAsset.scientificEvaluation.verificationState
      );
      checkEqual(
        violations,
        `mediaAssets[${i}].scientificEvaluation.citations`,
        enAsset.scientificEvaluation.citations,
        esAsset.scientificEvaluation.citations
      );
      checkLocalizedPairInvariance(
        violations,
        `mediaAssets[${i}].alt`,
        enAsset.alt,
        esAsset.alt
      );
      checkLocalizedPairInvariance(
        violations,
        `mediaAssets[${i}].caption`,
        enAsset.caption,
        esAsset.caption
      );
      checkLocalizedPairInvariance(
        violations,
        `mediaAssets[${i}].scientificEvaluation.notes`,
        enAsset.scientificEvaluation.notes,
        esAsset.scientificEvaluation.notes
      );
    }
  }

  if (violations.length > 0) {
    throw new LocalizationInvarianceError(violations);
  }
}

function collectParityPairsFromStrict(
  en: NormalizedEnglishSource,
  es: StrictSpanishLocalization
): TextParityPair[] {
  const pairs: TextParityPair[] = [];
  const push = (
    fieldPath: string,
    enText: LocalizedText | undefined,
    esText: string | null,
    evidenceLevel?: EvidenceLevel
  ) => {
    if (enText && esText !== null) {
      pairs.push({ path: fieldPath, en: enText.en, es: esText, evidenceLevel });
    }
  };

  push('summary.commonLabel', en.summary.commonLabel, es.summary.commonLabel);
  push('summary.cladeLabel', en.summary.cladeLabel, es.summary.cladeLabel);
  push('summary.hook', en.summary.hook, es.summary.hook);
  push(
    'summary.distinguishingFeature',
    en.summary.distinguishingFeature,
    es.summary.distinguishingFeature
  );
  push(
    'summary.ecologicalSummary',
    en.summary.ecologicalSummary,
    es.summary.ecologicalSummary
  );
  push(
    'summary.scientificEvaluation.notes',
    en.summary.scientificEvaluation.notes,
    es.summary.scientificEvaluationNotes,
    en.summary.scientificEvaluation.status
  );
  push('story.subtitle', en.story.subtitle, es.story.subtitle);
  push('story.overview', en.story.overview, es.story.overview);

  const esChapterById = new Map(es.story.chapters.map((ch) => [ch.id, ch]));
  for (let i = 0; i < en.story.chapters.length; i += 1) {
    const enCh = en.story.chapters[i];
    const esCh = esChapterById.get(enCh.id);
    if (!esCh) continue;

    push(`story.chapters[${i}].title`, enCh.title, esCh.title);
    push(`story.chapters[${i}].summary`, enCh.summary, esCh.summary);
    enCh.claims.forEach((claim, j) => {
      push(
        `story.chapters[${i}].claims[${j}]`,
        claim.text,
        esCh.claims[j] ?? null,
        claim.evidenceLevel
      );
    });

    switch (enCh.kind) {
      case 'narrative':
        push(`story.chapters[${i}].body`, enCh.body, esCh.body);
        break;
      case 'comparison':
        enCh.items.forEach((item, k) => {
          const esItem = esCh.items?.[k];
          if (!esItem) return;
          push(
            `story.chapters[${i}].items[${k}].label`,
            item.label,
            esItem.label,
            item.evidenceLevel
          );
          push(
            `story.chapters[${i}].items[${k}].metric`,
            item.metric,
            esItem.metric,
            item.evidenceLevel
          );
          push(
            `story.chapters[${i}].items[${k}].detail`,
            item.detail,
            esItem.detail,
            item.evidenceLevel
          );
        });
        break;
      case 'evidence_breakdown':
        push(
          `story.chapters[${i}].preservedElements`,
          enCh.preservedElements,
          esCh.preservedElements,
          'observed'
        );
        push(
          `story.chapters[${i}].inferredElements`,
          enCh.inferredElements,
          esCh.inferredElements,
          'inferred'
        );
        push(
          `story.chapters[${i}].uncertainQuestions`,
          enCh.uncertainQuestions,
          esCh.uncertainQuestions,
          'uncertain'
        );
        break;
      case 'timeline_sequence':
        enCh.stages.forEach((stage, k) => {
          const esStage = esCh.timelineStages?.[k];
          if (!esStage) return;
          push(
            `story.chapters[${i}].stages[${k}].label`,
            stage.label,
            esStage.label,
            stage.evidenceLevel
          );
          push(
            `story.chapters[${i}].stages[${k}].detail`,
            stage.detail,
            esStage.detail,
            stage.evidenceLevel
          );
        });
        break;
      case 'ontogeny':
        enCh.stages.forEach((stage, k) => {
          const esStage = esCh.ontogenyStages?.[k];
          if (!esStage) return;
          push(
            `story.chapters[${i}].stages[${k}].stageName`,
            stage.stageName,
            esStage.stageName,
            stage.evidenceLevel
          );
          push(
            `story.chapters[${i}].stages[${k}].estimatedSize`,
            stage.estimatedSize,
            esStage.estimatedSize,
            stage.evidenceLevel
          );
          push(
            `story.chapters[${i}].stages[${k}].notes`,
            stage.notes,
            esStage.notes,
            stage.evidenceLevel
          );
        });
        break;
      case 'biomechanics':
        enCh.measurements.forEach((m, k) => {
          const esM = esCh.measurements?.[k];
          if (!esM) return;
          push(
            `story.chapters[${i}].measurements[${k}].label`,
            m.label,
            esM.label,
            m.evidenceLevel
          );
          push(
            `story.chapters[${i}].measurements[${k}].value`,
            m.value,
            esM.value,
            m.evidenceLevel
          );
          push(
            `story.chapters[${i}].measurements[${k}].method`,
            m.method,
            esM.method,
            m.evidenceLevel
          );
        });
        break;
      case 'ecology':
        push(
          `story.chapters[${i}].coexistingTaxaNote`,
          enCh.coexistingTaxaNote,
          esCh.coexistingTaxaNote
        );
        break;
      case 'fossil_evidence':
        push(
          `story.chapters[${i}].recoveredSummary`,
          enCh.recoveredSummary,
          esCh.recoveredSummary,
          'observed'
        );
        push(
          `story.chapters[${i}].reconstructedSummary`,
          enCh.reconstructedSummary,
          esCh.reconstructedSummary,
          'inferred'
        );
        break;
      case 'adaptive_trait':
        push(`story.chapters[${i}].traitName`, enCh.traitName, esCh.traitName);
        push(
          `story.chapters[${i}].evolutionaryContext`,
          enCh.evolutionaryContext,
          esCh.evolutionaryContext
        );
        break;
    }
  }

  const esSpecById = new Map(es.specimens.map((s) => [s.id, s]));
  en.specimens.forEach((spec, i) => {
    const esSpec = esSpecById.get(spec.id);
    if (!esSpec) return;
    push(`specimens[${i}].localityLabel`, spec.localityLabel, esSpec.localityLabel);
    push(
      `specimens[${i}].preservedMaterial`,
      spec.preservedMaterial,
      esSpec.preservedMaterial,
      'observed'
    );
    push(
      `specimens[${i}].reconstructedNote`,
      spec.reconstructedNote,
      esSpec.reconstructedNote,
      'inferred'
    );
    push(`specimens[${i}].revealsNote`, spec.revealsNote, esSpec.revealsNote);
    push(
      `specimens[${i}].scientificEvaluation.notes`,
      spec.scientificEvaluation.notes,
      esSpec.scientificEvaluationNotes,
      spec.scientificEvaluation.status
    );
  });

  const esMediaById = new Map(es.mediaAssets.map((a) => [a.id, a]));
  en.mediaAssets.forEach((asset, i) => {
    const esAsset = esMediaById.get(asset.id);
    if (!esAsset) return;
    push(`mediaAssets[${i}].alt`, asset.alt, esAsset.alt);
    push(`mediaAssets[${i}].caption`, asset.caption, esAsset.caption);
    push(
      `mediaAssets[${i}].scientificEvaluation.notes`,
      asset.scientificEvaluation.notes,
      esAsset.scientificEvaluationNotes,
      asset.scientificEvaluation.status
    );
  });

  return pairs;
}

function collectParityPairsFromLocalized(
  en: NormalizedEnglishSource,
  es: NormalizedEnglishSource
): TextParityPair[] {
  const pairs: TextParityPair[] = [];
  const push = (
    fieldPath: string,
    enText: LocalizedText | undefined,
    esText: LocalizedText | undefined,
    evidenceLevel?: EvidenceLevel
  ) => {
    if (enText && esText?.es) {
      pairs.push({ path: fieldPath, en: enText.en, es: esText.es, evidenceLevel });
    }
  };

  push('summary.commonLabel', en.summary.commonLabel, es.summary.commonLabel);
  push('summary.cladeLabel', en.summary.cladeLabel, es.summary.cladeLabel);
  push('summary.hook', en.summary.hook, es.summary.hook);
  push(
    'summary.distinguishingFeature',
    en.summary.distinguishingFeature,
    es.summary.distinguishingFeature
  );
  push(
    'summary.ecologicalSummary',
    en.summary.ecologicalSummary,
    es.summary.ecologicalSummary
  );
  push(
    'summary.scientificEvaluation.notes',
    en.summary.scientificEvaluation.notes,
    es.summary.scientificEvaluation.notes,
    en.summary.scientificEvaluation.status
  );
  push('story.subtitle', en.story.subtitle, es.story.subtitle);
  push('story.overview', en.story.overview, es.story.overview);

  const chapterCount = Math.min(en.story.chapters.length, es.story.chapters.length);
  for (let i = 0; i < chapterCount; i += 1) {
    const enCh = en.story.chapters[i];
    const esCh = es.story.chapters[i];
    push(`story.chapters[${i}].title`, enCh.title, esCh.title);
    push(`story.chapters[${i}].summary`, enCh.summary, esCh.summary);
    const claimCount = Math.min(enCh.claims.length, esCh.claims.length);
    for (let j = 0; j < claimCount; j += 1) {
      push(
        `story.chapters[${i}].claims[${j}]`,
        enCh.claims[j].text,
        esCh.claims[j].text,
        enCh.claims[j].evidenceLevel
      );
    }

    if (enCh.kind === 'narrative' && esCh.kind === 'narrative') {
      push(`story.chapters[${i}].body`, enCh.body, esCh.body);
    } else if (enCh.kind === 'comparison' && esCh.kind === 'comparison') {
      for (let k = 0; k < Math.min(enCh.items.length, esCh.items.length); k += 1) {
        push(
          `story.chapters[${i}].items[${k}].label`,
          enCh.items[k].label,
          esCh.items[k].label,
          enCh.items[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].items[${k}].metric`,
          enCh.items[k].metric,
          esCh.items[k].metric,
          enCh.items[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].items[${k}].detail`,
          enCh.items[k].detail,
          esCh.items[k].detail,
          enCh.items[k].evidenceLevel
        );
      }
    } else if (
      enCh.kind === 'evidence_breakdown' &&
      esCh.kind === 'evidence_breakdown'
    ) {
      push(
        `story.chapters[${i}].preservedElements`,
        enCh.preservedElements,
        esCh.preservedElements,
        'observed'
      );
      push(
        `story.chapters[${i}].inferredElements`,
        enCh.inferredElements,
        esCh.inferredElements,
        'inferred'
      );
      push(
        `story.chapters[${i}].uncertainQuestions`,
        enCh.uncertainQuestions,
        esCh.uncertainQuestions,
        'uncertain'
      );
    } else if (
      enCh.kind === 'timeline_sequence' &&
      esCh.kind === 'timeline_sequence'
    ) {
      for (let k = 0; k < Math.min(enCh.stages.length, esCh.stages.length); k += 1) {
        push(
          `story.chapters[${i}].stages[${k}].label`,
          enCh.stages[k].label,
          esCh.stages[k].label,
          enCh.stages[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].stages[${k}].detail`,
          enCh.stages[k].detail,
          esCh.stages[k].detail,
          enCh.stages[k].evidenceLevel
        );
      }
    } else if (enCh.kind === 'ontogeny' && esCh.kind === 'ontogeny') {
      for (let k = 0; k < Math.min(enCh.stages.length, esCh.stages.length); k += 1) {
        push(
          `story.chapters[${i}].stages[${k}].stageName`,
          enCh.stages[k].stageName,
          esCh.stages[k].stageName,
          enCh.stages[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].stages[${k}].estimatedSize`,
          enCh.stages[k].estimatedSize,
          esCh.stages[k].estimatedSize,
          enCh.stages[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].stages[${k}].notes`,
          enCh.stages[k].notes,
          esCh.stages[k].notes,
          enCh.stages[k].evidenceLevel
        );
      }
    } else if (enCh.kind === 'biomechanics' && esCh.kind === 'biomechanics') {
      for (
        let k = 0;
        k < Math.min(enCh.measurements.length, esCh.measurements.length);
        k += 1
      ) {
        push(
          `story.chapters[${i}].measurements[${k}].label`,
          enCh.measurements[k].label,
          esCh.measurements[k].label,
          enCh.measurements[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].measurements[${k}].value`,
          enCh.measurements[k].value,
          esCh.measurements[k].value,
          enCh.measurements[k].evidenceLevel
        );
        push(
          `story.chapters[${i}].measurements[${k}].method`,
          enCh.measurements[k].method,
          esCh.measurements[k].method,
          enCh.measurements[k].evidenceLevel
        );
      }
    } else if (enCh.kind === 'ecology' && esCh.kind === 'ecology') {
      push(
        `story.chapters[${i}].coexistingTaxaNote`,
        enCh.coexistingTaxaNote,
        esCh.coexistingTaxaNote
      );
    } else if (enCh.kind === 'fossil_evidence' && esCh.kind === 'fossil_evidence') {
      push(
        `story.chapters[${i}].recoveredSummary`,
        enCh.recoveredSummary,
        esCh.recoveredSummary,
        'observed'
      );
      push(
        `story.chapters[${i}].reconstructedSummary`,
        enCh.reconstructedSummary,
        esCh.reconstructedSummary,
        'inferred'
      );
    } else if (enCh.kind === 'adaptive_trait' && esCh.kind === 'adaptive_trait') {
      push(`story.chapters[${i}].traitName`, enCh.traitName, esCh.traitName);
      push(
        `story.chapters[${i}].evolutionaryContext`,
        enCh.evolutionaryContext,
        esCh.evolutionaryContext
      );
    }
  }

  for (let i = 0; i < Math.min(en.specimens.length, es.specimens.length); i += 1) {
    const enSpec = en.specimens[i];
    const esSpec = es.specimens[i];
    push(`specimens[${i}].localityLabel`, enSpec.localityLabel, esSpec.localityLabel);
    push(
      `specimens[${i}].preservedMaterial`,
      enSpec.preservedMaterial,
      esSpec.preservedMaterial,
      'observed'
    );
    push(
      `specimens[${i}].reconstructedNote`,
      enSpec.reconstructedNote,
      esSpec.reconstructedNote,
      'inferred'
    );
    push(`specimens[${i}].revealsNote`, enSpec.revealsNote, esSpec.revealsNote);
    push(
      `specimens[${i}].scientificEvaluation.notes`,
      enSpec.scientificEvaluation.notes,
      esSpec.scientificEvaluation.notes,
      enSpec.scientificEvaluation.status
    );
  }

  for (let i = 0; i < Math.min(en.mediaAssets.length, es.mediaAssets.length); i += 1) {
    const enAsset = en.mediaAssets[i];
    const esAsset = es.mediaAssets[i];
    push(`mediaAssets[${i}].alt`, enAsset.alt, esAsset.alt);
    push(`mediaAssets[${i}].caption`, enAsset.caption, esAsset.caption);
    push(
      `mediaAssets[${i}].scientificEvaluation.notes`,
      enAsset.scientificEvaluation.notes,
      esAsset.scientificEvaluation.notes,
      enAsset.scientificEvaluation.status
    );
  }

  return pairs;
}

function normalizeNumericVariants(rawToken: string, isSpanish: boolean): string[] {
  const trimmed = rawToken.trim();
  const dotCount = (trimmed.match(/\./g) ?? []).length;
  const commaCount = (trimmed.match(/,/g) ?? []).length;
  if (dotCount > 1 || commaCount > 1) {
    return [trimmed.replace(/\s+/g, '')];
  }
  if (/^\d{1,3}(?:,\d{3})+$/.test(trimmed)) {
    return [trimmed.replace(/,/g, '')];
  }
  if (isSpanish && /^\d{1,3}(?:\.\d{3})+$/.test(trimmed)) {
    return [trimmed.replace(/\./g, ''), trimmed];
  }
  if (/^\d{1,3}(?:\s\d{3})+$/.test(trimmed)) {
    return [trimmed.replace(/\s+/g, '')];
  }
  const normalizedDecimal = trimmed.replace(',', '.');
  const num = Number(normalizedDecimal);
  if (Number.isFinite(num)) {
    return [String(num)];
  }
  return [normalizedDecimal];
}

function extractNumericKeys(text: string, isSpanish: boolean): Set<string> {
  const keys = new Set<string>();
  const matches =
    text.match(/(?<![A-Za-z])\d+(?:[.,]\d+)*(?:\s+\d{3})*(?![dD]\b)/g) ?? [];
  for (const token of matches) {
    for (const variant of normalizeNumericVariants(token, isSpanish)) {
      keys.add(variant);
    }
  }
  return keys;
}

const CATALOG_NUMBER_REGEX =
  /\b[A-Z]{2,8}(?:\s+[A-Z]{1,4}\.?){0,2}\s+\d+(?:[.\-/]\d+)*[A-Za-z]?\b/g;

const NON_EPITHET_ENGLISH_WORDS: ReadonlySet<string> = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'of', 'in', 'on', 'at', 'by', 'for', 'with',
  'from', 'into', 'onto', 'over', 'under', 'across', 'between', 'among', 'about', 'around',
  'through', 'during', 'before', 'after', 'without', 'within', 'near', 'along', 'beside', 'below', 'above', 'that', 'this', 'these',
  'those', 'which', 'who', 'whose', 'where', 'when', 'while', 'than', 'then', 'also',
  'its', 'their', 'his', 'her', 'our', 'your',
  'only', 'just', 'still', 'often', 'sometimes', 'usually', 'most', 'more', 'some', 'many',
  'both', 'all', 'any', 'each', 'few', 'other', 'such', 'like', 'not', 'no', 'very',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had', 'do', 'does',
  'did', 'can', 'could', 'may', 'might', 'will', 'would', 'should', 'must',
  'fossil', 'fossils', 'specimen', 'specimens', 'anatomy', 'anatomical', 'skeleton',
  'skeletons', 'skeletal', 'skull', 'skulls', 'bone', 'bones', 'tooth', 'teeth', 'dental',
  'dentition', 'jaw', 'jaws', 'mandible', 'armor', 'armour', 'osteoderm', 'osteoderms',
  'plate', 'plates', 'spike', 'spikes', 'horn', 'horns', 'frill', 'crest', 'tail', 'club',
  'limb', 'limbs', 'arm', 'arms', 'leg', 'legs', 'hand', 'foot', 'claw', 'claws', 'rib',
  'ribs', 'vertebra', 'vertebrae', 'pelvis', 'hip', 'hips', 'shoulder', 'shoulders', 'neck',
  'back', 'body', 'skin', 'scale', 'scales', 'feather', 'feathers', 'soft', 'tissue',
  'brain', 'braincase', 'ear', 'eye', 'snout', 'beak', 'bite', 'feeding', 'diet', 'growth',
  'size', 'mass', 'weight', 'length', 'height', 'width', 'shape', 'form', 'posture',
  'locomotion', 'speed', 'behavior', 'behaviour', 'ecology', 'ecological', 'habitat',
  'environment', 'ecosystem', 'range', 'distribution', 'record', 'records', 'occurrence',
  'occurrences', 'collection', 'collections', 'locality', 'localities', 'formation',
  'formations', 'deposit', 'deposits', 'site', 'sites', 'bed', 'beds', 'fauna', 'flora',
  'assemblage', 'assemblages', 'horizon', 'age', 'material', 'remains', 'element',
  'elements', 'fragment', 'fragments', 'individual', 'individuals', 'adult', 'adults',
  'juvenile', 'juveniles', 'subadult', 'hatchling', 'species', 'genus', 'genera', 'taxon',
  'taxa', 'clade', 'group', 'family', 'lineage', 'population', 'populations', 'history',
  'discovery', 'description', 'redescription', 'study', 'studies', 'research', 'analysis',
  'comparison', 'comparisons', 'taxonomy', 'systematics', 'phylogeny', 'evolution',
  'morphology', 'variation', 'histology', 'ontogeny', 'biomechanics', 'paleobiology',
  'reconstruction', 'restoration', 'illustration', 'drawing', 'model', 'models',
  'silhouette', 'image', 'photo', 'cast', 'mount', 'mounts', 'replica', 'holotype', 'paratype',
  'lectotype', 'neotype', 'evidence', 'data', 'track', 'tracks', 'trackway', 'footprint',
  'footprints', 'egg', 'eggs', 'nest', 'nests', 'coprolite', 'features', 'feature',
  'traits', 'trait', 'characters', 'character', 'proportions', 'measurements',
  'lived', 'walked', 'moved', 'fed', 'ate', 'reached', 'measured', 'weighed', 'showed',
  'shows', 'appears', 'seems', 'offers', 'offer', 'lacks', 'lacked', 'bears', 'bore', 'used', 'found',
  'pull', 'pulls', 'push', 'pushes', 'tear', 'tears', 'bites', 'strike', 'strikes', 'feeds', 'hunts', 'belong', 'belongs',
  'known', 'named', 'described', 'reported', 'identified', 'assigned', 'referred',
  'placed', 'dated', 'preserved', 'recovered', 'discovered', 'collected', 'examined',
  'studied', 'compared', 'interpreted', 'classified', 'represented', 'shown', 'depicted',
  'large', 'small', 'broad', 'narrow', 'long', 'short', 'low', 'high', 'heavy', 'light',
  'thick', 'thin', 'flat', 'wide', 'deep', 'distinct', 'similar', 'different', 'complete',
  'incomplete', 'fragmentary', 'partial', 'older', 'younger', 'earlier', 'later',
  'humerus', 'humeri', 'femur', 'femora', 'tibia', 'fibula', 'radius', 'ulna', 'scapula',
]);

const BINOMIAL_SUFFIX_REGEX =
  /\b(?:[A-Z][a-z]+(?:saurus|raptor|ceratops|venator|mimus|odon|gnathus|pelta|titan|nyx|pus|rex|dromaeus|lestes|therium|ornis|avis|ichthys)\s+[a-z]{3,}|[A-Z]\.\s+[a-z]{3,})\b/g;

const EN_HEDGE_REGEX =
  /\b(uncertain|uncertainty|unclear|unknown|unresolved|may|might|could|possibly|possible|perhaps|probably|probable|estimated|estimate|estimates|estimating|approximate|approximately|roughly|circa|hypothesized|hypothesize|hypothesis|hypotheses|suggested|suggests|suggest|inferred|infer|infers|debated|contested|controversial|tentative|tentatively|speculative|likely|unlikely|appears?\s+to|seems?\s+to|proposed|plausible)\b|~(?=\d)/i;

const ES_HEDGE_REGEX =
  /\b(inciert[oa]s?|incertidumbre|poco\s+clar[oa]|desconocid[oa]s?|se\s+desconoce(?:n)?|sin\s+resolver|no\s+resuelt[oa]s?|por\s+resolver|sin\s+aclarar|sin\s+determinar|indeterminad[oa]s?|no\s+concluyentes?|(?:sigue|siguen|permanece|permanecen)\s+abiert[oa]s?|puede|pueden|podr[ií]a|podr[ií]an|posible|posiblemente|tal\s+vez|quiz[aá]s?|probable|probablemente|estima|estiman|estimad[oa]s?|estimaci[oó]n|aproximad[oa]s?|aproximadamente|alrededor\s+de|unos|hip[oó]tesis|hipotetizad[oa]s?|hipot[eé]tic[oa]s?|sugiere|sugieren|sugerid[oa]s?|infiere|inferid[oa]s?|inferencia|debatid[oa]s?|debate|cuestionad[oa]s?|controvertid[oa]s?|controversial|contestad[oa]s?|disputad[oa]s?|tentativ[oa]s?|tentativamente|especulativ[oa]s?|plausible|parece|parecen|aparentemente|propuest[oa]s?|se\s+propone|reconstruye|reconstruid[oa]s?|modelad[oa]s?|presunt[oa]s?|cerca\s+de)\b|~(?=\d)/i;

const ES_ABSOLUTIST_CERTAINTY_REGEX =
  /\b(definitivamente|indudablemente|sin\s+(?:lugar\s+a\s+)?dudas?|indiscutiblemente|incuestionablemente|irrefutablemente|inequ[ií]vocamente|con\s+(?:total|absoluta)\s+certeza|es\s+un\s+hecho|hecho\s+(?:comprobado|demostrado)|demostrad[oa]\s+(?:con\s+certeza|definitivamente)|confirmad[oa]|se\s+ha\s+confirmado|est[aá]\s+confirmado|sin\s+ninguna\s+duda|absolutamente\s+segur[oa])\b/i;

export interface HedgeSuspectField {
  path: string;
  evidenceLevel?: EvidenceLevel;
  en: string;
  es: string;
}

export interface HedgeEquivalenceAssessmentItem {
  path: string;
  evidenceLevel?: EvidenceLevel;
  en: string;
  es: string;
  uncertaintyPreserved: boolean;
  rationale: string;
}

export interface HedgeEquivalenceAssessment {
  assessedAt: string;
  modelConfig: ModelConfig;
  items: HedgeEquivalenceAssessmentItem[];
}

export const StrictHedgeAssessmentSchema = z.object({
  items: z.array(
    z.object({
      path: z.string().min(1),
      uncertaintyPreserved: z.boolean(),
      rationale: z.string().min(1),
    })
  ),
});

export interface LocalizationSemanticParityIssues {
  hardViolations: string[];
  hedgeSuspects: HedgeSuspectField[];
}

function buildExpectedBinomials(en: NormalizedEnglishSource): string[] {
  const names = new Set<string>();
  const binomial = en.summary.binomialName.trim();
  if (binomial) {
    names.add(binomial);
    const parts = binomial.split(/\s+/);
    if (parts.length >= 2 && parts[0].length > 0) {
      names.add(`${parts[0][0]}. ${parts.slice(1).join(' ')}`);
    }
  }
  return Array.from(names);
}

/**
 * Separates deterministic hard semantic parity violations from regex-based
 * hedging/uncertainty suspects that warrant semantic equivalence assessment.
 */
export function findLocalizationSemanticParityIssues(
  enDraft: LocalizationDraftLike,
  esPayload: LocalizationTargetPayload
): LocalizationSemanticParityIssues {
  const en = normalizeEnglishSource(enDraft);
  const pairs = isStrictSpanishLocalization(esPayload)
    ? collectParityPairsFromStrict(en, StrictSpanishLocalizationSchema.parse(esPayload))
    : collectParityPairsFromLocalized(en, normalizeEnglishSource(esPayload));

  const knownCatalogNumbers = en.specimens
    .map((s) => s.catalogNumber.trim())
    .filter((c) => c.length > 0);
  const knownBinomials = buildExpectedBinomials(en);
  const hardViolations: string[] = [];
  const hedgeSuspects: HedgeSuspectField[] = [];

  for (const pair of pairs) {
    const enNumeric = extractNumericKeys(pair.en, false);
    const esNumeric = extractNumericKeys(pair.es, true);
    for (const numKey of enNumeric) {
      if (!esNumeric.has(numKey)) {
        hardViolations.push(
          `${pair.path}: numeric value "${numKey}" from English text is missing or altered in Spanish.`
        );
      }
    }

    if (/\bMa\b/.test(pair.en) && !/\bMa\b/.test(pair.es)) {
      hardViolations.push(`${pair.path}: scientific unit "Ma" missing in Spanish.`);
    }
    if (/\bkN\b/.test(pair.en) && !/\bkN\b/.test(pair.es)) {
      hardViolations.push(`${pair.path}: scientific unit "kN" missing in Spanish.`);
    }
    if (/(?:\d|[\d.,–-])\s*m\b/.test(pair.en) && !/(?:\bmetros?\b|(?:\d|[\d.,–-])\s*m\b)/i.test(pair.es)) {
      hardViolations.push(`${pair.path}: length unit "m" missing in Spanish.`);
    }
    if (/%/.test(pair.en) && !/(?:%|\bpor\s+ciento\b)/i.test(pair.es)) {
      hardViolations.push(`${pair.path}: percentage unit "%" missing in Spanish.`);
    }

    const expectedCatalogs = new Set<string>();
    for (const cat of knownCatalogNumbers) {
      if (pair.en.includes(cat)) {
        expectedCatalogs.add(cat);
      }
    }
    for (const matched of pair.en.match(CATALOG_NUMBER_REGEX) ?? []) {
      expectedCatalogs.add(matched.trim());
    }
    for (const cat of expectedCatalogs) {
      if (!pair.es.includes(cat)) {
        hardViolations.push(
          `${pair.path}: specimen catalog number "${cat}" missing or altered in Spanish.`
        );
      }
    }

    const expectedBinomials = new Set<string>();
    for (const bin of knownBinomials) {
      if (pair.en.includes(bin)) {
        expectedBinomials.add(bin);
      }
    }
    for (const matched of pair.en.match(BINOMIAL_SUFFIX_REGEX) ?? []) {
      const candidate = matched.trim();
      const parts = candidate.split(/\s+/);
      const secondWord = parts[1]?.toLowerCase() ?? '';
      if (NON_EPITHET_ENGLISH_WORDS.has(secondWord) || /(?:ed|ing)$/.test(secondWord)) {
        continue;
      }
      expectedBinomials.add(candidate);
    }
    for (const bin of expectedBinomials) {
      if (!pair.es.includes(bin)) {
        hardViolations.push(
          `${pair.path}: taxonomic binomial "${bin}" missing or altered in Spanish.`
        );
      }
    }

    const enHasHedge = EN_HEDGE_REGEX.test(pair.en);
    const isHedgedEvidenceLevel =
      pair.evidenceLevel === 'uncertain' ||
      pair.evidenceLevel === 'inferred' ||
      pair.evidenceLevel === 'model_reconstruction';

    if (isHedgedEvidenceLevel || enHasHedge) {
      const absolutistMatch = pair.es.match(ES_ABSOLUTIST_CERTAINTY_REGEX);
      if (absolutistMatch) {
        hardViolations.push(
          `${pair.path}: certainty escalation detected in Spanish ("${absolutistMatch[0]}") for ${pair.evidenceLevel ?? 'hedged'} English content.`
        );
      } else if (enHasHedge && !ES_HEDGE_REGEX.test(pair.es)) {
        hedgeSuspects.push({
          path: pair.path,
          ...(pair.evidenceLevel ? { evidenceLevel: pair.evidenceLevel } : {}),
          en: pair.en,
          es: pair.es,
        });
      }
    }
  }

  return { hardViolations, hedgeSuspects };
}

/**
 * Deterministic semantic parity check: verifies numeric values, scientific units
 * (`Ma`, `kN`, `m`, `%`), specimen catalog numbers, taxonomic binomials, and
 * uncertainty/hedging parity between English source fields and Spanish translations.
 */
export function assertLocalizationSemanticParity(
  enDraft: LocalizationDraftLike,
  esPayload: LocalizationTargetPayload
): void {
  const { hardViolations, hedgeSuspects } = findLocalizationSemanticParityIssues(
    enDraft,
    esPayload
  );
  const violations = [
    ...hardViolations,
    ...hedgeSuspects.map(
      (s) =>
        `${s.path}: English hedging/uncertainty markers were dropped in Spanish translation.`
    ),
  ];

  if (violations.length > 0) {
    throw new LocalizationSemanticParityError(violations);
  }
}

export function buildHedgeEquivalencePrompt(
  speciesSlug: string,
  suspects: readonly HedgeSuspectField[]
): string {
  const payload = suspects.map((s) => ({
    path: s.path,
    evidenceLevel: s.evidenceLevel ?? null,
    en: s.en,
    es: s.es,
  }));

  return [
    `Assess epistemic uncertainty and hedging equivalence for Spanish (es) translations of "${speciesSlug}".`,
    'For EACH item below, decide whether the Spanish translation preserves the English hedging, uncertainty, and epistemic caution WITHOUT escalating certainty or turning tentative/inferred claims into established facts.',
    'Rules:',
    '1. Natural Spanish paraphrases of uncertainty (e.g., "aún no están del todo establecidas", "aún quedan incógnitas", "sigue siendo objeto de debate", "faltan pruebas directas") DO preserve uncertainty (`uncertaintyPreserved: true`).',
    '2. Dropping uncertainty or presenting a hedged/inferred English statement as an unqualified fact DOES NOT preserve uncertainty (`uncertaintyPreserved: false`).',
    '3. Return exactly one item in `items` for EVERY input `path`, preserving `path` verbatim, with a concise factual `rationale`.',
    '4. Output ONLY valid JSON conforming strictly to StrictHedgeAssessmentSchema.',
    '',
    JSON.stringify(payload, null, 2),
  ].join('\n');
}

export function buildSpanishLocalizationPrompt(
  draft: ResearchDraft,
  mediaAssets: readonly MediaAssetRecord[],
  verificationReport: VerificationReport
): string {
  if (
    verificationReport.verdict !== 'pass' &&
    verificationReport.verdict !== 'pass_with_caveats'
  ) {
    throw new Error(
      `Cannot localize unverified draft "${draft.speciesSlug}" (verdict: ${verificationReport.verdict}).`
    );
  }

  const sourcePayload = {
    speciesSlug: draft.speciesSlug,
    summary: {
      commonLabel: draft.summary.commonLabel?.en ?? null,
      cladeLabel: draft.summary.cladeLabel.en,
      hook: draft.summary.hook.en,
      distinguishingFeature: draft.summary.distinguishingFeature.en,
      ecologicalSummary: draft.summary.ecologicalSummary.en,
      scientificEvaluationNotes: draft.summary.scientificEvaluation.notes?.en ?? null,
    },
    story: {
      subtitle: draft.story.subtitle.en,
      overview: draft.story.overview.en,
      chapters: draft.story.chapters.map((chapter) => ({
        id: chapter.id,
        kind: chapter.kind,
        title: chapter.title.en,
        summary: chapter.summary.en,
        claims: chapter.claims.map((claim) => ({
          text: claim.text.en,
          evidenceLevel: claim.evidenceLevel,
        })),
        body: chapter.kind === 'narrative' ? chapter.body.en : null,
        items:
          chapter.kind === 'comparison'
            ? chapter.items.map((item) => ({
                label: item.label.en,
                metric: item.metric.en,
                detail: item.detail.en,
              }))
            : null,
        preservedElements:
          chapter.kind === 'evidence_breakdown' ? chapter.preservedElements.en : null,
        inferredElements:
          chapter.kind === 'evidence_breakdown' ? chapter.inferredElements.en : null,
        uncertainQuestions:
          chapter.kind === 'evidence_breakdown' ? chapter.uncertainQuestions.en : null,
        timelineStages:
          chapter.kind === 'timeline_sequence'
            ? chapter.stages.map((stage) => ({
                label: stage.label.en,
                detail: stage.detail.en,
              }))
            : null,
        ontogenyStages:
          chapter.kind === 'ontogeny'
            ? chapter.stages.map((stage) => ({
                stageName: stage.stageName.en,
                estimatedSize: stage.estimatedSize.en,
                notes: stage.notes.en,
              }))
            : null,
        measurements:
          chapter.kind === 'biomechanics'
            ? chapter.measurements.map((m) => ({
                label: m.label.en,
                value: m.value.en,
                method: m.method.en,
              }))
            : null,
        coexistingTaxaNote:
          chapter.kind === 'ecology' ? chapter.coexistingTaxaNote.en : null,
        recoveredSummary:
          chapter.kind === 'fossil_evidence' ? chapter.recoveredSummary.en : null,
        reconstructedSummary:
          chapter.kind === 'fossil_evidence' ? chapter.reconstructedSummary.en : null,
        traitName: chapter.kind === 'adaptive_trait' ? chapter.traitName.en : null,
        evolutionaryContext:
          chapter.kind === 'adaptive_trait' ? chapter.evolutionaryContext.en : null,
      })),
    },
    specimens: draft.specimens.map((specimen) => ({
      id: specimen.id,
      catalogNumber: specimen.catalogNumber,
      localityLabel: specimen.localityLabel.en,
      preservedMaterial: specimen.preservedMaterial.en,
      reconstructedNote: specimen.reconstructedNote.en,
      revealsNote: specimen.revealsNote.en,
      scientificEvaluationNotes: specimen.scientificEvaluation.notes?.en ?? null,
    })),
    mediaAssets: mediaAssets.map((asset) => ({
      id: asset.id,
      alt: asset.alt.en,
      caption: asset.caption?.en ?? null,
      scientificEvaluationNotes: asset.scientificEvaluation.notes?.en ?? null,
    })),
  };

  return [
    'Translate the verified English (en) paleontological content below into natural, scientifically accurate Spanish (es).',
    'STRICT LOCALIZATION RULES:',
    '1. Translate ONLY the prose strings into Spanish; keep all `speciesSlug`, chapter `id`, specimen `id`, mediaAsset `id`, taxonomic binomials, specimen catalog numbers (e.g., FMNH PR 2081), numeric values, and scientific units (`Ma`, `kN`, `m`, `%`) exact.',
    '2. Preserve uncertainty and hedging parity: `uncertain`, `inferred`, or hedged claims in English MUST keep Spanish hedging markers (e.g., `incierto`, `posiblemente`, `podría`, `se estima`, `hipótesis`, `sugiere`, `aproximadamente`) and NEVER shift into absolutist phrasing (`definitivamente`, `sin duda`, `confirmado`, `es un hecho`, `indiscutiblemente`).',
    '3. Preserve exact array order and lengths for `story.chapters`, `claims`, `specimens`, `mediaAssets`, and kind-specific sub-arrays. Set unused chapter-kind fields to `null`.',
    '4. Output ONLY valid JSON conforming strictly to StrictSpanishLocalizationSchema.',
    '',
    JSON.stringify(sourcePayload, null, 2),
  ].join('\n');
}

function withEs(
  text: LocalizedText,
  esValue: string | null,
  fieldPath: string
): LocalizedText {
  if (esValue === null || esValue.trim().length === 0) {
    throw new Error(`Missing Spanish translation for required field "${fieldPath}".`);
  }
  return { en: text.en, es: esValue.trim() };
}

function withOptionalEs(
  text: LocalizedText | undefined,
  esValue: string | null,
  fieldPath: string
): LocalizedText | undefined {
  if (!text) return undefined;
  return withEs(text, esValue, fieldPath);
}

export function applySpanishLocalizationToBundleContent(
  draft: ResearchDraft,
  mediaAssets: readonly MediaAssetRecord[],
  translations: StrictSpanishLocalization
): {
  summary: ResearchDraft['summary'];
  story: ResearchDraft['story'];
  specimens: ResearchDraft['specimens'];
  mediaAssets: MediaAssetRecord[];
} {
  const summary = structuredClone(draft.summary);
  const story = structuredClone(draft.story);
  const specimens = structuredClone(draft.specimens);
  const localizedMedia = structuredClone(mediaAssets) as MediaAssetRecord[];

  summary.commonLabel = withOptionalEs(
    summary.commonLabel,
    translations.summary.commonLabel,
    'summary.commonLabel'
  );
  summary.cladeLabel = withEs(
    summary.cladeLabel,
    translations.summary.cladeLabel,
    'summary.cladeLabel'
  );
  summary.hook = withEs(summary.hook, translations.summary.hook, 'summary.hook');
  summary.distinguishingFeature = withEs(
    summary.distinguishingFeature,
    translations.summary.distinguishingFeature,
    'summary.distinguishingFeature'
  );
  summary.ecologicalSummary = withEs(
    summary.ecologicalSummary,
    translations.summary.ecologicalSummary,
    'summary.ecologicalSummary'
  );
  summary.scientificEvaluation.notes = withOptionalEs(
    summary.scientificEvaluation.notes,
    translations.summary.scientificEvaluationNotes,
    'summary.scientificEvaluation.notes'
  );

  story.subtitle = withEs(
    story.subtitle,
    translations.story.subtitle,
    'story.subtitle'
  );
  story.overview = withEs(
    story.overview,
    translations.story.overview,
    'story.overview'
  );

  const chapterById = new Map(
    translations.story.chapters.map((chapter) => [chapter.id, chapter])
  );
  story.chapters = story.chapters.map((chapter) => {
    const tr = chapterById.get(chapter.id);
    if (!tr) {
      throw new Error(`Missing Spanish translation for story chapter "${chapter.id}".`);
    }
    const claims = chapter.claims.map((claim, idx) => ({
      ...claim,
      text: withEs(
        claim.text,
        tr.claims[idx] ?? null,
        `story.chapters.${chapter.id}.claims[${idx}]`
      ),
    }));
    const title = withEs(chapter.title, tr.title, `story.chapters.${chapter.id}.title`);
    const summaryText = withEs(
      chapter.summary,
      tr.summary,
      `story.chapters.${chapter.id}.summary`
    );

    switch (chapter.kind) {
      case 'narrative':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          body: withEs(chapter.body, tr.body, `story.chapters.${chapter.id}.body`),
        };
      case 'comparison':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          items: chapter.items.map((item, idx) => ({
            ...item,
            label: withEs(
              item.label,
              tr.items?.[idx]?.label ?? null,
              `story.chapters.${chapter.id}.items[${idx}].label`
            ),
            metric: withEs(
              item.metric,
              tr.items?.[idx]?.metric ?? null,
              `story.chapters.${chapter.id}.items[${idx}].metric`
            ),
            detail: withEs(
              item.detail,
              tr.items?.[idx]?.detail ?? null,
              `story.chapters.${chapter.id}.items[${idx}].detail`
            ),
          })),
        };
      case 'evidence_breakdown':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          preservedElements: withEs(
            chapter.preservedElements,
            tr.preservedElements,
            `story.chapters.${chapter.id}.preservedElements`
          ),
          inferredElements: withEs(
            chapter.inferredElements,
            tr.inferredElements,
            `story.chapters.${chapter.id}.inferredElements`
          ),
          uncertainQuestions: withEs(
            chapter.uncertainQuestions,
            tr.uncertainQuestions,
            `story.chapters.${chapter.id}.uncertainQuestions`
          ),
        };
      case 'timeline_sequence':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          stages: chapter.stages.map((stage, idx) => ({
            ...stage,
            label: withEs(
              stage.label,
              tr.timelineStages?.[idx]?.label ?? null,
              `story.chapters.${chapter.id}.stages[${idx}].label`
            ),
            detail: withEs(
              stage.detail,
              tr.timelineStages?.[idx]?.detail ?? null,
              `story.chapters.${chapter.id}.stages[${idx}].detail`
            ),
          })),
        };
      case 'ontogeny':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          stages: chapter.stages.map((stage, idx) => ({
            ...stage,
            stageName: withEs(
              stage.stageName,
              tr.ontogenyStages?.[idx]?.stageName ?? null,
              `story.chapters.${chapter.id}.stages[${idx}].stageName`
            ),
            estimatedSize: withEs(
              stage.estimatedSize,
              tr.ontogenyStages?.[idx]?.estimatedSize ?? null,
              `story.chapters.${chapter.id}.stages[${idx}].estimatedSize`
            ),
            notes: withEs(
              stage.notes,
              tr.ontogenyStages?.[idx]?.notes ?? null,
              `story.chapters.${chapter.id}.stages[${idx}].notes`
            ),
          })),
        };
      case 'biomechanics':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          measurements: chapter.measurements.map((m, idx) => ({
            ...m,
            label: withEs(
              m.label,
              tr.measurements?.[idx]?.label ?? null,
              `story.chapters.${chapter.id}.measurements[${idx}].label`
            ),
            value: withEs(
              m.value,
              tr.measurements?.[idx]?.value ?? null,
              `story.chapters.${chapter.id}.measurements[${idx}].value`
            ),
            method: withEs(
              m.method,
              tr.measurements?.[idx]?.method ?? null,
              `story.chapters.${chapter.id}.measurements[${idx}].method`
            ),
          })),
        };
      case 'ecology':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          coexistingTaxaNote: withEs(
            chapter.coexistingTaxaNote,
            tr.coexistingTaxaNote,
            `story.chapters.${chapter.id}.coexistingTaxaNote`
          ),
        };
      case 'fossil_evidence':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          recoveredSummary: withEs(
            chapter.recoveredSummary,
            tr.recoveredSummary,
            `story.chapters.${chapter.id}.recoveredSummary`
          ),
          reconstructedSummary: withEs(
            chapter.reconstructedSummary,
            tr.reconstructedSummary,
            `story.chapters.${chapter.id}.reconstructedSummary`
          ),
        };
      case 'adaptive_trait':
        return {
          ...chapter,
          title,
          summary: summaryText,
          claims,
          traitName: withEs(
            chapter.traitName,
            tr.traitName,
            `story.chapters.${chapter.id}.traitName`
          ),
          evolutionaryContext: withEs(
            chapter.evolutionaryContext,
            tr.evolutionaryContext,
            `story.chapters.${chapter.id}.evolutionaryContext`
          ),
        };
    }
  });

  const specimenById = new Map(translations.specimens.map((s) => [s.id, s]));
  for (let i = 0; i < specimens.length; i += 1) {
    const spec = specimens[i];
    const tr = specimenById.get(spec.id);
    if (!tr) {
      throw new Error(`Missing Spanish translation for specimen "${spec.id}".`);
    }
    spec.localityLabel = withEs(
      spec.localityLabel,
      tr.localityLabel,
      `specimens.${spec.id}.localityLabel`
    );
    spec.preservedMaterial = withEs(
      spec.preservedMaterial,
      tr.preservedMaterial,
      `specimens.${spec.id}.preservedMaterial`
    );
    spec.reconstructedNote = withEs(
      spec.reconstructedNote,
      tr.reconstructedNote,
      `specimens.${spec.id}.reconstructedNote`
    );
    spec.revealsNote = withEs(
      spec.revealsNote,
      tr.revealsNote,
      `specimens.${spec.id}.revealsNote`
    );
    spec.scientificEvaluation.notes = withOptionalEs(
      spec.scientificEvaluation.notes,
      tr.scientificEvaluationNotes,
      `specimens.${spec.id}.scientificEvaluation.notes`
    );
  }

  const mediaById = new Map(translations.mediaAssets.map((a) => [a.id, a]));
  for (let i = 0; i < localizedMedia.length; i += 1) {
    const asset = localizedMedia[i];
    const tr = mediaById.get(asset.id);
    if (!tr) {
      throw new Error(`Missing Spanish translation for mediaAsset "${asset.id}".`);
    }
    asset.alt = withEs(asset.alt, tr.alt, `mediaAssets.${asset.id}.alt`);
    asset.caption = withOptionalEs(
      asset.caption,
      tr.caption,
      `mediaAssets.${asset.id}.caption`
    );
    asset.scientificEvaluation.notes = withOptionalEs(
      asset.scientificEvaluation.notes,
      tr.scientificEvaluationNotes,
      `mediaAssets.${asset.id}.scientificEvaluation.notes`
    );
  }

  return {
    summary,
    story,
    specimens,
    mediaAssets: localizedMedia,
  };
}

export interface LocalizeSpeciesOptions {
  mediaAssets?: readonly MediaAssetRecord[];
  targetRegionSlug?: string;
  evidenceDir?: string;
  verifiedSourceDigest?: string;
  runner?: HeadlessRunner;
  runId?: string;
  modelOverrides?: Partial<ModelConfig> | RoleModelOverrides;
  modelConfigOptions?: ResolveModelConfigOptions;
  timeoutMs?: number;
  maxRetries?: number;
  budgetCheck?: () => BudgetCheckResult;
  onRawLocalization?: (localization: StrictSpanishLocalization) => void;
  onHedgeAssessment?: (assessment: HedgeEquivalenceAssessment) => void;
  onCallTelemetry?: (telemetry: Omit<RunTelemetryRecord, 'timestamp'>) => void;
}

export interface LocalizeSpeciesResult {
  bundle: SpeciesBundle;
  localization: StrictSpanishLocalization;
  verifiedSourceDigest: string;
  localizedBundleDigest: string;
  modelConfig: ModelConfig;
  runnerResult: HeadlessRunnerResult;
  telemetry: Omit<RunTelemetryRecord, 'timestamp'>;
  attempts: number;
  hedgeAssessment?: HedgeEquivalenceAssessment;
}

/**
 * Translates a verified English `ResearchDraft` (+ optional `mediaAssets`) into
 * Spanish, runs deterministic structural invariance and semantic parity gates
 * (with batched semantic uncertainty assessment for regex-suspect fields), and
 * assembles a validated bilingual `SpeciesBundle`.
 */
export async function localizeSpeciesToSpanish(
  draft: ResearchDraft,
  verificationReport: VerificationReport,
  options: LocalizeSpeciesOptions = {}
): Promise<LocalizeSpeciesResult> {
  if (
    verificationReport.verdict !== 'pass' &&
    verificationReport.verdict !== 'pass_with_caveats'
  ) {
    throw new Error(
      `Cannot localize unverified draft "${draft.speciesSlug}" (verdict: ${verificationReport.verdict}).`
    );
  }

  const mediaAssets = options.mediaAssets ?? [];
  const targetRegionSlug =
    options.targetRegionSlug ?? draft.summary.regionSlugs[0];
  if (!targetRegionSlug) {
    throw new Error(
      `Draft "${draft.speciesSlug}" has no targetRegionSlug or summary.regionSlugs.`
    );
  }

  const evidenceDir =
    options.evidenceDir ??
    path.posix.join('tmp', 'research', 'evidence', draft.speciesSlug);
  const verifiedSourceDigest =
    options.verifiedSourceDigest ?? canonicalSha256({ draft, mediaAssets });

  const prompt = buildSpanishLocalizationPrompt(
    draft,
    mediaAssets,
    verificationReport
  );
  const runId = options.runId ?? `localize-${draft.speciesSlug}`;

  const outcome = await executeStrictRunnerStage({
    runner: options.runner,
    runId,
    stage: 'localize_es',
    role: 'localize',
    speciesSlug: draft.speciesSlug,
    prompt,
    schema: StrictSpanishLocalizationSchema,
    modelOverrides: options.modelOverrides,
    modelConfigOptions: options.modelConfigOptions,
    timeoutMs: options.timeoutMs,
    maxRetries: options.maxRetries,
    onCallTelemetry: options.onCallTelemetry,
  });

  const strictLocalization = outcome.parsed;
  options.onRawLocalization?.(strictLocalization);

  const enSource = { draft, mediaAssets };

  assertLocalizationStructuralInvariance(enSource, strictLocalization);
  const { hardViolations, hedgeSuspects } = findLocalizationSemanticParityIssues(
    enSource,
    strictLocalization
  );
  if (hardViolations.length > 0) {
    throw new LocalizationSemanticParityError(hardViolations);
  }

  let hedgeAssessment: HedgeEquivalenceAssessment | undefined;
  if (hedgeSuspects.length > 0) {
    if (options.budgetCheck) {
      const budgetDecision = options.budgetCheck();
      if (!budgetDecision.allowed) {
        const suspectPaths = hedgeSuspects.map((s) => s.path).join(', ');
        throw new LocalizationSemanticParityError([
          `Cannot semantically assess hedging equivalence due to budget limit (${budgetDecision.reason}). Suspect paths: ${suspectPaths}.`,
        ]);
      }
    }

    const hedgePrompt = buildHedgeEquivalencePrompt(
      draft.speciesSlug,
      hedgeSuspects
    );
    const hedgeOutcome = await executeStrictRunnerStage({
      runner: options.runner,
      runId: `${runId}-hedge-check`,
      stage: 'localize_es',
      role: 'localize',
      speciesSlug: draft.speciesSlug,
      prompt: hedgePrompt,
      schema: StrictHedgeAssessmentSchema,
      modelOverrides: options.modelOverrides,
      modelConfigOptions: options.modelConfigOptions,
      timeoutMs: options.timeoutMs,
      maxRetries: 0,
      onCallTelemetry: options.onCallTelemetry,
    });

    const returnedByPath = new Map(
      hedgeOutcome.parsed.items.map((item) => [item.path, item])
    );

    const assessedItems: HedgeEquivalenceAssessmentItem[] = [];
    const hedgeViolations: string[] = [];

    for (const suspect of hedgeSuspects) {
      const evaluated = returnedByPath.get(suspect.path);
      if (!evaluated) {
        assessedItems.push({
          ...suspect,
          uncertaintyPreserved: false,
          rationale: 'Missing from semantic hedge assessment response.',
        });
        hedgeViolations.push(
          `${suspect.path}: missing from semantic hedge assessment response. EN: "${suspect.en}" | ES: "${suspect.es}"`
        );
        continue;
      }
      assessedItems.push({
        ...suspect,
        uncertaintyPreserved: evaluated.uncertaintyPreserved,
        rationale: evaluated.rationale,
      });
      if (!evaluated.uncertaintyPreserved) {
        hedgeViolations.push(
          `${suspect.path}: uncertainty not preserved (${evaluated.rationale}). EN: "${suspect.en}" | ES: "${suspect.es}"`
        );
      }
    }

    hedgeAssessment = {
      assessedAt: new Date().toISOString(),
      modelConfig: hedgeOutcome.modelConfig,
      items: assessedItems,
    };
    options.onHedgeAssessment?.(hedgeAssessment);

    if (hedgeViolations.length > 0) {
      throw new LocalizationSemanticParityError(hedgeViolations);
    }
  }

  const localizedContent = applySpanishLocalizationToBundleContent(
    draft,
    mediaAssets,
    strictLocalization
  );

  const verificationVerdict = verificationReport.verdict;
  const localizedBundleDigest = canonicalSha256({
    schemaVersion: 1,
    speciesSlug: draft.speciesSlug,
    targetSnapshotId: draft.targetSnapshotId,
    targetRegionSlug,
    verifiedSourceDigest,
    verificationVerdict,
    locale: 'en+es',
    summary: localizedContent.summary,
    story: localizedContent.story,
    specimens: localizedContent.specimens,
    mediaAssets: localizedContent.mediaAssets,
  });

  const bundle = SpeciesBundleSchema.parse({
    schemaVersion: 1,
    speciesSlug: draft.speciesSlug,
    targetSnapshotId: draft.targetSnapshotId,
    targetRegionSlug,
    verifiedSourceDigest,
    localizedBundleDigest,
    verificationVerdict,
    locale: 'en+es',
    summary: localizedContent.summary,
    story: localizedContent.story,
    specimens: localizedContent.specimens,
    mediaAssets: localizedContent.mediaAssets,
    evidenceDir,
  });

  assertLocalizationStructuralInvariance(enSource, bundle);
  const finalIssues = findLocalizationSemanticParityIssues(enSource, bundle);
  if (finalIssues.hardViolations.length > 0) {
    throw new LocalizationSemanticParityError(finalIssues.hardViolations);
  }

  return {
    bundle,
    localization: strictLocalization,
    verifiedSourceDigest,
    localizedBundleDigest,
    modelConfig: outcome.modelConfig,
    runnerResult: outcome.runnerResult,
    telemetry: outcome.telemetry,
    attempts: outcome.attempts,
    ...(hedgeAssessment ? { hedgeAssessment } : {}),
  };
}
