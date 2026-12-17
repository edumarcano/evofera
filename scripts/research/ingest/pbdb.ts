import {
  asNonEmptyString,
  asNumber,
  fetchWithCacheAndRetry,
  type HttpCacheOptions,
} from './http-cache';

export interface PbdbAgeStats {
  fullSpanMa: [number, number];
  primaryWindowMa: [number, number];
  outlierCount: number;
}

export interface PbdbOccurrenceLead {
  occurrenceId: string;
  collectionId: string | null;
  taxonName: string | null;
  formation: string | null;
  country: string | null;
  state: string | null;
  county: string | null;
  ageRangeMa: [number, number] | null;
  coordsLonLat: [number, number] | null;
  paleoCoordsLonLat: [number, number] | null;
  ref: string | null;
}

export interface PbdbSpecimenLead {
  specimenId: string;
  catalogNumber: string;
  repository: string | null;
  formation: string | null;
  country: string | null;
  state: string | null;
  ageRangeMa: [number, number] | null;
  coordsLonLat: [number, number] | null;
  paleoCoordsLonLat: [number, number] | null;
  sourceUrl: string;
  preservedMaterial: string | null;
}

export interface PbdbCollectionSummary {
  collectionId: string;
  name: string | null;
  formation: string | null;
  country: string | null;
  state: string | null;
  county: string | null;
  ageRangeMa: [number, number] | null;
  coordsLonLat: [number, number] | null;
  paleoCoordsLonLat: [number, number] | null;
  ref: string | null;
}

export interface PbdbIngestResult {
  binomialName: string;
  taxonName: string | null;
  taxonId: string | null;
  rank: string | null;
  attribution: string | null;
  ageStats: PbdbAgeStats | null;
  formations: string[];
  countries: string[];
  states: string[];
  occurrenceCount: number;
  collectionCount: number;
  specimenCount: number;
  occurrenceLeads: PbdbOccurrenceLead[];
  specimenLeads: PbdbSpecimenLead[];
  collections: PbdbCollectionSummary[];
}

export interface PbdbFetchOptions extends HttpCacheOptions {
  maxLeads?: number;
}

function roundMa(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function normalizeId(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return String(Math.trunc(raw));
  }
  const str = asNonEmptyString(raw);
  if (!str) return null;
  return str.replace(/^[a-z]+:/i, '');
}

function parseCoords(lngRaw: unknown, latRaw: unknown): [number, number] | null {
  const lon = asNumber(lngRaw);
  const lat = asNumber(latRaw);
  if (lon === null || lat === null) return null;
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) return null;
  return [roundMa(lon), roundMa(lat)];
}

function parseAgeRange(maxRaw: unknown, minRaw: unknown): [number, number] | null {
  const maxMa = asNumber(maxRaw);
  const minMa = asNumber(minRaw);
  if (maxMa === null || minMa === null) return null;
  if (maxMa <= 0 || minMa < 0) return null;
  const older = roundMa(Math.max(maxMa, minMa));
  const younger = roundMa(Math.min(maxMa, minMa));
  return [older, younger];
}

