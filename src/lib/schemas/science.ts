import { z } from 'zod';

export const LocaleCodeSchema = z.enum(['en', 'es']);
export type LocaleCode = z.infer<typeof LocaleCodeSchema>;

export const LocalizedTextSchema = z.object({
  en: z.string().min(1),
  es: z.string().min(1).optional(),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const EvidenceLevelSchema = z.enum([
  'observed',
  'inferred',
  'uncertain',
  'model_reconstruction',
]);
export type EvidenceLevel = z.infer<typeof EvidenceLevelSchema>;

export const VerificationStateSchema = z.enum([
  'verified',
  'provisional',
  'placeholder',
]);
export type VerificationState = z.infer<typeof VerificationStateSchema>;

function rejectPlaceholderObserved(
  status: EvidenceLevel,
  verificationState: VerificationState,
  ctx: z.RefinementCtx,
  path: (string | number)[]
): void {
  if (verificationState === 'placeholder' && status === 'observed') {
    ctx.addIssue({
      code: 'custom',
      message: 'Placeholder records cannot claim observed scientific status.',
      path,
    });
  }
}

const HttpUrlOrRelPathSchema = z
  .string()
  .min(1)
  .refine(
    (val) => val.startsWith('/') || val.startsWith('https://') || val.startsWith('http://'),
    { message: 'Expected an absolute HTTP(S) URL or root-relative asset path' }
  );

export const LegalRightsSchema = z.object({
  license: z.string().min(1),
  licenseUrl: z.string().url(),
  creator: z.string().min(1),
  sourceUrl: z.string().url(),
  attributionRequired: z.boolean(),
  attributionText: LocalizedTextSchema,
  derivativesPermitted: z.boolean(),
  rightsNotes: LocalizedTextSchema.optional(),
});
export type LegalRights = z.infer<typeof LegalRightsSchema>;

export const CitationRefSchema = z.object({
  label: z.string().min(1),
  url: z.string().url().optional(),
  year: z.number().int().min(1800).max(2100).optional(),
});
export type CitationRef = z.infer<typeof CitationRefSchema>;

export const ScientificEvaluationSchema = z
  .object({
    status: EvidenceLevelSchema,
    verificationState: VerificationStateSchema,
    evidenceBasis: LocalizedTextSchema,
    citations: z.array(CitationRefSchema).min(1),
    notes: LocalizedTextSchema.optional(),
  })
  .superRefine((val, ctx) => {
    rejectPlaceholderObserved(val.status, val.verificationState, ctx, ['status']);
  });
export type ScientificEvaluation = z.infer<typeof ScientificEvaluationSchema>;

export const MediaAssetKindSchema = z.enum([
  'paleoart',
  'fossil_photo',
  'skeletal_diagram',
  'landscape',
  'silhouette',
  'map_layer',
  'motion',
]);

export const MediaAssetRecordSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: MediaAssetKindSchema,
    src: HttpUrlOrRelPathSchema,
    alt: LocalizedTextSchema,
    aspectHint: z.enum(['landscape', 'portrait', 'square']).optional(),
    caption: LocalizedTextSchema.optional(),
    // The scene's rights apply to the adaptation. Keep the source license intact.
    paleoartSource: z.object({
      src: HttpUrlOrRelPathSchema,
      alt: LocalizedTextSchema,
      artist: z.string().min(1),
      title: z.string().min(1),
      license: z.string().min(1),
      licenseUrl: z.string().url(),
      previousUrl: z.string().url().optional(),
      styleSourceUrl: z.string().url().optional(),
    }).optional(),
    isConceptIllustration: z.boolean(),
    legalRights: LegalRightsSchema,
    scientificEvaluation: ScientificEvaluationSchema,
  })
  .superRefine((val, ctx) => {
    if (!val.isConceptIllustration) return;
    if (val.scientificEvaluation.verificationState === 'verified') {
      ctx.addIssue({
        code: 'custom',
        message: 'Temporary or unverified concept illustrations cannot be marked verified.',
        path: ['scientificEvaluation', 'verificationState'],
      });
    }
    if (val.scientificEvaluation.status === 'observed') {
      ctx.addIssue({
        code: 'custom',
        message: 'Concept illustrations cannot claim observed scientific status.',
        path: ['scientificEvaluation', 'status'],
      });
    }
  });
