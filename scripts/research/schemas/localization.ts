import { z } from 'zod';

export const StrictChapterLocalizationSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  claims: z.array(z.string()),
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
  scientificEvaluationNotes: z.string().nullable(),
});

export const StrictMediaAssetLocalizationSchema = z.object({
  id: z.string(),
  alt: z.string(),
  caption: z.string().nullable(),
  scientificEvaluationNotes: z.string().nullable(),
});

export const StrictSpanishLocalizationSchema = z.object({
  speciesSlug: z.string(),
  summary: z.object({
    commonLabel: z.string().nullable(),
    cladeLabel: z.string(),
    hook: z.string(),
    distinguishingFeature: z.string(),
    ecologicalSummary: z.string(),
    scientificEvaluationNotes: z.string().nullable(),
  }),
  story: z.object({
    subtitle: z.string(),
    overview: z.string(),
    chapters: z.array(StrictChapterLocalizationSchema),
  }),
  specimens: z.array(StrictSpecimenLocalizationSchema),
  mediaAssets: z.array(StrictMediaAssetLocalizationSchema),
});

export type StrictChapterLocalization = z.infer<typeof StrictChapterLocalizationSchema>;
export type StrictSpecimenLocalization = z.infer<typeof StrictSpecimenLocalizationSchema>;
export type StrictMediaAssetLocalization = z.infer<
  typeof StrictMediaAssetLocalizationSchema
>;
export type StrictSpanishLocalization = z.infer<
  typeof StrictSpanishLocalizationSchema
>;
