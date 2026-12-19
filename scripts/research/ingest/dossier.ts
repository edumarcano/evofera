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
import { formatAuthorCitationLabel } from './literature';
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
    return `https://paleobiodb.org/data1.2/occs/single.json?id=${occurrenceId}&show=coords,loc,strat,ages,ref`;
  }
  if (collectionId && /^\d+$/.test(collectionId)) {
    return `https://paleobiodb.org/data1.2/colls/single.json?id=${collectionId}&show=loc,paleoloc,strat,ages,ref`;
  }
  return 'https://paleobiodb.org/';
}

const MAX_AGGREGATE_EXCERPT_CHARS = 28_000;

function enforceAggregateExcerptBudget(sources: SeedSourceEntry[], maxTotalChars: number): SeedSourceEntry[] {
  const totalChars = sources.reduce((sum, src) => sum + src.excerpt.length, 0);
  if (totalChars <= maxTotalChars || sources.length === 0) {
    return sources;
  }

  const ratio = maxTotalChars / totalChars;
  const scaled = sources.map((src) => {
    const targetLen = Math.max(80, Math.floor(src.excerpt.length * ratio));
    if (src.excerpt.length <= targetLen) return src;
    return {
      ...src,
      excerpt: `${src.excerpt.slice(0, Math.max(0, targetLen - 3)).trimEnd()}...`,
    };
  });

  let runningTotal = scaled.reduce((sum, src) => sum + src.excerpt.length, 0);
  for (let i = scaled.length - 1; i >= 0 && runningTotal > maxTotalChars; i -= 1) {
    const excess = runningTotal - maxTotalChars;
    const current = scaled[i].excerpt;
    const minKeep = Math.min(current.length, 20);
    const reducible = current.length - minKeep;
    if (reducible <= 0) continue;
    const trimBy = Math.min(excess, reducible);
    const newLen = current.length - trimBy;
    scaled[i] = {
      ...scaled[i],
      excerpt:
        newLen > 3
          ? `${current.slice(0, newLen - 3).trimEnd()}...`
          : current.slice(0, newLen),
    };
    runningTotal -= current.length - scaled[i].excerpt.length;
  }

  return scaled;
}

export async function buildSeedDossier(
  target: TaxonDossierTarget,
  options: BuildSeedDossierOptions = {}
): Promise<BuildSeedDossierResult> {
  const fullTextMaxChars = options.maxExcerptChars ?? 2800;
  const abstractMaxChars = Math.min(options.maxExcerptChars ?? 1600, 1600);
  const extraSecrets = [
    ...(options.extraSecrets ?? []),
    options.literature?.apiKey,
    process.env.OPENALEX_API_KEY,
  ];

  const ingested =
    options.preIngested ??
    (await ingestSpeciesSources(target.binomialName, {
      ...options,
      maxExcerptChars: options.maxExcerptChars,
      extraSecrets,
    }));

  const geoAssessment = assessGeoCompatibility(
    ingested.pbdb,
    target.targetSnapshotId,
    target.targetRegionSlug
  );

  const rawSanitizedSources: SeedSourceEntry[] = ingested.sources.map((src) => {
    const cleanTitle = stripUnsafeText(redactSecrets(src.title, extraSecrets));
    const cleanExcerpt = stripUnsafeText(redactSecrets(src.excerpt, extraSecrets));
    const perSourceMax =
      src.retrievedContentLevel === 'full_text' ? fullTextMaxChars : abstractMaxChars;
    const boundedExcerpt =
      cleanExcerpt.length > perSourceMax
        ? `${cleanExcerpt.slice(0, Math.max(0, perSourceMax - 3)).trimEnd()}...`
        : cleanExcerpt;

    const authors = src.authors
      ?.map((a) => stripUnsafeText(redactSecrets(a, extraSecrets)).trim())
      .filter(Boolean);
    const citationLabel = formatAuthorCitationLabel(authors, src.year);

    return {
      id: src.id,
      title: cleanTitle,
      url: redactSecrets(src.url, extraSecrets),
      ...(src.doi ? { doi: src.doi } : {}),
      ...(src.year !== undefined ? { year: src.year } : {}),
      ...(authors && authors.length > 0 ? { authors } : {}),
      ...(citationLabel ? { citationLabel } : {}),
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

  const sanitizedSources = enforceAggregateExcerptBudget(
    rawSanitizedSources,
    MAX_AGGREGATE_EXCERPT_CHARS
  );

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
      preservedMaterial: spec.preservedMaterial ?? null,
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
    kind: mc.kind,
    isConceptIllustration: mc.isConceptIllustration,
    taxonomicScope: mc.taxonomicScope ?? 'species',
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
    ...(ingested.providerDiagnostics && ingested.providerDiagnostics.length > 0
      ? { providerDiagnostics: ingested.providerDiagnostics }
      : {}),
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
  return dossier.sources.map((src) => {
    const headerParts: string[] = [];
    if (src.citationLabel) {
      headerParts.push(`Citation: ${src.citationLabel}`);
    }
    if (src.authors && src.authors.length > 0) {
      headerParts.push(`Authors: ${src.authors.join(', ')}`);
    }
    if (src.year !== undefined) {
      headerParts.push(`Year: ${src.year}`);
    }
    const body =
      headerParts.length > 0 ? `[${headerParts.join(' | ')}]\n${src.excerpt}` : src.excerpt;
    return wrapUntrustedEvidence(src.id, src.contentSha256 ?? 'metadata', body);
  });
}
