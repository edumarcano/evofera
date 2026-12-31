import { z } from 'zod';
import {
  FossilSpecimenSchema,
  SpeciesCollectionSummarySchema,
  SpeciesStoryRecordSchema,
} from '../../../src/lib/schemas/science';
import type { ResearchCitation } from '../types';
import { CoordinateProvenanceSchema } from './dossier';

const SlugSchema = z.string().regex(/^[a-z0-9-]+$/);

const HttpUrlSchema = z
  .string()
  .url()
  .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
    message: 'Expected an HTTP(S) URL',
  });

const DoiSchema = z.string().regex(/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9[\]]+$/, {
  message: 'Expected a valid DOI (e.g. 10.1038/nature12345)',
});

function normalizeOptionalString(value: string | null): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function normalizeDoi(value: string | null): string | undefined {
  const trimmed = normalizeOptionalString(value);
  if (!trimmed) {
    return undefined;
  }
  if (/^(?:none|n\/a|na|null|unknown|unavailable|no[-_\s]?doi|-)$/i.test(trimmed)) {
    return undefined;
  }
  return trimmed
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
}

const StrictEvidenceLevelSchema = z.enum([
  'observed',
  'inferred',
  'uncertain',
  'model_reconstruction',
]);

const StrictVerificationStateSchema = z.enum([
  'verified',
  'provisional',
  'placeholder',
]);

const StrictLocalizedTextSchema = z.object({
  en: z.string(),
  es: z.string().nullable(),
});

const StrictResearchCitationSchema = z
  .object({
    label: z.string(),
    url: z.string().nullable(),
    doi: z.string().nullable(),
    year: z.number().int().nullable(),
  })
  .superRefine((val, ctx) => {
    if (!normalizeOptionalString(val.url) && !normalizeOptionalString(val.doi)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Citation must provide a non-null url or doi.',
        path: ['url'],
      });
    }
  });

const StrictScientificEvaluationSchema = z.object({
  status: StrictEvidenceLevelSchema,
  verificationState: StrictVerificationStateSchema,
  evidenceBasis: StrictLocalizedTextSchema,
  citations: z.array(StrictResearchCitationSchema).min(1),
  notes: StrictLocalizedTextSchema.nullable(),
});

const StrictStoryClaimSchema = z.object({
  text: StrictLocalizedTextSchema,
  evidenceLevel: StrictEvidenceLevelSchema,
  verificationState: StrictVerificationStateSchema,
  citations: z.array(StrictResearchCitationSchema).min(1),
});

const StrictChapterKindSchema = z.enum([
  'narrative',
  'comparison',
  'evidence_breakdown',
  'timeline_sequence',
  'ontogeny',
  'biomechanics',
  'ecology',
  'fossil_evidence',
  'adaptive_trait',
]);

const StrictReferenceObjectKeySchema = z.enum([
  'house_cat',
  'adult_human',
  'compact_car',
  'pickup_truck',
  'city_bus',
]);

const StrictSkeletalZoneSchema = z.enum([
  'skull',
  'jaw_teeth',
  'neck',
  'trunk_back',
  'tail',
  'forelimbs',
  'hindlimbs',
  'armor_integument',
]);

const StrictQuickStatSchema = z.object({
  label: StrictLocalizedTextSchema,
  value: StrictLocalizedTextSchema,
  analogy: StrictLocalizedTextSchema.nullable(),
  evidenceLevel: StrictEvidenceLevelSchema,
});

const StrictStoryWidgetKindSchema = z.enum([
  'scale_comparison',
  'range_meter',
  'growth_arc',
  'completeness_matrix',
  'reveal_card',
  'stat_callout',
]);

