import { z } from 'zod';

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

export const AgeRangeMaSchema = z
  .tuple([z.number().positive(), z.number().nonnegative()])
  .refine(([olderMa, youngerMa]) => olderMa >= youngerMa, {
    message: 'ageRangeMa must be ordered [olderMa, youngerMa] with olderMa >= youngerMa',
  });

export const LonLatSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export const OaStatusSchema = z.enum(['open', 'closed', 'unknown']);

export const RetrievedContentLevelSchema = z.enum([
  'full_text',
  'abstract',
  'metadata_only',
]);

export const PdfExtractionStatusSchema = z.enum([
  'extracted_full_text',
  'partially_extracted',
  'scanned_image_only',
  'encrypted_or_corrupt',
  'fetch_blocked_or_paywalled',
  'not_applicable',
]);

export const AccessStatusSchema = z.enum([
  'open_access',
  'abstract_only',
  'paywalled',
  'metadata_only',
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
  stratigraphicOverlap: z.boolean().nullable().optional(),
  unmatchedCountries: z.array(z.string().min(1)).optional(),
  paleoCoordMatchCount: z.number().int().nonnegative().optional(),
  paleoCoordTotalCount: z.number().int().nonnegative().optional(),
  paleoCoordMatchRatio: z.number().min(0).max(1).nullable().optional(),
  occurrenceCount: z.number().int().nonnegative().optional(),
  reasons: z.array(z.string().min(1)).optional(),
});

export const OccurrenceLeadSchema = z.object({
  id: z.string().min(1),
  collectionNo: z.string().min(1).nullable(),
  localityName: z.string().min(1),
  country: z.string().min(1).nullable(),
  formation: z.string().min(1).nullable(),
  ageRangeMa: AgeRangeMaSchema.nullable(),
  coordinatesLonLat: LonLatSchema.nullable(),
  paleoLonLat: LonLatSchema.nullable(),
  sourceUrl: HttpUrlSchema,
  notes: z.string().min(1).nullable(),
});

export const SpecimenLeadSchema = z.object({
  specimenId: z.string().min(1).optional(),
  catalogNumber: z.string().min(1),
  repository: z.string().min(1).nullable(),
  locality: z.string().min(1),
  formation: z.string().min(1).nullable(),
  ageRangeMa: AgeRangeMaSchema.nullable(),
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
  authors: z.array(z.string().min(1)).optional(),
  citationLabel: z.string().min(1).optional(),
  provider: z.enum(['openalex', 'crossref', 'europepmc', 'explicit_url']).optional(),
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
  licenseUrl: HttpUrlSchema.nullable(),
  kind: z.enum([
    'paleoart',
    'fossil_photo',
    'skeletal_diagram',
    'map_layer',
    'landscape',
    'silhouette',
  ]),
  isConceptIllustration: z.boolean(),
  taxonomicScope: z.enum(['species', 'genus']).default('species'),
  notes: z.string().min(1).nullable(),
});

export const ProviderDiagnosticSchema = z.object({
  provider: z.string().min(1),
  status: z.enum(['ok', 'error', 'empty']),
  message: z.string().min(1).optional(),
  resultCount: z.number().int().nonnegative().optional(),
});

export const SeedDossierSchema = z.object({
  speciesSlug: SlugSchema,
  binomialName: z.string().min(1),
  targetSnapshotId: SlugSchema,
  targetRegionSlug: SlugSchema,
  ageRangeMa: AgeRangeMaSchema.nullable(),
  ageStats: DossierAgeStatsSchema.nullable(),
  geoCompatibility: GeoCompatibilitySchema,
  formations: z.array(z.string().min(1)),
  occurrenceLeads: z.array(OccurrenceLeadSchema),
  specimenLeads: z.array(SpecimenLeadSchema),
  sources: z.array(SeedSourceEntrySchema).min(1),
  mediaCandidates: z.array(MediaCandidateSchema),
  providerDiagnostics: z.array(ProviderDiagnosticSchema).optional(),
  generatedAt: z.string().min(1).optional(),
  notes: z.string().min(1).optional(),
});

export type MediaCandidate = z.input<typeof MediaCandidateSchema>;
export type SeedDossier = Omit<z.infer<typeof SeedDossierSchema>, 'mediaCandidates'> & {
  mediaCandidates: MediaCandidate[];
};
export type SeedSourceEntry = z.infer<typeof SeedSourceEntrySchema>;
export type OccurrenceLead = z.infer<typeof OccurrenceLeadSchema>;
export type SpecimenLead = z.infer<typeof SpecimenLeadSchema>;
export type ProviderDiagnostic = z.infer<typeof ProviderDiagnosticSchema>;
