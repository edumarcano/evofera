import {
  getRegionProfile,
  isPaleoCoordInBounds,
  normalizeCountryToken,
  normalizeFormationName,
} from '../config/region-profiles';
import type { PbdbIngestResult } from './pbdb';

export type GeoCompatibilityStatus = 'compatible' | 'incompatible' | 'insufficient_evidence';

export interface GeoCompatibilityAssessment {
  status: GeoCompatibilityStatus;
  targetSnapshotId: string;
  targetRegionSlug: string;
  stratigraphicOverlap: boolean | null;
  primaryWindowMa: [number, number] | null;
  profileAgeRangeMa: [number, number];
  matchedCountries: string[];
  unmatchedCountries: string[];
  matchedFormations: string[];
  paleoCoordMatchCount: number;
  paleoCoordTotalCount: number;
  paleoCoordMatchRatio: number | null;
  occurrenceCount: number;
  reasons: string[];
}

function rangesOverlap(
  a: readonly [number, number],
  b: readonly [number, number]
): boolean {
  const [aOld, aYoung] = a;
  const [bOld, bYoung] = b;
  return Math.max(aYoung, bYoung) <= Math.min(aOld, bOld);
}

const MIN_OCCURRENCES_FOR_COMPATIBLE = 2;
const MIN_OCCURRENCES_FOR_INCOMPATIBLE = 3;

