import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as SchemasModule from '../schemas';
import type * as SourcesModule from './sources';

const require = createRequire(import.meta.url);
const schemas = require('../schemas.ts') as typeof SchemasModule;
const sources = require('./sources.ts') as typeof SourcesModule;

const { SeedDossierSchema } = schemas;
const {
  fetchCrossrefWorks,
  fetchOpenAlexWorks,
  fetchPbdbData,
  normalizeDoi,
  searchPhylopicImages,
  searchWikimediaCommons,
} = sources;

export type SeedDossier = SchemasModule.SeedDossier;
export type SourceFetchOptions = SourcesModule.SourceFetchOptions;
export type MediaCandidate = SourcesModule.MediaCandidate;

export const DEFAULT_DOSSIERS_DIR = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'dossiers');

export interface TaxonIngestTarget {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
}

export interface PersistentSourceInput {
  title: string;
  url: string;
  doi?: string;
  year?: number;
  accessStatus?: 'open_access' | 'paywalled' | 'abstract_only';
  excerpt?: string;
}

export interface BuildSeedDossierOptions extends SourceFetchOptions {
  dossiersDir?: string;
  fallbackAgeRangeMa?: [number, number];
  fallbackFormations?: string[];
  additionalSources?: PersistentSourceInput[];
}

export interface SeedDossierDiagnostics {
  provenance: 'unverified_api_seed';
  fullTextAvailableCount: number;
  abstractOnlyCount: number;
  paywalledCount: number;
  doiCoverageRate: number;
  mediaCandidates: MediaCandidate[];
  rejectedMediaCount: number;
  pbdbOccurrenceCount: number;
  pbdbCollectionCount: number;
  pbdbSpecimenCount: number;
}

export interface BuildSeedDossierResult {
  dossier: SeedDossier;
  diagnostics: SeedDossierDiagnostics;
  dossierPath: string;
}

function toSlug(input: string, fallback: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug.length > 0 ? slug : fallback;
}

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function normalizeYear(year: number | null | undefined): number | undefined {
  if (typeof year !== 'number' || !Number.isInteger(year)) return undefined;
  if (year < 1800 || year > 2100) return undefined;
  return year;
}

