import { z } from 'zod';

export const PaleoBoundsLonLatSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export const AgeRangeMaSchema = z
  .tuple([z.number().positive(), z.number().nonnegative()])
  .refine(([olderMa, youngerMa]) => olderMa >= youngerMa, {
    message: 'ageRangeMa must be ordered [olderMa, youngerMa] with olderMa >= youngerMa',
  });

export const RegionProfileSchema = z.object({
  snapshotId: z.string().regex(/^[a-z0-9-]+$/),
  regionSlug: z.string().regex(/^[a-z0-9-]+$/),
  displayName: z.string().min(1),
  plateModelAgeMa: z.number().positive(),
  /** Ordered [olderMa, youngerMa] matching Evofera's AgeRangeMaSchema convention. */
  ageRangeMa: AgeRangeMaSchema,
  /** Expected modern ISO country codes and full names (case-insensitive matching). */
  expectedCountries: z.array(z.string().min(1)).min(1),
  /** Expected modern state/province codes and names. */
  expectedStatesProvinces: z.array(z.string().min(1)).min(1),
  /** Canonical stratigraphic formations characteristic of this basin/window. */
  canonicalFormations: z.array(z.string().min(1)).min(1),
  /** Paleocoordinate bounding box [minLon, minLat, maxLon, maxLat] in Scotese plate frame. */
  paleoBoundsLonLat: PaleoBoundsLonLatSchema,
});

export type RegionProfile = z.infer<typeof RegionProfileSchema>;

export const REGION_PROFILES: readonly RegionProfile[] = [
  {
    snapshotId: 'maastrichtian-70ma',
    regionSlug: 'western-north-america',
    displayName: 'Western North America (Laramidia · Late Maastrichtian)',
    plateModelAgeMa: 70,
    ageRangeMa: [68, 66],
    expectedCountries: ['US', 'USA', 'United States', 'CA', 'CAN', 'Canada'],
    expectedStatesProvinces: [
      'MT',
      'Montana',
      'WY',
      'Wyoming',
      'SD',
      'South Dakota',
      'ND',
      'North Dakota',
      'CO',
      'Colorado',
      'UT',
      'Utah',
      'NM',
      'New Mexico',
      'AB',
      'Alberta',
      'SK',
      'Saskatchewan',
    ],
    canonicalFormations: [
      'Hell Creek',
      'Lance',
      'Frenchman',
      'Laramie',
      'Scollard',
      'Denver',
      'Ferris',
      'Willow Creek',
      'Fox Hills',
    ],
    paleoBoundsLonLat: [-116, 26, -58, 66],
  },
  {
    snapshotId: 'late-jurassic-150ma',
    regionSlug: 'morrison-basin',
    displayName: 'Morrison Floodplains (Western North America · Kimmeridgian–Tithonian)',
    plateModelAgeMa: 150,
    ageRangeMa: [155, 148],
    expectedCountries: ['US', 'USA', 'United States'],
    expectedStatesProvinces: [
      'MT',
      'Montana',
      'WY',
      'Wyoming',
      'CO',
      'Colorado',
      'UT',
      'Utah',
      'NM',
      'New Mexico',
      'OK',
      'Oklahoma',
      'SD',
      'South Dakota',
      'AZ',
      'Arizona',
      'ID',
      'Idaho',
    ],
    canonicalFormations: [
      'Morrison',
      'Brushy Basin',
      'Salt Wash',
      'Tidwell',
      'Windy Hill',
    ],
    paleoBoundsLonLat: [-82, 18, -22, 56],
  },
  {
    snapshotId: 'late-triassic-230ma',
    regionSlug: 'ischigualasto-basin',
    displayName: 'Ischigualasto Rift Valley (NW Argentina · Carnian)',
    plateModelAgeMa: 230,
    ageRangeMa: [231.4, 225.9],
    expectedCountries: ['AR', 'ARG', 'Argentina'],
    expectedStatesProvinces: ['San Juan', 'La Rioja', 'SJ', 'LR'],
    canonicalFormations: ['Ischigualasto'],
    paleoBoundsLonLat: [-66, -64, -8, -24],
  },
].map((profile) => RegionProfileSchema.parse(profile));

export function getRegionProfile(
  snapshotId: string,
  regionSlug: string
): RegionProfile | undefined {
  return REGION_PROFILES.find(
    (profile) => profile.snapshotId === snapshotId && profile.regionSlug === regionSlug
  );
}

export function getRegionProfileBySlug(regionSlug: string): RegionProfile | undefined {
  return REGION_PROFILES.find((profile) => profile.regionSlug === regionSlug);
}

export function normalizeCountryToken(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (cleaned === 'USA' || cleaned === 'UNITEDSTATES' || cleaned === 'UNITEDSTATESOFAMERICA') {
    return 'US';
  }
  if (cleaned === 'CAN' || cleaned === 'CANADA') {
    return 'CA';
  }
  if (cleaned === 'ARG' || cleaned === 'ARGENTINA') {
    return 'AR';
  }
  return cleaned;
}

export function normalizeFormationName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(formation|fm\.?|member|mbr\.?|group|grp\.?)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isPaleoCoordInBounds(
  paleoLonLat: readonly [number, number],
  bounds: readonly [number, number, number, number]
): boolean {
  const [lon, lat] = paleoLonLat;
  const [minLon, minLat, maxLon, maxLat] = bounds;
  return lon >= minLon && lon <= maxLon && lat >= minLat && lat <= maxLat;
}