const StrictStoryWidgetSchema = z.object({
  id: z.string(),
  kind: StrictStoryWidgetKindSchema,
  scaleComparison: z
    .object({
      title: StrictLocalizedTextSchema,
      metric: z.enum(['length_m', 'height_m', 'mass_kg']),
      subjectMin: z.number(),
      subjectMax: z.number(),
      unit: z.enum(['m', 'kg']),
      referenceObjectKey: StrictReferenceObjectKeySchema,
      analogyText: StrictLocalizedTextSchema,
      evidenceLevel: StrictEvidenceLevelSchema,
      note: StrictLocalizedTextSchema.nullable(),
      citations: z.array(StrictResearchCitationSchema).nullable(),
    })
    .nullable(),
  rangeMeter: z
    .object({
      title: StrictLocalizedTextSchema,
      unit: StrictLocalizedTextSchema,
      entries: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          min: z.number(),
          max: z.number(),
          analogy: StrictLocalizedTextSchema.nullable(),
          sourceNote: StrictLocalizedTextSchema.nullable(),
          evidenceLevel: StrictEvidenceLevelSchema,
          highlight: z.boolean().nullable(),
        })
      ),
      note: StrictLocalizedTextSchema.nullable(),
    })
    .nullable(),
  growthArc: z
    .object({
      title: StrictLocalizedTextSchema,
      unitLabel: StrictLocalizedTextSchema,
      stages: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          ageLabel: StrictLocalizedTextSchema.nullable(),
          sizeLabel: StrictLocalizedTextSchema,
          relativeScale: z.number(),
          uncertainZone: z.boolean().nullable(),
          detail: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
      debateNote: StrictLocalizedTextSchema.nullable(),
    })
    .nullable(),
  completenessMatrix: z
    .object({
      title: StrictLocalizedTextSchema,
      specimenLabel: StrictLocalizedTextSchema.nullable(),
      zones: z.array(
        z.object({
          zone: StrictSkeletalZoneSchema,
          status: z.enum(['recovered', 'partial', 'missing', 'unknown']),
          note: StrictLocalizedTextSchema.nullable(),
        })
      ),
      summaryNote: StrictLocalizedTextSchema.nullable(),
    })
    .nullable(),
  revealCard: z
    .object({
      mode: z.enum(['question', 'fun_fact', 'closer_look', 'bonus_note']),
      prompt: StrictLocalizedTextSchema,
      reveal: StrictLocalizedTextSchema,
      analogy: StrictLocalizedTextSchema.nullable(),
      evidenceLevel: StrictEvidenceLevelSchema.nullable(),
      citations: z.array(StrictResearchCitationSchema).nullable(),
    })
    .nullable(),
  statCallout: z
    .object({
      headline: StrictLocalizedTextSchema,
      subtext: StrictLocalizedTextSchema,
      evidenceLevel: StrictEvidenceLevelSchema.nullable(),
    })
    .nullable(),
});

