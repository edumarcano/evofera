import { z } from 'zod';

export const StrictQuickStatLocalizationSchema = z.object({
  label: z.string(),
  value: z.string(),
  analogy: z.string().nullable(),
});

export const StrictStoryWidgetLocalizationSchema = z.object({
  id: z.string(),
  scaleComparison: z
    .object({
      title: z.string(),
      analogyText: z.string(),
      note: z.string().nullable(),
    })
    .nullable(),
  rangeMeter: z
    .object({
      title: z.string(),
      unit: z.string(),
      entries: z.array(
        z.object({
          label: z.string(),
          analogy: z.string().nullable(),
          sourceNote: z.string().nullable(),
        })
      ),
      note: z.string().nullable(),
    })
    .nullable(),
  growthArc: z
    .object({
      title: z.string(),
      unitLabel: z.string(),
      stages: z.array(
        z.object({
          label: z.string(),
          ageLabel: z.string().nullable(),
          sizeLabel: z.string(),
          detail: z.string(),
        })
      ),
      debateNote: z.string().nullable(),
    })
    .nullable(),
  completenessMatrix: z
    .object({
      title: z.string(),
      specimenLabel: z.string().nullable(),
      zones: z.array(
        z.object({
          note: z.string().nullable(),
        })
      ),
      summaryNote: z.string().nullable(),
    })
    .nullable(),
  revealCard: z
    .object({
      prompt: z.string(),
      reveal: z.string(),
      analogy: z.string().nullable(),
    })
    .nullable(),
  statCallout: z
    .object({
      headline: z.string(),
      subtext: z.string(),
    })
    .nullable(),
});

export const StrictChapterLocalizationSchema = z.object({
  id: z.string(),
  title: z.string(),
  shortTitle: z.string().nullable(),
  summary: z.string(),
  claims: z.array(z.string()),
  widgets: z.array(StrictStoryWidgetLocalizationSchema).nullable(),
  body: z.string().nullable(),
  items: z
    .array(
      z.object({
        label: z.string(),
        metric: z.string(),
        detail: z.string(),
      })
    )
    .nullable(),
  preservedElements: z.string().nullable(),
  inferredElements: z.string().nullable(),
  uncertainQuestions: z.string().nullable(),
  timelineStages: z
    .array(
      z.object({
        label: z.string(),
        detail: z.string(),
      })
    )
    .nullable(),
  ontogenyStages: z
    .array(
      z.object({
        stageName: z.string(),
        estimatedSize: z.string(),
        notes: z.string(),
      })
    )
    .nullable(),
  measurements: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        method: z.string(),
      })
    )
    .nullable(),
  coexistingTaxaNote: z.string().nullable(),
  recoveredSummary: z.string().nullable(),
  reconstructedSummary: z.string().nullable(),
  traitName: z.string().nullable(),
  evolutionaryContext: z.string().nullable(),
});

export const StrictSpecimenLocalizationSchema = z.object({
  id: z.string(),
  localityLabel: z.string(),
  preservedMaterial: z.string(),
  reconstructedNote: z.string(),
  revealsNote: z.string(),
  scientificEvaluationEvidenceBasis: z.string(),
  scientificEvaluationNotes: z.string().nullable(),
});

export const StrictMediaAssetLocalizationSchema = z.object({
  id: z.string(),
  alt: z.string(),
  caption: z.string().nullable(),
  attributionText: z.string(),
  rightsNotes: z.string().nullable(),
  scientificEvaluationEvidenceBasis: z.string(),
  scientificEvaluationNotes: z.string().nullable(),
});

export const StrictNameDetailsLocalizationSchema = z.object({
  pronunciation: z.string(),
  meaning: z.string(),
  etymologyNote: z.string().nullable(),
});

export const StrictSpanishLocalizationSchema = z.object({
  speciesSlug: z.string(),
  summary: z.object({
    commonLabel: z.string().nullable(),
    nameDetails: StrictNameDetailsLocalizationSchema.nullable(),
    cladeLabel: z.string(),
    hook: z.string(),
    wowFact: z.string().nullable(),
    quickStats: z.array(StrictQuickStatLocalizationSchema).nullable(),
    distinguishingFeature: z.string(),
    ecologicalSummary: z.string(),
    scientificEvaluationEvidenceBasis: z.string(),
    scientificEvaluationNotes: z.string().nullable(),
  }),
  story: z.object({
    subtitle: z.string(),
    overview: z.string(),
    heroWidgets: z.array(StrictStoryWidgetLocalizationSchema).nullable(),
    chapters: z.array(StrictChapterLocalizationSchema),
  }),
  specimens: z.array(StrictSpecimenLocalizationSchema),
  mediaAssets: z.array(StrictMediaAssetLocalizationSchema),
});

export type StrictQuickStatLocalization = z.infer<
  typeof StrictQuickStatLocalizationSchema
>;
export type StrictStoryWidgetLocalization = z.infer<
  typeof StrictStoryWidgetLocalizationSchema
>;
export type StrictChapterLocalization = z.infer<typeof StrictChapterLocalizationSchema>;
export type StrictSpecimenLocalization = z.infer<typeof StrictSpecimenLocalizationSchema>;
export type StrictMediaAssetLocalization = z.infer<
  typeof StrictMediaAssetLocalizationSchema
>;
export type StrictSpanishLocalization = z.infer<
  typeof StrictSpanishLocalizationSchema
>;
