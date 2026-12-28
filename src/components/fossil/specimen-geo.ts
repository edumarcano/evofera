import { locationFor } from '@/content/specimen-presentation';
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

export function specimensToGeoJson(specimens: FossilSpecimenRecord[]): SpecimenFeatureCollection {
  const features: SpecimenGeoFeature[] = [];
  for (const specimen of specimens) {
    const location = locationFor(specimen);
    if (location.kind !== 'reference') continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [...location.coordinates] },
      properties: {
        id: specimen.id,
        catalogNumber: specimen.catalogNumber,
        nickname: specimen.nickname ?? '',
        speciesSlug: specimen.speciesSlug,
        localityPrecision: location.precision,
        formation: specimen.formation,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

export function findColocatedSpecimens(
  target: FossilSpecimenRecord,
  specimens: FossilSpecimenRecord[]
): FossilSpecimenRecord[] {
  const location = locationFor(target);
  if (location.kind !== 'reference') return [];
  const [targetLon, targetLat] = location.coordinates;
  return specimens.filter((specimen) => {
    const candidate = locationFor(specimen);
    return candidate.kind === 'reference' &&
      Math.abs(candidate.coordinates[0] - targetLon) < 1e-6 &&
      Math.abs(candidate.coordinates[1] - targetLat) < 1e-6;
  });
}
