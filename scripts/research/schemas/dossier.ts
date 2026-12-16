import { z } from 'zod';

const SlugSchema = z.string().regex(/^[a-z0-9-]+$/);

const HttpUrlSchema = z
  .string()
  .url()
  .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
    message: 'Expected an HTTP(S) URL',
  });

const DoiSchema = z.string().regex(/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/, {
  message: 'Expected a valid DOI (e.g. 10.1038/nature12345)',
});

export const AgeRangeMaSchema = z
  .tuple([z.number().positive(), z.number().nonnegative()])
  .refine(([olderMa, youngerMa]) => olderMa >= youngerMa, {
    message: 'ageRangeMa must be ordered [olderMa, youngerMa] with olderMa >= youngerMa',
  });

export const LonLatSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export const OaStatusSchema = z.enum([
  'gold',
  'green',
  'hybrid',
  'bronze',
  'closed',
  'unknown',
]);

export const RetrievedContentLevelSchema = z.enum([
  'full_text',
  'abstract_only',
  'metadata_only',
  'unavailable',
]);

export const PdfExtractionStatusSchema = z.enum([
  'not_attempted',
  'extracted',
  'failed',
  'paywalled',
  'skipped',
]);

export const AccessStatusSchema = z.enum([
  'open_access',
  'paywalled',
  'abstract_only',
  'unavailable',
]);

export const GeoCompatibilityStatusSchema = z.enum([
  'compatible',
  'incompatible',
  'insufficient_evidence',
]);

export const CoordinateProvenanceSchema = z.object({
  basis: z.enum([
    'source_reported',
    'pbdb_verified',
    'gazetteer_centroid',
    'unavailable',
  ]),
  sourceUrl: HttpUrlSchema.nullable(),
  note: z.string().min(1).nullable(),
});

export const DossierAgeStatsSchema = z.object({
  fullSpanMa: AgeRangeMaSchema,
  primaryWindowMa: AgeRangeMaSchema,
  outlierCount: z.number().int().nonnegative(),
});

export const GeoCompatibilitySchema = z.object({
  status: GeoCompatibilityStatusSchema,
  matchedCountries: z.array(z.string().min(1)),
  matchedFormations: z.array(z.string().min(1)),
  paleoWithinBounds: z.boolean().nullable(),
  reason: z.string().min(1),
});

export const OccurrenceLeadSchema = z.object({
  id: z.string().min(1),
  collectionNo: z.string().min(1).nullable(),
  localityName: z.string().min(1),
  country: z.string().min(1).nullable(),
  formation: z.string().min(1).nullable(),
  ageRangeMa: AgeRangeMaSchema,
  coordinatesLonLat: LonLatSchema.nullable(),
  paleoLonLat: LonLatSchema.nullable(),
  sourceUrl: HttpUrlSchema,
  notes: z.string().min(1).nullable(),
});

export const SpecimenLeadSchema = z.object({
  catalogNumber: z.string().min(1),
  repository: z.string().min(1),
  locality: z.string().min(1),
  formation: z.string().min(1),
  ageRangeMa: AgeRangeMaSchema,
  coordinatesLonLat: LonLatSchema.nullable(),
  coordinateProvenance: CoordinateProvenanceSchema,
  sourceUrl: HttpUrlSchema,
  preservedMaterial: z.string().min(1).nullable(),
});

export const SeedSourceEntrySchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  url: HttpUrlSchema,
  doi: DoiSchema.optional(),
  year: z.number().int().min(1800).max(2100).optional(),
  oaStatus: OaStatusSchema,
  retrievedContentLevel: RetrievedContentLevelSchema,
  pdfExtractionStatus: PdfExtractionStatusSchema,
  accessStatus: AccessStatusSchema,
  contentSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
  extractedCharCount: z.number().int().nonnegative(),
  excerpt: z.string(),
});

export const MediaCandidateSchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  url: HttpUrlSchema,
  sourceName: z.string().min(1),
  creator: z.string().min(1),
  license: z.string().min(1),
  licenseUrl: HttpUrlSchema,
  kind: z.enum([
    'paleoart',
    'fossil_photo',
    'skeletal_diagram',
    'landscape',
    'silhouette',
  ]),
  isConceptIllustration: z.boolean(),
  notes: z.string().min(1).nullable(),
});

export const SeedDossierSchema = z.object({
  speciesSlug: SlugSchema,
  binomialName: z.string().min(1),
  targetSnapshotId: SlugSchema,
  targetRegionSlug: SlugSchema,
  ageRangeMa: AgeRangeMaSchema,
  ageStats: DossierAgeStatsSchema,
  geoCompatibility: GeoCompatibilitySchema,
  formations: z.array(z.string().min(1)),
  occurrenceLeads: z.array(OccurrenceLeadSchema),
  specimenLeads: z.array(SpecimenLeadSchema),
  sources: z.array(SeedSourceEntrySchema).min(1),
  mediaCandidates: z.array(MediaCandidateSchema),
  generatedAt: z.string().min(1).optional(),
  notes: z.string().min(1).optional(),
});

export type SeedDossier = z.infer<typeof SeedDossierSchema>;
export type SeedSourceEntry = z.infer<typeof SeedSourceEntrySchema>;
export type OccurrenceLead = z.infer<typeof OccurrenceLeadSchema>;
export type SpecimenLead = z.infer<typeof SpecimenLeadSchema>;
export type MediaCandidate = z.infer<typeof MediaCandidateSchema>;