function quantile(sortedValues: number[], q: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const pos = (sortedValues.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const lower = sortedValues[base];
  const upper = sortedValues[base + 1] ?? lower;
  return lower + rest * (upper - lower);
}

/**
 * Computes full stratigraphic span vs. primary clustered age window using Tukey IQR
 * fencing on occurrence midpoints so isolated outlier occurrences do not inflate the
 * primary stratigraphic window.
 */
export function computePbdbAgeStats(
  occurrenceAges: ReadonlyArray<readonly [number, number]>,
  taxonFallbackAge: readonly [number, number] | null = null
): PbdbAgeStats | null {
  const valid = occurrenceAges
    .map(([a, b]) => [Math.max(a, b), Math.min(a, b)] as [number, number])
    .filter(([older, younger]) => older > 0 && younger >= 0);

  if (valid.length === 0) {
    if (!taxonFallbackAge) return null;
    const span: [number, number] = [
      roundMa(Math.max(taxonFallbackAge[0], taxonFallbackAge[1])),
      roundMa(Math.min(taxonFallbackAge[0], taxonFallbackAge[1])),
    ];
    return {
      fullSpanMa: span,
      primaryWindowMa: span,
      outlierCount: 0,
    };
  }

  const fullSpanMa: [number, number] = [
    roundMa(Math.max(...valid.map(([older]) => older))),
    roundMa(Math.min(...valid.map(([, younger]) => younger))),
  ];

  if (valid.length < 3) {
    return {
      fullSpanMa,
      primaryWindowMa: fullSpanMa,
      outlierCount: 0,
    };
  }

  const withMidpoints = valid.map((range) => ({
    range,
    mid: (range[0] + range[1]) / 2,
  }));
  const sortedMids = withMidpoints.map((item) => item.mid).sort((a, b) => a - b);

  const q1 = quantile(sortedMids, 0.25);
  const q3 = quantile(sortedMids, 0.75);
  const iqr = q3 - q1;
  // Use a minimum spread floor of 2.0 Ma so tight single-stage clusters tolerate minor stage rounding.
  const effectiveIqr = Math.max(iqr, 2.0);
  const lowerFence = q1 - 1.5 * effectiveIqr;
  const upperFence = q3 + 1.5 * effectiveIqr;

  const inliers = withMidpoints.filter(
    (item) => item.mid >= lowerFence && item.mid <= upperFence
  );

  if (inliers.length === 0) {
    return {
      fullSpanMa,
      primaryWindowMa: fullSpanMa,
      outlierCount: 0,
    };
  }

  const primaryWindowMa: [number, number] = [
    roundMa(Math.max(...inliers.map((item) => item.range[0]))),
    roundMa(Math.min(...inliers.map((item) => item.range[1]))),
  ];

  return {
    fullSpanMa,
    primaryWindowMa,
    outlierCount: valid.length - inliers.length,
  };
}

function buildPbdbSpecimenUrl(specimenId: string | null, collectionId: string | null): string {
  if (specimenId && /^\d+$/.test(specimenId)) {
    return `https://paleobiodb.org/data1.2/specs/single.json?id=${specimenId}&show=coords,loc,strat,ages,ref,attr`;
  }
  if (collectionId && /^\d+$/.test(collectionId)) {
    return `https://paleobiodb.org/data1.2/colls/single.json?id=${collectionId}&show=loc,paleoloc,strat,ages,ref`;
  }
  return 'https://paleobiodb.org/';
}

export async function fetchPbdbData(
  binomialName: string,
  options: PbdbFetchOptions = {}
): Promise<PbdbIngestResult> {
  const encoded = encodeURIComponent(binomialName);
  const taxaUrl = `https://paleobiodb.org/data1.2/taxa/list.json?name=${encoded}&show=attr,app,size`;
  const occsUrl = `https://paleobiodb.org/data1.2/occs/list.json?base_name=${encoded}&show=coords,loc,strat,ages,ref,geo,paleoloc&pgm=scotese`;
  const specsUrl = `https://paleobiodb.org/data1.2/specs/list.json?base_name=${encoded}&show=coords,loc,strat,ages,ref,attr`;
  const collsUrl = `https://paleobiodb.org/data1.2/colls/list.json?base_name=${encoded}&show=loc,paleoloc,strat,ages,ref&pgm=scotese`;

  const [taxaRes, occsRes, specsRes, collsRes] = await Promise.all([
    fetchWithCacheAndRetry<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      taxaUrl,
      'json',
      options
    ),
    fetchWithCacheAndRetry<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      occsUrl,
      'json',
      options
    ),
    fetchWithCacheAndRetry<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      specsUrl,
      'json',
      options
    ).catch(() => ({ body: { records: [] }, fromCache: false, cachePath: '' })),
    fetchWithCacheAndRetry<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      collsUrl,
      'json',
      options
    ).catch(() => ({ body: { records: [] }, fromCache: false, cachePath: '' })),
  ]);

  const taxon = taxaRes.body.records?.[0] ?? null;
  const occRecords = occsRes.body.records ?? [];
  const specRecords = specsRes.body.records ?? [];
  const collRecords = collsRes.body.records ?? [];

  const collectionsMap = new Map<string, PbdbCollectionSummary>();
  const collections: PbdbCollectionSummary[] = [];

  for (const coll of collRecords) {
    const collectionId = normalizeId(coll.oid ?? coll.collection_no ?? coll.cid);
    if (!collectionId) continue;
    const summary: PbdbCollectionSummary = {
      collectionId,
      name: asNonEmptyString(coll.nam ?? coll.collection_name),
      formation: asNonEmptyString(coll.sfm ?? coll.formation ?? coll.fml),
      country: asNonEmptyString(coll.cc2 ?? coll.cc ?? coll.country),
      state: asNonEmptyString(coll.stp ?? coll.state),
      county: asNonEmptyString(coll.cny ?? coll.county),
      ageRangeMa: parseAgeRange(coll.eag ?? coll.max_ma, coll.lag ?? coll.min_ma),
      coordsLonLat: parseCoords(coll.lng ?? coll.lon, coll.lat),
      paleoCoordsLonLat: parseCoords(
        coll.pln ?? coll.paleolng ?? coll.paleolon,
        coll.pla ?? coll.paleolat
      ),
      ref: asNonEmptyString(coll.ref ?? coll.primary_reference ?? coll.rid),
    };
    if (!collectionsMap.has(collectionId)) {
      collectionsMap.set(collectionId, summary);
      collections.push(summary);
    }
  }

  const formationsSet = new Set<string>();
  const countriesSet = new Set<string>();
  const statesSet = new Set<string>();
  const collectionIdsSet = new Set<string>(collectionsMap.keys());
  const occAges: Array<[number, number]> = [];
  const occurrenceLeads: PbdbOccurrenceLead[] = [];
  const occById = new Map<string, PbdbOccurrenceLead>();

  for (let i = 0; i < occRecords.length; i += 1) {
    const occ = occRecords[i];
    const occurrenceId = normalizeId(occ.oid ?? occ.occurrence_no) ?? `occ-${i + 1}`;
    const collectionId = normalizeId(occ.cid ?? occ.collection_no);
    if (collectionId) collectionIdsSet.add(collectionId);

    const coll = collectionId ? collectionsMap.get(collectionId) : undefined;

    const formation =
      asNonEmptyString(occ.sfm ?? occ.formation ?? occ.fml) ?? coll?.formation ?? null;
    const country = asNonEmptyString(occ.cc2 ?? occ.cc ?? occ.country) ?? coll?.country ?? null;
    const state = asNonEmptyString(occ.stp ?? occ.state) ?? coll?.state ?? null;
    const county = asNonEmptyString(occ.cny ?? occ.county) ?? coll?.county ?? null;
    const ageRangeMa =
      parseAgeRange(occ.eag ?? occ.max_ma, occ.lag ?? occ.min_ma) ?? coll?.ageRangeMa ?? null;
    const coordsLonLat = parseCoords(occ.lng ?? occ.lon, occ.lat) ?? coll?.coordsLonLat ?? null;
    const paleoCoordsLonLat =
      parseCoords(occ.pln ?? occ.paleolng ?? occ.paleolon, occ.pla ?? occ.paleolat) ??
      coll?.paleoCoordsLonLat ??
      null;
    const ref =
      asNonEmptyString(occ.ref ?? occ.primary_reference ?? occ.rid) ?? coll?.ref ?? null;

    if (formation) formationsSet.add(formation);
    if (country) countriesSet.add(country);
    if (state) statesSet.add(state);
    if (ageRangeMa) occAges.push(ageRangeMa);

    const lead: PbdbOccurrenceLead = {
      occurrenceId,
      collectionId,
      taxonName: asNonEmptyString(occ.tna ?? occ.identified_name ?? occ.accepted_name),
      formation,
      country,
      state,
      county,
      ageRangeMa,
      coordsLonLat,
      paleoCoordsLonLat,
      ref,
    };
    occById.set(occurrenceId, lead);
    occurrenceLeads.push(lead);
  }

  for (const coll of collections) {
    if (coll.formation) formationsSet.add(coll.formation);
    if (coll.country) countriesSet.add(coll.country);
    if (coll.state) statesSet.add(coll.state);
  }

  const seenSpecimenKeys = new Set<string>();
  const specimenLeads: PbdbSpecimenLead[] = [];

  for (let i = 0; i < specRecords.length; i += 1) {
    const spec = specRecords[i];
    const specimenId = normalizeId(spec.oid ?? spec.spm ?? spec.specimen_no) ?? `spec-${i + 1}`;
    const occurrenceId = normalizeId(spec.occ ?? spec.occurrence_no);
    const collectionId = normalizeId(spec.cid ?? spec.collection_no);
    const linkedOcc = occurrenceId ? occById.get(occurrenceId) : undefined;
    const linkedColl = collectionId ? collectionsMap.get(collectionId) : undefined;

    const catalogNumber =
      asNonEmptyString(
        spec.smi ?? spec.specimen_id ?? spec.catalog_number ?? spec.nam
      ) ?? `PBDB-${specimenId}`;
    const repository = asNonEmptyString(
      spec.sre ?? spec.repository ?? spec.museum ?? spec.institution
    );
    const formation =
      asNonEmptyString(spec.sfm ?? spec.formation ?? spec.fml) ??
      linkedOcc?.formation ??
      linkedColl?.formation ??
      null;
    const country =
      asNonEmptyString(spec.cc2 ?? spec.cc ?? spec.country) ??
      linkedOcc?.country ??
      linkedColl?.country ??
      null;
    const state =
      asNonEmptyString(spec.stp ?? spec.state) ??
      linkedOcc?.state ??
      linkedColl?.state ??
      null;
    const ageRangeMa =
      parseAgeRange(spec.eag ?? spec.max_ma, spec.lag ?? spec.min_ma) ??
      linkedOcc?.ageRangeMa ??
      linkedColl?.ageRangeMa ??
      null;
    const coordsLonLat =
      parseCoords(spec.lng ?? spec.lon, spec.lat) ??
      linkedOcc?.coordsLonLat ??
      linkedColl?.coordsLonLat ??
      null;
    const paleoCoordsLonLat =
      parseCoords(spec.pln ?? spec.paleolng ?? spec.paleolon, spec.pla ?? spec.paleolat) ??
      linkedOcc?.paleoCoordsLonLat ??
      linkedColl?.paleoCoordsLonLat ??
      null;

    const smp = asNonEmptyString(spec.smp ?? spec.specimen_part);
    const sms = asNonEmptyString(spec.sms ?? spec.specimen_side);
    const smt = asNonEmptyString(spec.smt);
    const materialParts = [smp, sms, smt].filter((part): part is string => part !== null);
    const preservedMaterial = materialParts.length > 0 ? materialParts.join(', ') : null;

    if (formation) formationsSet.add(formation);

    const dedupeKey = `${specimenId}:${catalogNumber.toLowerCase()}`;
    if (seenSpecimenKeys.has(dedupeKey)) continue;
    seenSpecimenKeys.add(dedupeKey);

    specimenLeads.push({
      specimenId,
      catalogNumber,
      repository,
      formation,
      country,
      state,
      ageRangeMa,
      coordsLonLat,
      paleoCoordsLonLat,
      sourceUrl: buildPbdbSpecimenUrl(specimenId, collectionId),
      preservedMaterial,
    });
  }

  const taxonFallbackAge = taxon
    ? parseAgeRange(taxon.fea ?? taxon.eag ?? taxon.max_ma, taxon.lea ?? taxon.lag ?? taxon.min_ma)
    : null;
  const ageStats = computePbdbAgeStats(occAges, taxonFallbackAge);

  const maxLeads = options.maxLeads ?? 50;
  const taxonSize = taxon ? asNumber(taxon.siz ?? taxon.noc) : null;

  return {
    binomialName,
    taxonName: taxon ? asNonEmptyString(taxon.nam ?? taxon.taxon_name) : null,
    taxonId: taxon ? normalizeId(taxon.oid ?? taxon.taxon_no) : null,
    rank: taxon ? asNonEmptyString(taxon.rnk ?? taxon.taxon_rank) : null,
    attribution: taxon ? asNonEmptyString(taxon.att ?? taxon.attribution) : null,
    ageStats,
    formations: Array.from(formationsSet),
    countries: Array.from(countriesSet),
    states: Array.from(statesSet),
    occurrenceCount: occRecords.length,
    collectionCount: collectionIdsSet.size,
    specimenCount:
      specimenLeads.length > 0 ? specimenLeads.length : taxonSize ?? occRecords.length,
    occurrenceLeads: occurrenceLeads.slice(0, maxLeads),
    specimenLeads: specimenLeads.slice(0, maxLeads),
    collections: collections.slice(0, maxLeads),
  };
}
