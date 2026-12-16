import { describe, expect, it } from 'vitest';
import { getRegionProfile, REGION_PROFILES } from '../../../scripts/research/config/region-profiles';
import { assessGeoCompatibility } from '../../../scripts/research/ingest/geo-compat';
import { computePbdbAgeStats, type PbdbIngestResult } from '../../../scripts/research/ingest/pbdb';

function makePbdbFixture(
  binomialName: string,
  occurrences: Array<{
    country: string | null;
    formation: string | null;
    ageRangeMa: [number, number] | null;
    paleoCoordsLonLat: [number, number] | null;
  }>
): PbdbIngestResult {
  const validAges = occurrences
    .map((o) => o.ageRangeMa)
    .filter((a): a is [number, number] => a !== null);

  return {
    binomialName,
    taxonName: binomialName,
    taxonId: '1',
    rank: 'species',
    attribution: null,
    ageStats: computePbdbAgeStats(validAges),
    formations: Array.from(
      new Set(occurrences.map((o) => o.formation).filter((f): f is string => Boolean(f)))
    ),
    countries: Array.from(
      new Set(occurrences.map((o) => o.country).filter((c): c is string => Boolean(c)))
    ),
    states: [],
    occurrenceCount: occurrences.length,
    collectionCount: occurrences.length,
    specimenCount: occurrences.length,
    occurrenceLeads: occurrences.map((occ, idx) => ({
      occurrenceId: `occ-${idx + 1}`,
      collectionId: `col-${idx + 1}`,
      taxonName: binomialName,
      formation: occ.formation,
      country: occ.country,
      state: null,
      county: null,
      ageRangeMa: occ.ageRangeMa,
      coordsLonLat: null,
      paleoCoordsLonLat: occ.paleoCoordsLonLat,
      ref: null,
    })),
    specimenLeads: [],
    collections: [],
  };
}