export type MediaAssetRecord = z.infer<typeof MediaAssetRecordSchema>;

export const DatasetLicenseRecordSchema = z.object({
  id: z.string().min(1),
  title: LocalizedTextSchema,
  creators: z.string().min(1),
  year: z.number().int().min(1900).max(2100),
  citation: z.string().min(1),
  sourceUrl: z.string().url(),
  legalRights: z.object({
    license: z.string().min(1),
    licenseUrl: z.string().url(),
    attributionRequired: z.boolean(),
    derivativesPermitted: z.boolean(),
  }),
  scientificEvaluation: z
    .object({
      status: EvidenceLevelSchema,
      verificationState: VerificationStateSchema,
      modelName: z.string().min(1),
      resolution: z.string().min(1),
      notes: LocalizedTextSchema,
    })
    .superRefine((val, ctx) => {
      rejectPlaceholderObserved(val.status, val.verificationState, ctx, ['status']);
    }),
});
export type DatasetLicenseRecord = z.infer<typeof DatasetLicenseRecordSchema>;

export const CartographicLabelSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['landmass', 'ocean']),
  text: LocalizedTextSchema,
  paleoLonLat: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  minZoom: z.number().optional(),
});
export type CartographicLabel = z.infer<typeof CartographicLabelSchema>;

export const PaleoSnapshotSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: LocalizedTextSchema,
  eraLabel: LocalizedTextSchema,
  plateModelName: z.string().min(1),
  plateModelAgeMa: z.number().positive(),
  stratigraphicAgeNote: LocalizedTextSchema,
  intendedCollectionWindow: LocalizedTextSchema,
  projectionCode: z.literal('EPSG:8857'),
  tileUrlTemplate: z.string().min(1),
  overlaysPath: z.string().min(1),
  manifestPath: z.string().min(1),
  limitations: z.array(LocalizedTextSchema).min(1),
  datasets: z.array(DatasetLicenseRecordSchema).min(1),
  labels: z.array(CartographicLabelSchema).min(1),
});
export type PaleoSnapshotRecord = z.infer<typeof PaleoSnapshotSchema>;

const AgeRangeMaSchema = z
  .tuple([z.number().positive(), z.number().nonnegative()])
  .refine(([olderMa, youngerMa]) => olderMa >= youngerMa, {
    message: 'ageRangeMa must be ordered [olderMa, youngerMa] with olderMa >= youngerMa',
  });

export const AncientRegionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  snapshotId: z.string().regex(/^[a-z0-9-]+$/),
  name: LocalizedTextSchema,
  paleoLandmass: LocalizedTextSchema,
  ageRangeMa: AgeRangeMaSchema,
  hook: LocalizedTextSchema,
  ecologicalSummary: LocalizedTextSchema,
  environmentTags: z.array(LocalizedTextSchema).min(1),
  mapReconstructionLabel: LocalizedTextSchema,
  fossilWindowLabel: LocalizedTextSchema,
  caveat: LocalizedTextSchema,
  markerPaleoLonLat: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  focusBoundsPaleoLonLat: z.tuple([
    z.number().min(-180).max(180),
    z.number().min(-90).max(90),
    z.number().min(-180).max(180),
    z.number().min(-90).max(90),
  ]),
  featuredSpeciesSlugs: z.array(z.string().regex(/^[a-z0-9-]+$/)),
});
export type AncientRegionRecord = z.infer<typeof AncientRegionSchema>;

export const ReferenceObjectKeySchema = z.enum([
  'house_cat',
  'adult_human',
  'compact_car',
  'pickup_truck',
  'city_bus',
]);
export type ReferenceObjectKey = z.infer<typeof ReferenceObjectKeySchema>;

