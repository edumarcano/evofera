import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { assessGeoCompatibility } from './geo-compat';
import { redactSecrets } from './http-cache';
import { stripUnsafeText, wrapUntrustedEvidence } from './primary-fetch';
import {
  ingestSpeciesSources,
  type IngestSourcesBundle,
  type IngestSourcesOptions,
} from './sources';

export const DEFAULT_DOSSIERS_DIR = path.resolve(
  process.cwd(),
  '.cache',
  'research',
  'dossiers'
);

const SlugSchema = z.string().regex(/^[a-z0-9-]+$/);
const AgeRangeMaSchema = z
  .tuple([z.number().positive(), z.number().nonnegative()])
  .refine(([olderMa, youngerMa]) => olderMa >= youngerMa, {
    message: 'ageRangeMa must be ordered [olderMa, youngerMa] with olderMa >= youngerMa',
  });
const LonLatSchema = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);

export const DossierAgeStatsSchema = z.object({
  fullSpanMa: AgeRangeMaSchema,
  primaryWindowMa: AgeRangeMaSchema,
  outlierCount: z.number().int().nonnegative(),
});

export const DossierGeoCompatibilitySchema = z.object({
  status: z.enum(['compatible', 'incompatible', 'insufficient_evidence']),
  targetSnapshotId: SlugSchema,
  targetRegionSlug: SlugSchema,
  stratigraphicOverlap: z.boolean().nullable(),
  primaryWindowMa: AgeRangeMaSchema.nullable(),
  profileAgeRangeMa: AgeRangeMaSchema,
  matchedCountries: z.array(z.string()),
  unmatchedCountries: z.array(z.string()),
  matchedFormations: z.array(z.string()),
  paleoCoordMatchCount: z.number().int().nonnegative(),
  paleoCoordTotalCount: z.number().int().nonnegative(),
  paleoCoordMatchRatio: z.number().min(0).max(1).nullable(),
  occurrenceCount: z.number().int().nonnegative(),
  reasons: z.array(z.string().min(1)).min(1),
});

export const DossierOccurrenceLeadSchema = z.object({
  occurrenceId: z.string().min(1),
  collectionId: z.string().nullable(),
  taxonName: z.string().nullable(),
  formation: z.string().nullable(),
  country: z.string().nullable(),
  state: z.string().nullable(),
  county: z.string().nullable(),
  ageRangeMa: AgeRangeMaSchema.nullable(),
  coordsLonLat: LonLatSchema.nullable(),
  paleoCoordsLonLat: LonLatSchema.nullable(),
  ref: z.string().nullable(),
});

export const DossierSpecimenLeadSchema = z.object({
  specimenId: z.string().min(1),
  catalogNumber: z.string().min(1),
  repository: z.string().nullable(),
  formation: z.string().nullable(),
  country: z.string().nullable(),
  state: z.string().nullable(),
  ageRangeMa: AgeRangeMaSchema.nullable(),
  coordsLonLat: LonLatSchema.nullable(),
  paleoCoordsLonLat: LonLatSchema.nullable(),
  sourceUrl: z.string().url(),
});

export const DossierSourceEntrySchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  url: z.string().url(),
  doi: z.string().regex(/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/).optional(),
  year: z.number().int().min(1800).max(2100).optional(),
  provider: z.enum(['openalex', 'crossref', 'europepmc', 'explicit_url']),
  oaStatus: z.enum(['open', 'closed', 'unknown']),
  retrievedContentLevel: z.enum(['full_text', 'abstract', 'metadata_only']),
  pdfExtractionStatus: z.enum([
    'extracted_full_text',
    'partially_extracted',
    'scanned_image_only',
    'encrypted_or_corrupt',
    'fetch_blocked_or_paywalled',
    'not_applicable',
  ]),
  accessStatus: z.enum(['open_access', 'abstract_only', 'paywalled', 'metadata_only']),
  excerpt: z.string().min(1).max(1600),
  sha256: z.string().optional(),
});

export const DossierMediaCandidateSchema = z.object({
  source: z.enum(['wikimedia', 'phylopic']),
  title: z.string().min(1),
  url: z.string().url(),
  descriptionUrl: z.string().url().optional(),
  licenseShortName: z.string().min(1),
  licenseUrl: z.string().url().nullable(),
  attribution: z.string().min(1),
  mimeType: z.string().optional(),
});

export const SeedDossierSchema = z.object({
  speciesSlug: SlugSchema,
  binomialName: z.string().min(1),
  targetSnapshotId: SlugSchema,
  targetRegionSlug: SlugSchema,
  ageStats: DossierAgeStatsSchema.nullable(),
  geoCompatibility: DossierGeoCompatibilitySchema,
  occurrenceLeads: z.array(DossierOccurrenceLeadSchema),
  specimenLeads: z.array(DossierSpecimenLeadSchema),
  sources: z.array(DossierSourceEntrySchema),
  mediaCandidates: z.array(DossierMediaCandidateSchema),
  createdAt: z.string().datetime(),
});