export function assessGeoCompatibility(
  pbdbData: PbdbIngestResult,
  targetSnapshotId: string,
  targetRegionSlug: string
): GeoCompatibilityAssessment {
  const profile = getRegionProfile(targetSnapshotId, targetRegionSlug);
  if (!profile) {
    throw new Error(
      `Unknown region profile for snapshot "${targetSnapshotId}" and region "${targetRegionSlug}".`
    );
  }

  const reasons: string[] = [];
  const primaryWindowMa = pbdbData.ageStats?.primaryWindowMa ?? null;
  const occurrenceCount = pbdbData.occurrenceCount;

  const expectedCountrySet = new Set(profile.expectedCountries.map(normalizeCountryToken));
  const rawCountries = new Set<string>(pbdbData.countries);
  for (const occ of pbdbData.occurrenceLeads) {
    if (occ.country) rawCountries.add(occ.country);
  }

  const matchedCountriesSet = new Set<string>();
  const unmatchedCountriesSet = new Set<string>();
  for (const raw of rawCountries) {
    const token = normalizeCountryToken(raw);
    if (!token) continue;
    if (expectedCountrySet.has(token)) {
      matchedCountriesSet.add(token);
    } else {
      unmatchedCountriesSet.add(token);
    }
  }
  const matchedCountries = Array.from(matchedCountriesSet);
  const unmatchedCountries = Array.from(unmatchedCountriesSet);

  const canonicalNormFormations = profile.canonicalFormations.map(normalizeFormationName);
  const rawFormations = new Set<string>(pbdbData.formations);
  for (const occ of pbdbData.occurrenceLeads) {
    if (occ.formation) rawFormations.add(occ.formation);
  }

  const matchedFormationsSet = new Set<string>();
  for (const rawForm of rawFormations) {
    const normForm = normalizeFormationName(rawForm);
    if (!normForm) continue;
    const isMatch = canonicalNormFormations.some(
      (canonical) => normForm === canonical || normForm.includes(canonical) || canonical.includes(normForm)
    );
    if (isMatch) {
      matchedFormationsSet.add(rawForm);
    }
  }
  const matchedFormations = Array.from(matchedFormationsSet);

  const paleoCoords: Array<[number, number]> = [];
  for (const occ of pbdbData.occurrenceLeads) {
    if (occ.paleoCoordsLonLat) {
      paleoCoords.push(occ.paleoCoordsLonLat);
    }
  }
  if (paleoCoords.length === 0) {
    for (const coll of pbdbData.collections) {
      if (coll.paleoCoordsLonLat) {
        paleoCoords.push(coll.paleoCoordsLonLat);
      }
    }
  }

  const paleoCoordTotalCount = paleoCoords.length;
  const paleoCoordMatchCount = paleoCoords.filter((coord) =>
    isPaleoCoordInBounds(coord, profile.paleoBoundsLonLat)
  ).length;
  const paleoCoordMatchRatio =
    paleoCoordTotalCount > 0
      ? Number((paleoCoordMatchCount / paleoCoordTotalCount).toFixed(4))
      : null;

  const stratigraphicOverlap =
    primaryWindowMa !== null ? rangesOverlap(primaryWindowMa, profile.ageRangeMa) : null;

  const baseResult = {
    targetSnapshotId,
    targetRegionSlug,
    stratigraphicOverlap,
    primaryWindowMa,
    profileAgeRangeMa: profile.ageRangeMa,
    matchedCountries,
    unmatchedCountries,
    matchedFormations,
    paleoCoordMatchCount,
    paleoCoordTotalCount,
    paleoCoordMatchRatio,
    occurrenceCount,
  };

  if (occurrenceCount === 0 || primaryWindowMa === null) {
    reasons.push(
      occurrenceCount === 0
        ? 'PBDB returned zero occurrences for this taxon.'
        : 'PBDB returned no usable stratigraphic age bounds.'
    );
    return {
      ...baseResult,
      status: 'insufficient_evidence',
      reasons,
    };
  }

  if (occurrenceCount < MIN_OCCURRENCES_FOR_COMPATIBLE) {
    reasons.push(
      `Sparse PBDB record (${occurrenceCount} occurrence); minimum ${MIN_OCCURRENCES_FOR_COMPATIBLE} required to assess regional fit.`
    );
    return {
      ...baseResult,
      status: 'insufficient_evidence',
      reasons,
    };
  }

  const hasSpatialEvidence =
    matchedCountries.length + unmatchedCountries.length > 0 ||
    rawFormations.size > 0 ||
    paleoCoordTotalCount > 0;

  if (!hasSpatialEvidence) {
    reasons.push('PBDB occurrences lack country, formation, and Scotese paleocoordinate metadata.');
    return {
      ...baseResult,
      status: 'insufficient_evidence',
      reasons,
    };
  }

  if (stratigraphicOverlap === false) {
    reasons.push(
      `Primary PBDB window [${primaryWindowMa[0]}, ${primaryWindowMa[1]}] Ma does not overlap target region [${profile.ageRangeMa[0]}, ${profile.ageRangeMa[1]}] Ma.`
    );
    return {
      ...baseResult,
      status:
        occurrenceCount >= MIN_OCCURRENCES_FOR_INCOMPATIBLE
          ? 'incompatible'
          : 'insufficient_evidence',
      reasons,
    };
  }

  const hasCountryConflict =
    matchedCountries.length + unmatchedCountries.length > 0 &&
    matchedCountries.length === 0 &&
    matchedFormations.length === 0;
  const hasPaleoConflict = paleoCoordTotalCount > 0 && paleoCoordMatchCount === 0;

  if (hasPaleoConflict || hasCountryConflict) {
    if (hasPaleoConflict) {
      reasons.push(
        `0/${paleoCoordTotalCount} Scotese paleocoordinates fall within ${targetRegionSlug} bounds [${profile.paleoBoundsLonLat.join(', ')}].`
      );
    }
    if (hasCountryConflict) {
      reasons.push(
        `Occurrence countries [${unmatchedCountries.join(', ')}] do not match expected ${profile.expectedCountries.join('/')} and no canonical formations matched.`
      );
    }
    return {
      ...baseResult,
      status:
        occurrenceCount >= MIN_OCCURRENCES_FOR_INCOMPATIBLE
          ? 'incompatible'
          : 'insufficient_evidence',
      reasons,
    };
  }

  const positiveSignals: string[] = [];
  if (matchedCountries.length > 0) {
    positiveSignals.push(`countries=${matchedCountries.join(',')}`);
  }
  if (matchedFormations.length > 0) {
    positiveSignals.push(`formations=${matchedFormations.join(',')}`);
  }
  if (paleoCoordMatchCount > 0) {
    positiveSignals.push(`paleocoords=${paleoCoordMatchCount}/${paleoCoordTotalCount}`);
  }

  if (positiveSignals.length === 0) {
    reasons.push(
      'Stratigraphic age overlaps target region, but no expected country, canonical formation, or paleocoordinate match was observed.'
    );
    return {
      ...baseResult,
      status: 'insufficient_evidence',
      reasons,
    };
  }

  reasons.push(
    `Primary window [${primaryWindowMa[0]}, ${primaryWindowMa[1]}] Ma overlaps target region [${profile.ageRangeMa[0]}, ${profile.ageRangeMa[1]}] Ma (${positiveSignals.join('; ')}).`
  );
  return {
    ...baseResult,
    status: 'compatible',
    reasons,
  };
}