export const QuickStatSchema = z.object({
  label: LocalizedTextSchema,
  value: LocalizedTextSchema,
  analogy: LocalizedTextSchema.optional(),
  evidenceLevel: EvidenceLevelSchema,
});
export type QuickStat = z.infer<typeof QuickStatSchema>;

export const SkeletalZoneSchema = z.enum([
  'skull',
  'jaw_teeth',
  'neck',
  'trunk_back',
  'tail',
  'forelimbs',
  'hindlimbs',
  'armor_integument',
]);
export type SkeletalZone = z.infer<typeof SkeletalZoneSchema>;

/**
 * Extensible discriminated union for typed, data-driven story visuals rendered by
 * deterministic React/SVG components rather than LLM-drawn anatomical SVGs.
 */
export const StoryWidgetSchema = z.discriminatedUnion('kind', [
  z
    .object({
      id: z.string().regex(/^[a-z0-9-]+$/),
      kind: z.literal('scale_comparison'),
      title: LocalizedTextSchema,
      metric: z.enum(['length_m', 'height_m', 'mass_kg']),
      subjectMin: z.number().positive(),
      subjectMax: z.number().positive(),
      unit: z.enum(['m', 'kg']),
      referenceObjectKey: ReferenceObjectKeySchema,
      analogyText: LocalizedTextSchema,
      evidenceLevel: EvidenceLevelSchema,
      note: LocalizedTextSchema.optional(),
      citations: z.array(CitationRefSchema).optional(),
    })
    .refine((v) => v.subjectMax >= v.subjectMin, {
      message: 'subjectMax must be greater than or equal to subjectMin',
      path: ['subjectMax'],
    })
    .refine(
      (v) => (v.metric === 'mass_kg' ? v.unit === 'kg' : v.unit === 'm'),
      {
        message: 'scale_comparison unit must match metric (mass_kg -> kg, length_m/height_m -> m)',
        path: ['unit'],
      }
    ),
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: z.literal('range_meter'),
    title: LocalizedTextSchema,
    unit: LocalizedTextSchema,
    entries: z
      .array(
        z
          .object({
            label: LocalizedTextSchema,
            min: z.number().nonnegative(),
            max: z.number().nonnegative(),
            analogy: LocalizedTextSchema.optional(),
            sourceNote: LocalizedTextSchema.optional(),
            evidenceLevel: EvidenceLevelSchema,
            highlight: z.boolean().optional(),
          })
          .refine((e) => e.max >= e.min, {
            message: 'range_meter entry max must be greater than or equal to min',
            path: ['max'],
          })
      )
      .min(1),
    note: LocalizedTextSchema.optional(),
  }),
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: z.literal('growth_arc'),
    title: LocalizedTextSchema,
    unitLabel: LocalizedTextSchema,
    stages: z
      .array(
        z.object({
          label: LocalizedTextSchema,
          ageLabel: LocalizedTextSchema.optional(),
          sizeLabel: LocalizedTextSchema,
          relativeScale: z.number().min(0.05).max(1),
          uncertainZone: z.boolean().optional(),
          detail: LocalizedTextSchema,
          evidenceLevel: EvidenceLevelSchema,
        })
      )
      .min(2),
    debateNote: LocalizedTextSchema.optional(),
  }),
  z
    .object({
      id: z.string().regex(/^[a-z0-9-]+$/),
      kind: z.literal('completeness_matrix'),
      title: LocalizedTextSchema,
      specimenLabel: LocalizedTextSchema.optional(),
      zones: z
        .array(
          z.object({
            zone: SkeletalZoneSchema,
            status: z.enum(['recovered', 'partial', 'missing', 'unknown']),
            note: LocalizedTextSchema.optional(),
          })
        )
        .min(3),
      summaryNote: LocalizedTextSchema.optional(),
    })
    .refine(
      (v) => new Set(v.zones.map((z) => z.zone)).size === v.zones.length,
      {
        message: 'completeness_matrix zones must be unique',
        path: ['zones'],
      }
    ),
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: z.literal('reveal_card'),
    mode: z.enum(['question', 'fun_fact', 'closer_look', 'bonus_note']),
    prompt: LocalizedTextSchema,
    reveal: LocalizedTextSchema,
    analogy: LocalizedTextSchema.optional(),
    evidenceLevel: EvidenceLevelSchema.optional(),
    citations: z.array(CitationRefSchema).optional(),
  }),
  z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    kind: z.literal('stat_callout'),
    headline: LocalizedTextSchema,
    subtext: LocalizedTextSchema,
    evidenceLevel: EvidenceLevelSchema.optional(),
  }),
]);
export type StoryWidget = z.infer<typeof StoryWidgetSchema>;

