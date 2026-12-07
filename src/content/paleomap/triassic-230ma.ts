import type {
  AncientRegionRecord,
  CartographicLabel,
  PaleoSnapshotRecord,
} from '@/lib/schemas/science';

export const TRIASSIC_230MA_LABELS: CartographicLabel[] = [
  {
    id: 'pangaea',
    kind: 'landmass',
    text: { en: 'Pangaea' },
    paleoLonLat: [8, 14],
  },
  {
    id: 'sw-gondwana',
    kind: 'landmass',
    text: { en: 'SW Gondwana' },
    paleoLonLat: [-34, -42],
  },
  {
    id: 'panthalassic-ocean-triassic',
    kind: 'ocean',
    text: { en: 'Panthalassic Ocean' },
    paleoLonLat: [-128, 0],
  },
  {
    id: 'tethys-ocean-triassic',
    kind: 'ocean',
    text: { en: 'Tethys Ocean' },
    paleoLonLat: [62, -6],
  },
];

export const TRIASSIC_230MA_SNAPSHOT: PaleoSnapshotRecord = {
  id: 'late-triassic-230ma',
  title: {
    en: 'Late Triassic Earth (~230 Ma Model · Carnian)',
  },
  eraLabel: {
    en: 'Late Triassic · Carnian Pangaea',
  },
  plateModelName: 'PALEOMAP Global Plate Model (Map 46)',
  plateModelAgeMa: 230,
  stratigraphicAgeNote: {
    en: 'Carnian (~230 Ma PALEOMAP Map 46; PALEOMAP Coastlines publishes at 230 Ma and 220 Ma rather than 225 Ma, pairing cleanly with ~231.4–225.9 Ma Ischigualasto strata)',
  },
  intendedCollectionWindow: {
    en: '~231.4–225.9 Ma (Ischigualasto Formation, NW Argentina)',
  },
  projectionCode: 'EPSG:8857',
  tileUrlTemplate: '/tiles/late-triassic-230ma/{z}/{x}/{y}.webp',
  overlaysPath: '/data/paleomap/late-triassic-230ma-overlays.json',
  manifestPath: '/data/paleomap/late-triassic-230ma-manifest.json',
  limitations: [
    {
      en: 'PALEOMAP Coastlines publishes at 230 Ma and 220 Ma rather than 225 Ma; Evofera uses the exact 230 Ma DEM (Map 46) and coastline slice (230Ma_CS_v7) without inventing an interpolated 225 Ma shoreline.',
    },
    {
      en: 'The ~231.4–225.9 Ma Carnian Ischigualasto Formation fauna lies directly within this 230 Ma plate-tectonic window on southwestern Pangaea.',
    },
    {
      en: 'Highlighted Ischigualasto Rift Valley marker represents generalized rift-basin paleogeography in southwestern Gondwana.',
    },
  ],
  datasets: [
    {
      id: 'paleomap-paleodem-map46',
      title: 'PALEOMAP Paleodigital Elevation Models (Map 46 · 6 arc-minute)',
      creators: 'Christopher R. Scotese & Nicky M. Wright',
      year: 2018,
      citation:
        'Scotese, C. R., & Wright, N. M. (2018). PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic. Zenodo.',
      sourceUrl: 'https://doi.org/10.5281/zenodo.5460860',
      legalRights: {
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        attributionRequired: true,
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'model_reconstruction',
        verificationState: 'verified',
        modelName: 'PALEOMAP Global Plate Model (Map 46, 230 Ma)',
        resolution: '0.1° × 0.1° (6 arc-minutes)',
        notes: {
          en: 'Provides global paleoelevation and bathymetry on the 230 Ma Carnian Pangaea plate frame.',
        },
      },
    },
    {
      id: 'paleomap-coastlines-230ma-v7',
      title: 'PaleoMAP PaleoCoastlines Data v7 (230Ma_CS_v7 & 230Ma_CM_v7)',
      creators: 'Ádám T. Kocsis & Christopher R. Scotese',
      year: 2021,
      citation:
        'Kocsis, Á. T., & Scotese, C. R. (2021). Mapping paleocoastlines and continental flooding during the Phanerozoic. Earth-Science Reviews, 213, 103463.',
      sourceUrl: 'https://doi.org/10.5281/zenodo.4017820',
      legalRights: {
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        attributionRequired: true,
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'model_reconstruction',
        verificationState: 'verified',
        modelName: 'PALEOMAP 230 Ma (PBDB-adjusted coastlines & -1400 m margins)',
        resolution: 'Vector polygons',
        notes: {
          en: 'Exact 230 Ma coastline dataset paired directly with Map 46 without unverified temporal interpolation.',
        },
      },
    },
  ],
  labels: TRIASSIC_230MA_LABELS,
};

export const ISCHIGUALASTO_REGION: AncientRegionRecord = {
  slug: 'ischigualasto-basin',
  snapshotId: 'late-triassic-230ma',
  name: { en: 'Ischigualasto Rift Valley' },
  paleoLandmass: { en: 'Southwestern Gondwana (Pangaea)' },
  ageRangeMa: [231.4, 225.9],
  hook: {
    en: 'Volcanically active alluvial rift basins in southwestern Pangaea preserving some of the earliest known dinosaurs.',
  },
  ecologicalSummary: {
    en: 'Warm, seasonally humid rift-valley rivers and volcanic ash-rich floodplains where early saurischian dinosaurs remained subordinate in abundance to rhynchosaurs, dicynodonts, and pseudosuchian archosaurs.',
  },
  environmentTags: [
    { en: 'Continental rift valley' },
    { en: 'Volcanic ash floodplains' },
    { en: 'Early dinosaur radiation' },
  ],
  mapReconstructionLabel: { en: '~230 Ma PALEOMAP (Map 46)' },
  fossilWindowLabel: { en: '~231.4–225.9 Ma (Ischigualasto Formation)' },
  caveat: {
    en: 'Radiometric tuff ages constrain Ischigualasto deposition to ~231.4–225.9 Ma; early dinosaurs were minor faunal components alongside dominant non-dinosaurian tetrapods.',
  },
  markerPaleoLonLat: [-36.2, -46.5],
  focusBoundsPaleoLonLat: [-66, -64, -8, -24],
  featuredSpeciesSlugs: ['herrerasaurus-ischigualastensis', 'eoraptor-lunensis'],
};