export type SeedDossier = z.infer<typeof SeedDossierSchema>;

export interface TaxonDossierTarget {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
}

export interface BuildSeedDossierOptions extends IngestSourcesOptions {
  dossiersDir?: string;
  writeToDisk?: boolean;
  preIngested?: IngestSourcesBundle;
}

export interface BuildSeedDossierDiagnostics {
  openAccessCount: number;
  abstractOnlyCount: number;
  paywalledCount: number;
  metadataOnlyCount: number;
  rejectedLiteratureCount: number;
  rejectedMediaCount: number;
  pbdbOccurrenceCount: number;
  pbdbCollectionCount: number;
  pbdbSpecimenCount: number;
}

export interface BuildSeedDossierResult {
  dossier: SeedDossier;
  dossierPath: string | null;
  diagnostics: BuildSeedDossierDiagnostics;
}

export async function buildSeedDossier(
  target: TaxonDossierTarget,
  options: BuildSeedDossierOptions = {}
): Promise<BuildSeedDossierResult> {
  const maxExcerptChars = Math.min(options.maxExcerptChars ?? 1200, 1600);
  const extraSecrets = [
    ...(options.extraSecrets ?? []),
    options.literature?.apiKey,
    process.env.OPENALEX_API_KEY,
  ];

  const ingested =
    options.preIngested ??
    (await ingestSpeciesSources(target.binomialName, {
      ...options,
      maxExcerptChars,
      extraSecrets,
    }));

  const geoCompatibility = assessGeoCompatibility(
    ingested.pbdb,
    target.targetSnapshotId,
    target.targetRegionSlug
  );

  const sanitizedSources = ingested.sources.map((src) => {
    const cleanExcerpt = stripUnsafeText(redactSecrets(src.excerpt, extraSecrets));
    const boundedExcerpt =
      cleanExcerpt.length > maxExcerptChars
        ? `${cleanExcerpt.slice(0, maxExcerptChars - 3).trimEnd()}...`
        : cleanExcerpt;

    return {
      ...src,
      title: stripUnsafeText(redactSecrets(src.title, extraSecrets)),
      url: redactSecrets(src.url, extraSecrets),
      excerpt: boundedExcerpt || `Metadata record for ${src.title}.`,
    };
  });

  const dossier = SeedDossierSchema.parse({
    speciesSlug: target.speciesSlug,
    binomialName: target.binomialName,
    targetSnapshotId: target.targetSnapshotId,
    targetRegionSlug: target.targetRegionSlug,
    ageStats: ingested.pbdb.ageStats,
    geoCompatibility,
    occurrenceLeads: ingested.pbdb.occurrenceLeads,
    specimenLeads: ingested.pbdb.specimenLeads,
    sources: sanitizedSources,
    mediaCandidates: ingested.mediaCandidates,
    createdAt: new Date().toISOString(),
  });

  let dossierPath: string | null = null;
  if (options.writeToDisk !== false) {
    const dossiersDir = options.dossiersDir ?? DEFAULT_DOSSIERS_DIR;
    dossierPath = path.join(dossiersDir, `${target.speciesSlug}.seed.json`);
    fs.mkdirSync(path.dirname(dossierPath), { recursive: true });
    fs.writeFileSync(dossierPath, `${JSON.stringify(dossier, null, 2)}\n`, 'utf8');
  }

  const diagnostics: BuildSeedDossierDiagnostics = {
    openAccessCount: dossier.sources.filter((s) => s.accessStatus === 'open_access').length,
    abstractOnlyCount: dossier.sources.filter((s) => s.accessStatus === 'abstract_only').length,
    paywalledCount: dossier.sources.filter((s) => s.accessStatus === 'paywalled').length,
    metadataOnlyCount: dossier.sources.filter((s) => s.accessStatus === 'metadata_only').length,
    rejectedLiteratureCount: ingested.rejectedLiterature.length,
    rejectedMediaCount: ingested.rejectedMediaCount,
    pbdbOccurrenceCount: ingested.pbdb.occurrenceCount,
    pbdbCollectionCount: ingested.pbdb.collectionCount,
    pbdbSpecimenCount: ingested.pbdb.specimenLeads.length,
  };

  return {
    dossier,
    dossierPath,
    diagnostics,
  };
}

export function formatDossierEvidenceBlocks(dossier: SeedDossier): string[] {
  return dossier.sources.map((src) =>
    wrapUntrustedEvidence(src.id, src.sha256 ?? 'metadata', src.excerpt)
  );
}
