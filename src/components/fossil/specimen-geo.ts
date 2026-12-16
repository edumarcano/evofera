import type { FossilSpecimenRecord } from '@/lib/schemas/science';

export interface SpecimenGeoProperties {
  id: string;
  catalogNumber: string;
  nickname: string;
  speciesSlug: string;
  localityPrecision: FossilSpecimenRecord['localityPrecision'];
  formation: string;
}

export interface SpecimenGeoFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  properties: SpecimenGeoProperties;
}

export interface SpecimenFeatureCollection {
  type: 'FeatureCollection';
  features: SpecimenGeoFeature[];
}

function isMapped(specimen: FossilSpecimenRecord): specimen is FossilSpecimenRecord & {
  coordinatesLonLat: [number, number];
} {
  return specimen.localityPrecision !== 'unmapped' && specimen.coordinatesLonLat !== undefined;
}

export function specimensToGeoJson(specimens: FossilSpecimenRecord[]): SpecimenFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: specimens.filter(isMapped).map((specimen) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [specimen.coordinatesLonLat[0], specimen.coordinatesLonLat[1]],
      },
      properties: {
        id: specimen.id,
        catalogNumber: specimen.catalogNumber,
        nickname: specimen.nickname ?? '',
        speciesSlug: specimen.speciesSlug,
        localityPrecision: specimen.localityPrecision,
        formation: specimen.formation,
      },
    })),
  };
}

export function findColocatedSpecimens(
  target: FossilSpecimenRecord,
  specimens: FossilSpecimenRecord[]
): FossilSpecimenRecord[] {
  if (!isMapped(target)) return [];
  const [targetLon, targetLat] = target.coordinatesLonLat;
  return specimens.filter(
    (s) =>
      isMapped(s) &&
      Math.abs(s.coordinatesLonLat[0] - targetLon) < 1e-6 &&
      Math.abs(s.coordinatesLonLat[1] - targetLat) < 1e-6
  );
}