const StrictStoryChapterSchema = z.object({
  id: z.string(),
  kind: StrictChapterKindSchema,
  title: StrictLocalizedTextSchema,
  shortTitle: StrictLocalizedTextSchema.nullable(),
  summary: StrictLocalizedTextSchema,
  claims: z.array(StrictStoryClaimSchema).min(1),
  mediaId: z.string().nullable(),
  widgets: z.array(StrictStoryWidgetSchema).nullable(),
  narrative: z
    .object({
      body: StrictLocalizedTextSchema,
    })
    .nullable(),
  comparison: z
    .object({
      items: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          metric: StrictLocalizedTextSchema,
          detail: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  evidenceBreakdown: z
    .object({
      preservedElements: StrictLocalizedTextSchema,
      inferredElements: StrictLocalizedTextSchema,
      uncertainQuestions: StrictLocalizedTextSchema,
    })
    .nullable(),
  timelineSequence: z
    .object({
      stages: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          detail: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  ontogeny: z
    .object({
      stages: z.array(
        z.object({
          stageName: StrictLocalizedTextSchema,
          estimatedSize: StrictLocalizedTextSchema,
          notes: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  biomechanics: z
    .object({
      measurements: z.array(
        z.object({
          label: StrictLocalizedTextSchema,
          value: StrictLocalizedTextSchema,
          method: StrictLocalizedTextSchema,
          evidenceLevel: StrictEvidenceLevelSchema,
        })
      ),
    })
    .nullable(),
  ecology: z
    .object({
      coexistingTaxaNote: StrictLocalizedTextSchema,
      linkedSpeciesSlugs: z.array(z.string()),
    })
    .nullable(),
  fossilEvidence: z
    .object({
      recoveredSummary: StrictLocalizedTextSchema,
      reconstructedSummary: StrictLocalizedTextSchema,
      specimenIds: z.array(z.string()),
    })
    .nullable(),
  adaptiveTrait: z
    .object({
      traitName: StrictLocalizedTextSchema,
      evolutionaryContext: StrictLocalizedTextSchema,
    })
    .nullable(),
});

const StrictSpeciesNameDetailsSchema = z.object({
  pronunciation: StrictLocalizedTextSchema,
  meaning: StrictLocalizedTextSchema,
  etymologyNote: StrictLocalizedTextSchema.nullable(),
  citations: z.array(StrictResearchCitationSchema).min(1),
});

const StrictSpeciesSummarySchema = z.object({
  slug: z.string(),
  binomialName: z.string(),
  commonLabel: StrictLocalizedTextSchema.nullable(),
  nameDetails: StrictSpeciesNameDetailsSchema.nullable(),
  cladeLabel: StrictLocalizedTextSchema,
  dietCategory: z.enum(['carnivore', 'herbivore', 'omnivore', 'unknown']),
  ageRangeMa: z.tuple([z.number(), z.number()]),
  regionSlugs: z.array(z.string()),
  hook: StrictLocalizedTextSchema,
  wowFact: StrictLocalizedTextSchema.nullable(),
  quickStats: z.array(StrictQuickStatSchema).nullable(),
  distinguishingFeature: StrictLocalizedTextSchema,
  ecologicalSummary: StrictLocalizedTextSchema,
  heroMediaId: z.string().nullable(),
  silhouetteMediaId: z.string().nullable(),
  scientificEvaluation: StrictScientificEvaluationSchema,
});

const StrictCoordinateProvenanceSchema = z.object({
  basis: z.enum([
    'source_reported',
    'pbdb_verified',
    'gazetteer_centroid',
    'unavailable',
  ]),
  sourceUrl: z.string().nullable(),
  note: z.string().nullable(),
});

const StrictFossilSpecimenSchema = z
  .object({
    id: z.string(),
    catalogNumber: z.string(),
    nickname: z.string().nullable(),
    speciesSlug: z.string(),
    repository: z.string(),
    localityLabel: StrictLocalizedTextSchema,
    formation: z.string(),
    ageRangeMa: z.tuple([z.number(), z.number()]),
    localityPrecision: z.enum(['county', 'formation', 'verified_site', 'unmapped']),
    coordinatesLonLat: z.tuple([z.number(), z.number()]).nullable(),
    coordinateProvenance: StrictCoordinateProvenanceSchema,
    preservedMaterial: StrictLocalizedTextSchema,
    reconstructedNote: StrictLocalizedTextSchema,
    revealsNote: StrictLocalizedTextSchema,
    mediaId: z.string().nullable(),
    scientificEvaluation: StrictScientificEvaluationSchema,
  })
  .superRefine((spec, ctx) => {
    const isMapped =
      spec.localityPrecision !== 'unmapped' || spec.coordinatesLonLat !== null;
    if (!isMapped) {
      return;
    }
    if (spec.coordinateProvenance.basis === 'unavailable') {
      ctx.addIssue({
        code: 'custom',
        message:
          'Mapped specimen cannot have coordinateProvenance.basis="unavailable".',
        path: ['coordinateProvenance', 'basis'],
      });
    }
    const normalizedUrl = normalizeOptionalString(spec.coordinateProvenance.sourceUrl);
    if (!normalizedUrl || !HttpUrlSchema.safeParse(normalizedUrl).success) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Mapped specimen must provide a non-empty HTTP(S) coordinateProvenance.sourceUrl.',
        path: ['coordinateProvenance', 'sourceUrl'],
      });
    }
  });

/**
 * OpenAI-strict intermediate synthesis schema.
 * Optional fields use `.nullable()` and every object property is required so
 * `toStrictOpenAiJsonSchema(StrictSynthesisDraftSchema)` passes `codex exec --output-schema`.
 */
export const StrictSynthesisDraftSchema = z.object({
  speciesSlug: z.string(),
  targetSnapshotId: z.string(),
  summary: StrictSpeciesSummarySchema,
  story: z.object({
    speciesSlug: z.string(),
    subtitle: StrictLocalizedTextSchema,
    overview: StrictLocalizedTextSchema,
    heroWidgets: z.array(StrictStoryWidgetSchema).nullable(),
    chapters: z.array(StrictStoryChapterSchema),
  }),
  specimens: z.array(StrictFossilSpecimenSchema),
  citations: z.array(StrictResearchCitationSchema),
});

export type StrictSynthesisDraft = z.infer<typeof StrictSynthesisDraftSchema>;

export const ResearchCitationSchema = z
  .object({
    label: z.string().min(1),
    url: HttpUrlSchema.optional(),
    doi: DoiSchema.optional(),
    year: z.number().int().min(1800).max(2100).optional(),
  })
  .refine((val) => Boolean(val.url || val.doi), {
    message: 'Citation must provide at least a persistent HTTP(S) URL or a DOI.',
  });

export const DoiCoverageSchema = z.object({
  totalCitations: z.number().int().nonnegative(),
  citationsWithDoi: z.number().int().nonnegative(),
  citationsWithNonDoiUrl: z.number().int().nonnegative(),
  coverageRatio: z.number().min(0).max(1),
});

export const SpecimenCoordinateProvenanceRecordSchema = z.object({
  specimenId: SlugSchema,
  coordinateProvenance: CoordinateProvenanceSchema,
});

export const ResearchDraftSchema = z
  .object({
    speciesSlug: SlugSchema,
    targetSnapshotId: SlugSchema,
    summary: SpeciesCollectionSummarySchema,
    story: SpeciesStoryRecordSchema,
    specimens: z.array(FossilSpecimenSchema),
    specimenCoordinateProvenance: z.array(SpecimenCoordinateProvenanceRecordSchema).optional(),
    citations: z.array(ResearchCitationSchema).min(1),
    doiCoverage: DoiCoverageSchema,
  })
  .superRefine((draft, ctx) => {
    const provenanceById = new Map(
      (draft.specimenCoordinateProvenance ?? []).map((entry) => [
        entry.specimenId,
        entry.coordinateProvenance,
      ])
    );

    for (const spec of draft.specimens) {
      const isMapped =
        spec.localityPrecision !== 'unmapped' || spec.coordinatesLonLat !== undefined;
      if (!isMapped) {
        continue;
      }

      const provenance = provenanceById.get(spec.id);
      if (!provenance) {
        ctx.addIssue({
          code: 'custom',
          message: `Mapped specimen "${spec.id}" is missing a specimenCoordinateProvenance entry.`,
          path: ['specimenCoordinateProvenance'],
        });
        continue;
      }
      if (provenance.basis === 'unavailable') {
        ctx.addIssue({
          code: 'custom',
          message: `Mapped specimen "${spec.id}" cannot have coordinateProvenance.basis="unavailable".`,
          path: ['specimenCoordinateProvenance'],
        });
      }
      if (!provenance.sourceUrl || !HttpUrlSchema.safeParse(provenance.sourceUrl).success) {
        ctx.addIssue({
          code: 'custom',
          message: `Mapped specimen "${spec.id}" must provide a non-empty HTTP(S) coordinateProvenance.sourceUrl.`,
          path: ['specimenCoordinateProvenance'],
        });
      }
    }
  });

export type ResearchDraft = z.infer<typeof ResearchDraftSchema>;
export type DoiCoverage = z.infer<typeof DoiCoverageSchema>;

type StrictLocalizedText = z.infer<typeof StrictLocalizedTextSchema>;
type StrictCitation = z.infer<typeof StrictResearchCitationSchema>;
type StrictScientificEvaluation = z.infer<typeof StrictScientificEvaluationSchema>;
type StrictStoryChapter = z.infer<typeof StrictStoryChapterSchema>;
type StrictStoryWidget = z.infer<typeof StrictStoryWidgetSchema>;

function mapLocalizedText(input: StrictLocalizedText): { en: string; es?: string } {
  const en = input.en.trim();
  const es = input.es?.trim();
  return es ? { en, es } : { en };
}

function mapCitationRef(ref: StrictCitation): {
  label: string;
  url?: string;
  year?: number;
} {
  const mapped: { label: string; url?: string; year?: number } = {
    label: ref.label.trim(),
  };
  const url = normalizeOptionalString(ref.url);
  const doi = normalizeDoi(ref.doi);
  if (url) {
    mapped.url = url;
  } else if (doi) {
    mapped.url = `https://doi.org/${doi}`;
  }
  if (ref.year !== null) {
    mapped.year = ref.year;
  }
  return mapped;
}

function mapScientificEvaluation(evalInput: StrictScientificEvaluation) {
  const mapped: {
    status: StrictScientificEvaluation['status'];
    verificationState: StrictScientificEvaluation['verificationState'];
    evidenceBasis: { en: string; es?: string };
    citations: Array<{ label: string; url?: string; year?: number }>;
    notes?: { en: string; es?: string };
  } = {
    status: evalInput.status,
    verificationState: evalInput.verificationState,
    evidenceBasis: mapLocalizedText(evalInput.evidenceBasis),
    citations: evalInput.citations.map(mapCitationRef),
  };
  if (evalInput.notes) {
    mapped.notes = mapLocalizedText(evalInput.notes);
  }
  return mapped;
}

function mapStoryWidget(widget: StrictStoryWidget) {
  const id = widget.id.trim();
  switch (widget.kind) {
    case 'scale_comparison': {
      const p = widget.scaleComparison;
      if (!p) {
        throw new Error(
          `Widget "${id}" has kind="scale_comparison" but scaleComparison payload is null.`
        );
      }
      return {
        id,
        kind: 'scale_comparison' as const,
        title: mapLocalizedText(p.title),
        metric: p.metric,
        subjectMin: p.subjectMin,
        subjectMax: p.subjectMax,
        unit: p.unit,
        referenceObjectKey: p.referenceObjectKey,
        analogyText: mapLocalizedText(p.analogyText),
        evidenceLevel: p.evidenceLevel,
        ...(p.note ? { note: mapLocalizedText(p.note) } : {}),
        ...(p.citations && p.citations.length > 0
          ? { citations: p.citations.map(mapCitationRef) }
          : {}),
      };
    }
    case 'range_meter': {
      const p = widget.rangeMeter;
      if (!p) {
        throw new Error(
          `Widget "${id}" has kind="range_meter" but rangeMeter payload is null.`
        );
      }
      return {
        id,
        kind: 'range_meter' as const,
        title: mapLocalizedText(p.title),
        unit: mapLocalizedText(p.unit),
        entries: p.entries.map((entry) => ({
          label: mapLocalizedText(entry.label),
          min: entry.min,
          max: entry.max,
          ...(entry.analogy ? { analogy: mapLocalizedText(entry.analogy) } : {}),
          ...(entry.sourceNote ? { sourceNote: mapLocalizedText(entry.sourceNote) } : {}),
          evidenceLevel: entry.evidenceLevel,
          ...(entry.highlight !== null ? { highlight: entry.highlight } : {}),
        })),
        ...(p.note ? { note: mapLocalizedText(p.note) } : {}),
      };
    }
    case 'growth_arc': {
      const p = widget.growthArc;
      if (!p) {
        throw new Error(
          `Widget "${id}" has kind="growth_arc" but growthArc payload is null.`
        );
      }
      return {
        id,
        kind: 'growth_arc' as const,
        title: mapLocalizedText(p.title),
        unitLabel: mapLocalizedText(p.unitLabel),
        stages: p.stages.map((stage) => ({
          label: mapLocalizedText(stage.label),
          ...(stage.ageLabel ? { ageLabel: mapLocalizedText(stage.ageLabel) } : {}),
          sizeLabel: mapLocalizedText(stage.sizeLabel),
          relativeScale: stage.relativeScale,
          ...(stage.uncertainZone !== null ? { uncertainZone: stage.uncertainZone } : {}),
          detail: mapLocalizedText(stage.detail),
          evidenceLevel: stage.evidenceLevel,
        })),
        ...(p.debateNote ? { debateNote: mapLocalizedText(p.debateNote) } : {}),
      };
    }
    case 'completeness_matrix': {
      const p = widget.completenessMatrix;
      if (!p) {
        throw new Error(
          `Widget "${id}" has kind="completeness_matrix" but completenessMatrix payload is null.`
        );
      }
      return {
        id,
        kind: 'completeness_matrix' as const,
        title: mapLocalizedText(p.title),
        ...(p.specimenLabel ? { specimenLabel: mapLocalizedText(p.specimenLabel) } : {}),
        zones: p.zones.map((z) => ({
          zone: z.zone,
          status: z.status,
          ...(z.note ? { note: mapLocalizedText(z.note) } : {}),
        })),
        ...(p.summaryNote ? { summaryNote: mapLocalizedText(p.summaryNote) } : {}),
      };
    }
    case 'reveal_card': {
      const p = widget.revealCard;
      if (!p) {
        throw new Error(
          `Widget "${id}" has kind="reveal_card" but revealCard payload is null.`
        );
      }
      return {
        id,
        kind: 'reveal_card' as const,
        mode: p.mode,
        prompt: mapLocalizedText(p.prompt),
        reveal: mapLocalizedText(p.reveal),
        ...(p.analogy ? { analogy: mapLocalizedText(p.analogy) } : {}),
        ...(p.evidenceLevel !== null ? { evidenceLevel: p.evidenceLevel } : {}),
        ...(p.citations && p.citations.length > 0
          ? { citations: p.citations.map(mapCitationRef) }
          : {}),
      };
    }
    case 'stat_callout': {
      const p = widget.statCallout;
      if (!p) {
        throw new Error(
          `Widget "${id}" has kind="stat_callout" but statCallout payload is null.`
        );
      }
      return {
        id,
        kind: 'stat_callout' as const,
        headline: mapLocalizedText(p.headline),
        subtext: mapLocalizedText(p.subtext),
        ...(p.evidenceLevel !== null ? { evidenceLevel: p.evidenceLevel } : {}),
      };
    }
  }
}

function mapStoryChapter(chapter: StrictStoryChapter) {
  const mediaId = normalizeOptionalString(chapter.mediaId);
  const base = {
    id: chapter.id.trim(),
    title: mapLocalizedText(chapter.title),
    ...(chapter.shortTitle ? { shortTitle: mapLocalizedText(chapter.shortTitle) } : {}),
    summary: mapLocalizedText(chapter.summary),
    claims: chapter.claims.map((claim) => ({
      text: mapLocalizedText(claim.text),
      evidenceLevel: claim.evidenceLevel,
      verificationState: claim.verificationState,
      citations: claim.citations.map(mapCitationRef),
    })),
    ...(mediaId ? { mediaId } : {}),
    ...(chapter.widgets && chapter.widgets.length > 0
      ? { widgets: chapter.widgets.map(mapStoryWidget) }
      : {}),
  };

  switch (chapter.kind) {
    case 'narrative': {
      const body = chapter.narrative?.body ?? chapter.summary;
      return {
        ...base,
        kind: 'narrative' as const,
        body: mapLocalizedText(body),
      };
    }
    case 'comparison': {
      if (!chapter.comparison) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="comparison" but comparison payload is null.`
        );
      }
      return {
        ...base,
        kind: 'comparison' as const,
        items: chapter.comparison.items.map((item) => ({
          label: mapLocalizedText(item.label),
          metric: mapLocalizedText(item.metric),
          detail: mapLocalizedText(item.detail),
          evidenceLevel: item.evidenceLevel,
        })),
      };
    }
    case 'evidence_breakdown': {
      if (!chapter.evidenceBreakdown) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="evidence_breakdown" but evidenceBreakdown payload is null.`
        );
      }
      return {
        ...base,
        kind: 'evidence_breakdown' as const,
        preservedElements: mapLocalizedText(chapter.evidenceBreakdown.preservedElements),
        inferredElements: mapLocalizedText(chapter.evidenceBreakdown.inferredElements),
        uncertainQuestions: mapLocalizedText(chapter.evidenceBreakdown.uncertainQuestions),
      };
    }
    case 'timeline_sequence': {
      if (!chapter.timelineSequence) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="timeline_sequence" but timelineSequence payload is null.`
        );
      }
      return {
        ...base,
        kind: 'timeline_sequence' as const,
        stages: chapter.timelineSequence.stages.map((stage) => ({
          label: mapLocalizedText(stage.label),
          detail: mapLocalizedText(stage.detail),
          evidenceLevel: stage.evidenceLevel,
        })),
      };
    }
    case 'ontogeny': {
      if (!chapter.ontogeny) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="ontogeny" but ontogeny payload is null.`
        );
      }
      return {
        ...base,
        kind: 'ontogeny' as const,
        stages: chapter.ontogeny.stages.map((stage) => ({
          stageName: mapLocalizedText(stage.stageName),
          estimatedSize: mapLocalizedText(stage.estimatedSize),
          notes: mapLocalizedText(stage.notes),
          evidenceLevel: stage.evidenceLevel,
        })),
      };
    }
    case 'biomechanics': {
      if (!chapter.biomechanics) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="biomechanics" but biomechanics payload is null.`
        );
      }
      return {
        ...base,
        kind: 'biomechanics' as const,
        measurements: chapter.biomechanics.measurements.map((m) => ({
          label: mapLocalizedText(m.label),
          value: mapLocalizedText(m.value),
          method: mapLocalizedText(m.method),
          evidenceLevel: m.evidenceLevel,
        })),
      };
    }
    case 'ecology': {
      if (!chapter.ecology) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="ecology" but ecology payload is null.`
        );
      }
      return {
        ...base,
        kind: 'ecology' as const,
        coexistingTaxaNote: mapLocalizedText(chapter.ecology.coexistingTaxaNote),
        linkedSpeciesSlugs: chapter.ecology.linkedSpeciesSlugs.map((s) => s.trim()),
      };
    }
    case 'fossil_evidence': {
      if (!chapter.fossilEvidence) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="fossil_evidence" but fossilEvidence payload is null.`
        );
      }
      return {
        ...base,
        kind: 'fossil_evidence' as const,
        recoveredSummary: mapLocalizedText(chapter.fossilEvidence.recoveredSummary),
        reconstructedSummary: mapLocalizedText(chapter.fossilEvidence.reconstructedSummary),
        specimenIds: chapter.fossilEvidence.specimenIds.map((s) => s.trim()),
      };
    }
    case 'adaptive_trait': {
      if (!chapter.adaptiveTrait) {
        throw new Error(
          `Chapter "${chapter.id}" has kind="adaptive_trait" but adaptiveTrait payload is null.`
        );
      }
      return {
        ...base,
        kind: 'adaptive_trait' as const,
        traitName: mapLocalizedText(chapter.adaptiveTrait.traitName),
        evolutionaryContext: mapLocalizedText(chapter.adaptiveTrait.evolutionaryContext),
      };
    }
  }
}

/**
 * Pure deterministic mapper converting an OpenAI-strict `StrictSynthesisDraft`
 * into a validated canonical `ResearchDraft` with computed `doiCoverage`
 * and preserved `specimenCoordinateProvenance`.
 */
export function mapStrictDraftToResearchDraft(
  strictDraft: StrictSynthesisDraft
): ResearchDraft {
  const validatedStrict = StrictSynthesisDraftSchema.parse(strictDraft);

  const citations: ResearchCitation[] = validatedStrict.citations.map((c) => {
    const mapped: ResearchCitation = {
      label: c.label.trim(),
    };
    const url = normalizeOptionalString(c.url);
    const doi = normalizeDoi(c.doi);
    if (url) {
      mapped.url = url;
    }
    if (doi) {
      mapped.doi = doi;
    }
    if (c.year !== null) {
      mapped.year = c.year;
    }
    return mapped;
  });

  const totalCitations = citations.length;
  const citationsWithDoi = citations.filter((c) => Boolean(c.doi)).length;
  const citationsWithNonDoiUrl = citations.filter((c) => !c.doi && Boolean(c.url)).length;
  const coverageRatio =
    totalCitations > 0 ? Number((citationsWithDoi / totalCitations).toFixed(4)) : 0;

  const heroMediaId = normalizeOptionalString(validatedStrict.summary.heroMediaId);
  const silhouetteMediaId = normalizeOptionalString(
    validatedStrict.summary.silhouetteMediaId
  );

  const specimenCoordinateProvenance = validatedStrict.specimens.map((spec) => ({
    specimenId: spec.id.trim(),
    coordinateProvenance: {
      basis: spec.coordinateProvenance.basis,
      sourceUrl: normalizeOptionalString(spec.coordinateProvenance.sourceUrl) ?? null,
      note: normalizeOptionalString(spec.coordinateProvenance.note) ?? null,
    },
  }));

  const candidate = {
    speciesSlug: validatedStrict.speciesSlug.trim(),
    targetSnapshotId: validatedStrict.targetSnapshotId.trim(),
    summary: {
      slug: validatedStrict.summary.slug.trim(),
      binomialName: validatedStrict.summary.binomialName.trim(),
      ...(validatedStrict.summary.commonLabel
        ? { commonLabel: mapLocalizedText(validatedStrict.summary.commonLabel) }
        : {}),
      ...(validatedStrict.summary.nameDetails
        ? {
            nameDetails: {
              pronunciation: mapLocalizedText(
                validatedStrict.summary.nameDetails.pronunciation
              ),
              meaning: mapLocalizedText(validatedStrict.summary.nameDetails.meaning),
              ...(validatedStrict.summary.nameDetails.etymologyNote
                ? {
                    etymologyNote: mapLocalizedText(
                      validatedStrict.summary.nameDetails.etymologyNote
                    ),
                  }
                : {}),
              citations: validatedStrict.summary.nameDetails.citations.map((cit) =>
                mapCitationRef(cit)
              ),
            },
          }
        : {}),
      cladeLabel: mapLocalizedText(validatedStrict.summary.cladeLabel),
      dietCategory: validatedStrict.summary.dietCategory,
      ageRangeMa: [
        validatedStrict.summary.ageRangeMa[0],
        validatedStrict.summary.ageRangeMa[1],
      ] as [number, number],
      regionSlugs: validatedStrict.summary.regionSlugs.map((r) => r.trim()),
      hook: mapLocalizedText(validatedStrict.summary.hook),
      ...(validatedStrict.summary.wowFact
        ? { wowFact: mapLocalizedText(validatedStrict.summary.wowFact) }
        : {}),
      ...(validatedStrict.summary.quickStats &&
      validatedStrict.summary.quickStats.length > 0
        ? {
            quickStats: validatedStrict.summary.quickStats.map((stat) => ({
              label: mapLocalizedText(stat.label),
              value: mapLocalizedText(stat.value),
              ...(stat.analogy ? { analogy: mapLocalizedText(stat.analogy) } : {}),
              evidenceLevel: stat.evidenceLevel,
            })),
          }
        : {}),
      distinguishingFeature: mapLocalizedText(
        validatedStrict.summary.distinguishingFeature
      ),
      ecologicalSummary: mapLocalizedText(validatedStrict.summary.ecologicalSummary),
      ...(heroMediaId ? { heroMediaId } : {}),
      ...(silhouetteMediaId ? { silhouetteMediaId } : {}),
      scientificEvaluation: mapScientificEvaluation(
        validatedStrict.summary.scientificEvaluation
      ),
    },
    story: {
      speciesSlug: validatedStrict.story.speciesSlug.trim(),
      subtitle: mapLocalizedText(validatedStrict.story.subtitle),
      overview: mapLocalizedText(validatedStrict.story.overview),
      ...(validatedStrict.story.heroWidgets &&
      validatedStrict.story.heroWidgets.length > 0
        ? {
            heroWidgets: validatedStrict.story.heroWidgets.map(mapStoryWidget),
          }
        : {}),
      chapters: validatedStrict.story.chapters.map(mapStoryChapter),
    },
    specimens: validatedStrict.specimens.map((spec) => {
      const nickname = normalizeOptionalString(spec.nickname);
      const mediaId = normalizeOptionalString(spec.mediaId);
      const hasCoords = spec.coordinatesLonLat !== null;
      if (spec.localityPrecision === 'unmapped' && hasCoords) {
        throw new Error(
          `Specimen "${spec.id}" has localityPrecision="unmapped" but provided non-null coordinates.`
        );
      }
      if (spec.localityPrecision !== 'unmapped' && !hasCoords) {
        throw new Error(
          `Specimen "${spec.id}" has localityPrecision="${spec.localityPrecision}" but coordinatesLonLat is null.`
        );
      }

      return {
        id: spec.id.trim(),
        catalogNumber: spec.catalogNumber.trim(),
        ...(nickname ? { nickname } : {}),
        speciesSlug: spec.speciesSlug.trim(),
        repository: spec.repository.trim(),
        localityLabel: mapLocalizedText(spec.localityLabel),
        formation: spec.formation.trim(),
        ageRangeMa: [spec.ageRangeMa[0], spec.ageRangeMa[1]] as [number, number],
        localityPrecision: spec.localityPrecision,
        ...(spec.coordinatesLonLat !== null
          ? {
              coordinatesLonLat: [
                spec.coordinatesLonLat[0],
                spec.coordinatesLonLat[1],
              ] as [number, number],
            }
          : {}),
        preservedMaterial: mapLocalizedText(spec.preservedMaterial),
        reconstructedNote: mapLocalizedText(spec.reconstructedNote),
        revealsNote: mapLocalizedText(spec.revealsNote),
        ...(mediaId ? { mediaId } : {}),
        scientificEvaluation: mapScientificEvaluation(spec.scientificEvaluation),
      };
    }),
    specimenCoordinateProvenance,
    citations,
    doiCoverage: {
      totalCitations,
      citationsWithDoi,
      citationsWithNonDoiUrl,
      coverageRatio,
    },
  };

  return ResearchDraftSchema.parse(candidate);
}