export async function buildSeedDossier(
  taxon: TaxonIngestTarget,
  options: BuildSeedDossierOptions = {}
): Promise<BuildSeedDossierResult> {
  const [pbdb, openAlexWorks, crossrefWorks, wikimediaResult, phylopicResult] = await Promise.all([
    fetchPbdbData(taxon.binomialName, options),
    fetchOpenAlexWorks(taxon.binomialName, options),
    fetchCrossrefWorks(taxon.binomialName, options),
    searchWikimediaCommons(taxon.binomialName, options).catch(() => ({
      candidates: [],
      rejectedCount: 0,
    })),
    searchPhylopicImages(taxon.binomialName, options).catch(() => ({
      candidates: [],
      rejectedCount: 0,
    })),
  ]);

  let ageRangeMa: [number, number] | null = null;
  if (pbdb.maxMa !== null && pbdb.minMa !== null && pbdb.maxMa > 0 && pbdb.minMa >= 0) {
    const olderMa = Math.max(pbdb.maxMa, pbdb.minMa);
    const youngerMa = Math.min(pbdb.maxMa, pbdb.minMa);
    ageRangeMa = [olderMa, youngerMa];
  } else if (options.fallbackAgeRangeMa) {
    ageRangeMa = options.fallbackAgeRangeMa;
  }

  if (!ageRangeMa) {
    throw new Error(
      `PBDB returned no valid age range for ${taxon.binomialName} and no fallbackAgeRangeMa was provided.`
    );
  }

  const formations =
    pbdb.formations.length > 0
      ? pbdb.formations
      : options.fallbackFormations && options.fallbackFormations.length > 0
        ? options.fallbackFormations
        : ['Unrecorded formation (PBDB returned no formation names)'];

  type CandidateSource = {
    title: string;
    url: string;
    doi?: string;
    year?: number;
    accessStatus: 'open_access' | 'paywalled' | 'abstract_only';
    excerpt: string;
    fullTextAvailable: boolean;
  };

  const sourceMap = new Map<string, CandidateSource>();

  const addOrMergeSource = (entry: CandidateSource): void => {
    if (!isValidHttpUrl(entry.url)) return;
    const key = entry.doi ? `doi:${entry.doi.toLowerCase()}` : `url:${entry.url.toLowerCase()}`;
    const existing = sourceMap.get(key);
    if (!existing) {
      sourceMap.set(key, entry);
      return;
    }
    // Prefer richer accessStatus / full-text excerpt if merging OpenAlex + Crossref
    const rank = { open_access: 3, abstract_only: 2, paywalled: 1 } as const;
    if (rank[entry.accessStatus] > rank[existing.accessStatus]) {
      sourceMap.set(key, {
        ...existing,
        ...entry,
        doi: entry.doi ?? existing.doi,
        year: entry.year ?? existing.year,
      });
    } else {
      sourceMap.set(key, {
        ...existing,
        doi: existing.doi ?? entry.doi,
        year: existing.year ?? entry.year,
      });
    }
  };

  for (const work of openAlexWorks) {
    addOrMergeSource({
      title: work.title,
      url: work.url,
      doi: work.doi ?? undefined,
      year: normalizeYear(work.publicationYear),
      accessStatus: work.accessStatus,
      excerpt: work.excerpt,
      fullTextAvailable: work.fullTextAvailable,
    });
  }

  for (const cr of crossrefWorks) {
    addOrMergeSource({
      title: cr.title,
      url: cr.url,
      doi: cr.doi ?? undefined,
      year: normalizeYear(cr.year),
      accessStatus: 'abstract_only',
      excerpt: cr.journal
        ? `Crossref bibliographic record (${cr.journal}${cr.year ? `, ${cr.year}` : ''}): ${cr.title}.`
        : `Crossref bibliographic record: ${cr.title}.`,
      fullTextAvailable: false,
    });
  }

  for (const extra of options.additionalSources ?? []) {
    const doi = normalizeDoi(extra.doi) ?? undefined;
    const accessStatus = extra.accessStatus ?? 'open_access';
    addOrMergeSource({
      title: extra.title,
      url: extra.url,
      doi,
      year: normalizeYear(extra.year),
      accessStatus,
      excerpt: extra.excerpt?.trim() || `Persistent primary source: ${extra.title}.`,
      fullTextAvailable: accessStatus === 'open_access',
    });
  }

  const mergedSources = Array.from(sourceMap.values());
  if (mergedSources.length === 0) {
    throw new Error(`No valid bibliographic or persistent primary sources found for ${taxon.binomialName}.`);
  }

  const usedIds = new Set<string>();
  const schemaSources = mergedSources.map((src, idx) => {
    const baseId = toSlug(src.title, `source-${idx + 1}`);
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId.slice(0, 56)}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    return {
      id,
      title: src.title,
      url: src.url,
      ...(src.doi ? { doi: src.doi } : {}),
      ...(src.year !== undefined ? { year: src.year } : {}),
      accessStatus: src.accessStatus,
      excerpt: src.excerpt,
    };
  });

  const mediaCandidates: MediaCandidate[] = [
    ...wikimediaResult.candidates,
    ...phylopicResult.candidates,
  ];
  const rejectedMediaCount = wikimediaResult.rejectedCount + phylopicResult.rejectedCount;

  const fullTextAvailableCount = mergedSources.filter((s) => s.fullTextAvailable).length;
  const abstractOnlyCount = mergedSources.filter((s) => s.accessStatus === 'abstract_only').length;
  const paywalledCount = mergedSources.filter((s) => s.accessStatus === 'paywalled').length;
  const sourcesWithDoi = schemaSources.filter((s) => Boolean(s.doi)).length;
  const doiCoverageRate =
    schemaSources.length > 0 ? Number((sourcesWithDoi / schemaSources.length).toFixed(4)) : 0;

  const notes = [
    `provenance=unverified_api_seed`,
    `pbdbOccurrences=${pbdb.occurrenceCount}`,
    `pbdbCollections=${pbdb.collectionCount}`,
    `pbdbSpecimens=${pbdb.specimenCount}`,
    `fullText=${fullTextAvailableCount}`,
    `abstractOnly=${abstractOnlyCount}`,
    `paywalled=${paywalledCount}`,
    `doiCoverageRate=${doiCoverageRate}`,
    `mediaCandidates=${mediaCandidates.length}`,
  ].join('; ');

  const dossier = SeedDossierSchema.parse({
    speciesSlug: taxon.speciesSlug,
    binomialName: taxon.binomialName,
    targetSnapshotId: taxon.targetSnapshotId,
    targetRegionSlug: taxon.targetRegionSlug,
    ageRangeMa,
    formations,
    sources: schemaSources,
    notes,
  });

  const dossiersDir = options.dossiersDir ?? DEFAULT_DOSSIERS_DIR;
  const dossierPath = path.join(dossiersDir, `${taxon.speciesSlug}.seed.json`);
  fs.mkdirSync(path.dirname(dossierPath), { recursive: true });
  fs.writeFileSync(dossierPath, `${JSON.stringify(dossier, null, 2)}\n`, 'utf8');

  const diagnostics: SeedDossierDiagnostics = {
    provenance: 'unverified_api_seed',
    fullTextAvailableCount,
    abstractOnlyCount,
    paywalledCount,
    doiCoverageRate,
    mediaCandidates,
    rejectedMediaCount,
    pbdbOccurrenceCount: pbdb.occurrenceCount,
    pbdbCollectionCount: pbdb.collectionCount,
    pbdbSpecimenCount: pbdb.specimenCount,
  };

  return {
    dossier,
    diagnostics,
    dossierPath,
  };
}