describe('region-profiles and geo-compat assessment', () => {
  it('exposes authoritative profiles for all three Evofera snapshots and basins', () => {
    expect(REGION_PROFILES).toHaveLength(3);
    expect(getRegionProfile('maastrichtian-70ma', 'western-north-america')?.canonicalFormations).toEqual(
      expect.arrayContaining(['Hell Creek', 'Lance', 'Frenchman', 'Laramie', 'Scollard'])
    );
    expect(getRegionProfile('late-jurassic-150ma', 'morrison-basin')?.ageRangeMa).toEqual([155, 148]);
    expect(getRegionProfile('late-triassic-230ma', 'ischigualasto-basin')?.ageRangeMa).toEqual([231.4, 225.9]);
  });

  it('returns compatible for Tyrannosaurus rex and Ankylosaurus magniventris in Maastrichtian WNA', () => {
    const trex = makePbdbFixture('Tyrannosaurus rex', [
      { country: 'US', formation: 'Hell Creek', ageRangeMa: [68, 66], paleoCoordsLonLat: [-89, 54] },
      { country: 'US', formation: 'Lance', ageRangeMa: [68, 66], paleoCoordsLonLat: [-87, 50] },
      { country: 'CA', formation: 'Frenchman', ageRangeMa: [68, 66], paleoCoordsLonLat: [-91, 56] },
    ]);
    const trexAssessment = assessGeoCompatibility(trex, 'maastrichtian-70ma', 'western-north-america');
    expect(trexAssessment.status).toBe('compatible');
    expect(trexAssessment.stratigraphicOverlap).toBe(true);
    expect(trexAssessment.matchedCountries).toEqual(['US', 'CA']);
    expect(trexAssessment.matchedFormations).toEqual(['Hell Creek', 'Lance', 'Frenchman']);
    expect(trexAssessment.paleoCoordMatchCount).toBe(3);

    const ankylosaurus = makePbdbFixture('Ankylosaurus magniventris', [
      { country: 'US', formation: 'Hell Creek Formation', ageRangeMa: [68, 66], paleoCoordsLonLat: [-89, 54] },
      { country: 'CA', formation: 'Scollard Formation', ageRangeMa: [68, 66], paleoCoordsLonLat: [-92, 57] },
      { country: 'US', formation: 'Lance Formation', ageRangeMa: [68, 66], paleoCoordsLonLat: [-87, 50] },
    ]);
    expect(
      assessGeoCompatibility(ankylosaurus, 'maastrichtian-70ma', 'western-north-america').status
    ).toBe('compatible');
  });

  it('returns incompatible for North African Spinosaurus, Jurassic Allosaurus, and Mongolian Tarbosaurus in Maastrichtian WNA', () => {
    const spinosaurus = makePbdbFixture('Spinosaurus aegyptiacus', [
      { country: 'MA', formation: 'Kem Kem Beds', ageRangeMa: [100.5, 93.9], paleoCoordsLonLat: [4, 12] },
      { country: 'EG', formation: 'Bahariya', ageRangeMa: [100.5, 93.9], paleoCoordsLonLat: [12, 8] },
      { country: 'NE', formation: 'Echkar', ageRangeMa: [100.5, 93.9], paleoCoordsLonLat: [6, 5] },
    ]);
    const spinoResult = assessGeoCompatibility(
      spinosaurus,
      'maastrichtian-70ma',
      'western-north-america'
    );
    expect(spinoResult.status).toBe('incompatible');
    expect(spinoResult.stratigraphicOverlap).toBe(false);

    const allosaurus = makePbdbFixture('Allosaurus fragilis', [
      { country: 'US', formation: 'Morrison', ageRangeMa: [155, 148], paleoCoordsLonLat: [-53.5, 37.5] },
      { country: 'US', formation: 'Morrison', ageRangeMa: [155, 148], paleoCoordsLonLat: [-52.0, 38.0] },
      { country: 'US', formation: 'Morrison', ageRangeMa: [155, 148], paleoCoordsLonLat: [-54.0, 36.5] },
    ]);
    expect(
      assessGeoCompatibility(allosaurus, 'maastrichtian-70ma', 'western-north-america').status
    ).toBe('incompatible');
    expect(
      assessGeoCompatibility(allosaurus, 'late-jurassic-150ma', 'morrison-basin').status
    ).toBe('compatible');

    // Same Maastrichtian age as WNA, but wrong geography (Mongolia / Central Asia paleocoords)
    const tarbosaurus = makePbdbFixture('Tarbosaurus bataar', [
      { country: 'MN', formation: 'Nemegt', ageRangeMa: [70, 66], paleoCoordsLonLat: [88, 43] },
      { country: 'MN', formation: 'Nemegt', ageRangeMa: [70, 66], paleoCoordsLonLat: [89, 44] },
      { country: 'CN', formation: 'Subashi', ageRangeMa: [70, 66], paleoCoordsLonLat: [84, 41] },
    ]);
    expect(
      assessGeoCompatibility(tarbosaurus, 'maastrichtian-70ma', 'western-north-america').status
    ).toBe('incompatible');
  });

  it('returns insufficient_evidence for empty or sparse PBDB occurrences (never marking sparse records incompatible)', () => {
    const empty = makePbdbFixture('Unknownosaurus dubius', []);
    expect(
      assessGeoCompatibility(empty, 'maastrichtian-70ma', 'western-north-america').status
    ).toBe('insufficient_evidence');

    // Single sparse occurrence even with mismatched age/country -> insufficient_evidence
    const singleSparse = makePbdbFixture('Fragmentosaurus sp.', [
      { country: 'MA', formation: 'Kem Kem', ageRangeMa: [100, 94], paleoCoordsLonLat: [4, 12] },
    ]);
    expect(
      assessGeoCompatibility(singleSparse, 'maastrichtian-70ma', 'western-north-america').status
    ).toBe('insufficient_evidence');

    // Two occurrences lacking spatial metadata -> insufficient_evidence
    const twoNoSpatial = makePbdbFixture('Nudusaurus sp.', [
      { country: null, formation: null, ageRangeMa: [68, 66], paleoCoordsLonLat: null },
      { country: null, formation: null, ageRangeMa: [68, 66], paleoCoordsLonLat: null },
    ]);
    expect(
      assessGeoCompatibility(twoNoSpatial, 'maastrichtian-70ma', 'western-north-america').status
    ).toBe('insufficient_evidence');
  });
});