export const SpeciesNameDetailsSchema = z.object({
  pronunciation: LocalizedTextSchema,
  meaning: LocalizedTextSchema,
  etymologyNote: LocalizedTextSchema.optional(),
  citations: z.array(CitationRefSchema).min(1),
});
export type SpeciesNameDetails = z.infer<typeof SpeciesNameDetailsSchema>;

export const SpeciesCollectionSummarySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  binomialName: z.string().min(1),
  commonLabel: LocalizedTextSchema.optional(),
  nameDetails: SpeciesNameDetailsSchema.optional(),
  cladeLabel: LocalizedTextSchema,
  dietCategory: z.enum(['carnivore', 'herbivore', 'omnivore', 'unknown']),
  ageRangeMa: AgeRangeMaSchema,
  regionSlugs: z.array(z.string().regex(/^[a-z0-9-]+$/)).min(1),
  hook: LocalizedTextSchema,
  wowFact: LocalizedTextSchema.optional(),
  quickStats: z.array(QuickStatSchema).max(3).optional(),
  distinguishingFeature: LocalizedTextSchema,
  ecologicalSummary: LocalizedTextSchema,
  heroMediaId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  silhouetteMediaId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  scientificEvaluation: ScientificEvaluationSchema,
});
export type SpeciesCollectionSummary = z.infer<typeof SpeciesCollectionSummarySchema>;

export const StoryClaimSchema = z
  .object({
    text: LocalizedTextSchema,
    evidenceLevel: EvidenceLevelSchema,
    verificationState: VerificationStateSchema,
    citations: z.array(CitationRefSchema).min(1),
  })
  .superRefine((val, ctx) => {
    rejectPlaceholderObserved(val.evidenceLevel, val.verificationState, ctx, ['evidenceLevel']);
  });

const BaseChapterFields = {
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: LocalizedTextSchema,
  shortTitle: LocalizedTextSchema.optional(),
  summary: LocalizedTextSchema,
  claims: z.array(StoryClaimSchema).min(1),
  mediaId: z.string().regex(/^[a-z0-9-]+$/).optional(),
  widgets: z.array(StoryWidgetSchema).optional(),
};

/**
 * Supports both general-purpose storytelling layouts and specialized paleobiology
 * modules so stories adapt to each species rather than locking one rigid template.
 */
export const StoryChapterSchema = z.discriminatedUnion('kind', [
  z.object({
    ...BaseChapterFields,
    kind: z.literal('narrative'),
    body: LocalizedTextSchema,
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('comparison'),
    items: z
      .array(
        z.object({
          label: LocalizedTextSchema,
          metric: LocalizedTextSchema,
          detail: LocalizedTextSchema,
          evidenceLevel: EvidenceLevelSchema,
        })
      )
      .min(2),
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('evidence_breakdown'),
    preservedElements: LocalizedTextSchema,
    inferredElements: LocalizedTextSchema,
    uncertainQuestions: LocalizedTextSchema,
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('timeline_sequence'),
    stages: z
      .array(
        z.object({
          label: LocalizedTextSchema,
          detail: LocalizedTextSchema,
          evidenceLevel: EvidenceLevelSchema,
        })
      )
      .min(2),
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('ontogeny'),
    stages: z
      .array(
        z.object({
          stageName: LocalizedTextSchema,
          estimatedSize: LocalizedTextSchema,
          notes: LocalizedTextSchema,
          evidenceLevel: EvidenceLevelSchema,
        })
      )
      .min(2),
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('biomechanics'),
    measurements: z
      .array(
        z.object({
          label: LocalizedTextSchema,
          value: LocalizedTextSchema,
          method: LocalizedTextSchema,
          evidenceLevel: EvidenceLevelSchema,
        })
      )
      .min(1),
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('ecology'),
    coexistingTaxaNote: LocalizedTextSchema,
    linkedSpeciesSlugs: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('fossil_evidence'),
    recoveredSummary: LocalizedTextSchema,
    reconstructedSummary: LocalizedTextSchema,
    specimenIds: z.array(z.string().min(1)),
  }),
  z.object({
    ...BaseChapterFields,
    kind: z.literal('adaptive_trait'),
    traitName: LocalizedTextSchema,
    evolutionaryContext: LocalizedTextSchema,
  }),
]);
export type StoryChapter = z.infer<typeof StoryChapterSchema>;

