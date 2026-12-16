import fs from 'node:fs';
import path from 'node:path';
import {
  SeedDossierSchema,
  type MediaCandidate as CanonicalMediaCandidate,
  type OccurrenceLead as CanonicalOccurrenceLead,
  type SeedDossier,
  type SeedSourceEntry,
  type SpecimenLead as CanonicalSpecimenLead,
} from '../schemas/dossier';
import { assessGeoCompatibility } from './geo-compat';
import { redactSecrets } from './http-cache';
import { stripUnsafeText, wrapUntrustedEvidence } from './primary-fetch';
import {
  ingestSpeciesSources,
  type IngestSourcesBundle,
  type IngestSourcesOptions,
} from './sources';

export { SeedDossierSchema, type SeedDossier };

export const DEFAULT_DOSSIERS_DIR = path.resolve(
  process.cwd(),
  '.cache',
  'research',
  'dossiers'
);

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

function toMediaSlug(input: string, usedIds: Set<string>, fallback: string): string {
  const base =
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || fallback;
  let id = base;
  let suffix = 2;
  while (usedIds.has(id)) {
    id = `${base.slice(0, 56)}-${suffix}`;
    suffix += 1;
  }
  usedIds.add(id);
  return id;
}

function buildOccurrenceUrl(occurrenceId: string, collectionId: string | null): string {
  if (/^\d+$/.test(occurrenceId)) {
    return `https://paleobiodb.org/classic/basicOccurrenceSearch?occurrence_no=${occurrenceId}`;
  }
  if (collectionId && /^\d+$/.test(collectionId)) {
    return `https://paleobiodb.org/classic/basicCollectionSearch?collection_no=${collectionId}`;
  }
  return 'https://paleobiodb.org/';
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

  const geoAssessment = assessGeoCompatibility(
    ingested.pbdb,
    target.targetSnapshotId,
    target.targetRegionSlug
  );

  const sanitizedSources: SeedSourceEntry[] = ingested.sources.map((src) => {
    const cleanTitle = stripUnsafeText(redactSecrets(src.title, extraSecrets));
    const cleanExcerpt = stripUnsafeText(redactSecrets(src.excerpt, extraSecrets));
    const boundedExcerpt =
      cleanExcerpt.length > maxExcerptChars
        ? `${cleanExcerpt.slice(0, maxExcerptChars - 3).trimEnd()}...`
        : cleanExcerpt;

    return {
      id: src.id,
      title: cleanTitle,
      url: redactSecrets(src.url, extraSecrets),
      ...(src.doi ? { doi: src.doi } : {}),
      ...(src.year !== undefined ? { year: src.year } : {}),
      provider: src.provider,
      oaStatus: src.oaStatus,
      retrievedContentLevel: src.retrievedContentLevel,
      pdfExtractionStatus: src.pdfExtractionStatus,
      accessStatus: src.accessStatus,
      contentSha256: src.sha256 ?? null,
      extractedCharCount: src.extractedCharCount,
      excerpt: boundedExcerpt || `Metadata record for ${cleanTitle}.`,
    };
  });

  const occurrenceLeads: CanonicalOccurrenceLead[] = ingested.pbdb.occurrenceLeads.map((occ) => {
    const localityParts = [occ.county, occ.state, occ.country, occ.formation].filter(
      (part): part is string => Boolean(part && part.trim().length > 0)
    );
    const localityName =
      localityParts.length > 0
        ? localityParts.join(', ')
        : occ.taxonName ?? `PBDB occurrence ${occ.occurrenceId}`;
    return {
      id: occ.occurrenceId,
      collectionNo: occ.collectionId,
      localityName,
      country: occ.country,
      formation: occ.formation,
      ageRangeMa: occ.ageRangeMa,
      coordinatesLonLat: occ.coordsLonLat,
      paleoLonLat: occ.paleoCoordsLonLat,
      sourceUrl: buildOccurrenceUrl(occ.occurrenceId, occ.collectionId),
      notes: occ.ref,
    };
  });

  const specimenLeads: CanonicalSpecimenLead[] = ingested.pbdb.specimenLeads.map((spec) => {
    const localityParts = [spec.state, spec.country].filter(
      (part): part is string => Boolean(part && part.trim().length > 0)
    );
    const locality =
      localityParts.length > 0
        ? localityParts.join(', ')
        : spec.formation ?? 'Unspecified PBDB locality';
    return {
      specimenId: spec.specimenId,
      catalogNumber: spec.catalogNumber,
      repository: spec.repository,
      locality,
      formation: spec.formation,
      ageRangeMa: spec.ageRangeMa,
      coordinatesLonLat: spec.coordsLonLat,
      coordinateProvenance:
        spec.coordsLonLat !== null
          ? {
              basis: 'pbdb_verified',
              sourceUrl: spec.sourceUrl,
              note: 'Coordinates reported by Paleobiology Database specimen/occurrence record.',
            }
          : {
              basis: 'unavailable',
              sourceUrl: null,
              note: 'No coordinates reported in PBDB specimen record.',
            },
      sourceUrl: spec.sourceUrl,
      preservedMaterial: null,
    };
  });

  const usedMediaIds = new Set<string>();
  const mediaCandidates: CanonicalMediaCandidate[] = ingested.mediaCandidates.map((mc, idx) => ({
    id: toMediaSlug(`${mc.source}-${mc.title}`, usedMediaIds, `media-${idx + 1}`),
    title: stripUnsafeText(mc.title),
    url: mc.url,
    sourceName: mc.source === 'wikimedia' ? 'Wikimedia Commons' : 'PhyloPic',
    creator: stripUnsafeText(mc.attribution),
    license: mc.licenseShortName,
    licenseUrl: mc.licenseUrl,
    kind: mc.source === 'phylopic' ? 'silhouette' : 'fossil_photo',
    isConceptIllustration: false,
    notes: mc.descriptionUrl ?? null,
  }));

  const dossier = SeedDossierSchema.parse({
    speciesSlug: target.speciesSlug,
    binomialName: target.binomialName,
    targetSnapshotId: target.targetSnapshotId,
    targetRegionSlug: target.targetRegionSlug,
    ageRangeMa: ingested.pbdb.ageStats?.primaryWindowMa ?? null,
    ageStats: ingested.pbdb.ageStats,
    geoCompatibility: {
      status: geoAssessment.status,
      matchedCountries: geoAssessment.matchedCountries,
      matchedFormations: geoAssessment.matchedFormations,
      paleoWithinBounds:
        geoAssessment.paleoCoordTotalCount > 0
          ? geoAssessment.paleoCoordMatchCount > 0
          : null,
      reason: geoAssessment.reasons.join(' '),
      stratigraphicOverlap: geoAssessment.stratigraphicOverlap,
      unmatchedCountries: geoAssessment.unmatchedCountries,
      paleoCoordMatchCount: geoAssessment.paleoCoordMatchCount,
      paleoCoordTotalCount: geoAssessment.paleoCoordTotalCount,
      paleoCoordMatchRatio: geoAssessment.paleoCoordMatchRatio,
      occurrenceCount: geoAssessment.occurrenceCount,
      reasons: geoAssessment.reasons,
    },
    formations: ingested.pbdb.formations,
    occurrenceLeads,
    specimenLeads,
    sources: sanitizedSources,
    mediaCandidates,
    generatedAt: new Date().toISOString(),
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
    wrapUntrustedEvidence(src.id, src.contentSha256 ?? 'metadata', src.excerpt)
  );
}