export const SpeciesStoryRecordSchema = z.object({
  speciesSlug: z.string().regex(/^[a-z0-9-]+$/),
  subtitle: LocalizedTextSchema,
  overview: LocalizedTextSchema,
  heroWidgets: z.array(StoryWidgetSchema).optional(),
  chapters: z.array(StoryChapterSchema).min(1),
});
export type SpeciesStoryRecord = z.infer<typeof SpeciesStoryRecordSchema>;

export const FossilSpecimenSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    catalogNumber: z.string().min(1),
    nickname: z.string().min(1).optional(),
    speciesSlug: z.string().regex(/^[a-z0-9-]+$/),
    repository: z.string().min(1),
    localityLabel: LocalizedTextSchema,
    formation: z.string().min(1),
    ageRangeMa: AgeRangeMaSchema,
    localityPrecision: z.enum(['county', 'formation', 'verified_site', 'unmapped']),
    coordinatesLonLat: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
    preservedMaterial: LocalizedTextSchema,
    reconstructedNote: LocalizedTextSchema,
    revealsNote: LocalizedTextSchema,
    mediaId: z.string().regex(/^[a-z0-9-]+$/).optional(),
    scientificEvaluation: ScientificEvaluationSchema,
  })
  .superRefine((val, ctx) => {
    if ((val.localityPrecision === 'unmapped') !== (val.coordinatesLonLat === undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'Only unmapped specimens must omit coordinates.',
        path: ['coordinatesLonLat'],
      });
    }
    if (
      val.localityPrecision === 'verified_site' &&
      val.scientificEvaluation.citations.every((c) => !c.url)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'verified_site specimen pins require at least one source URL.',
        path: ['scientificEvaluation', 'citations'],
      });
    }
  });
export type FossilSpecimenRecord = z.infer<typeof FossilSpecimenSchema>;

export const SpeciesBundleSchema = z.object({
  schemaVersion: z.literal(1),
  speciesSlug: SpeciesCollectionSummarySchema.shape.slug,
  targetSnapshotId: PaleoSnapshotSchema.shape.id,
  targetRegionSlug: AncientRegionSchema.shape.slug,
  verifiedSourceDigest: z.string().min(1),
  localizedBundleDigest: z.string().min(1),
  verificationVerdict: z.enum(['pass', 'pass_with_caveats']),
  locale: z.literal('en+es'),
  summary: SpeciesCollectionSummarySchema,
  story: SpeciesStoryRecordSchema,
  specimens: z.array(FossilSpecimenSchema),
  mediaAssets: z.array(MediaAssetRecordSchema),
  evidenceDir: z.string().min(1),
});
export type SpeciesBundle = z.infer<typeof SpeciesBundleSchema>;

export function ageRangesOverlap(
  a: readonly [number, number],
  b: readonly [number, number]
): boolean {
  const [aOld, aYoung] = a;
  const [bOld, bYoung] = b;
  return Math.max(aYoung, bYoung) <= Math.min(aOld, bOld);
}
