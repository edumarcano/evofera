import type {
  AncientRegionRecord,
  CartographicLabel,
  DatasetLicenseRecord,
  PaleoSnapshotRecord,
} from '@/lib/schemas/science';

export type { CartographicLabel, DatasetLicenseRecord };
export type FeasibilityRegionRecord = AncientRegionRecord;

export const MAASTRICHTIAN_LABELS: CartographicLabel[] = [
  {
    id: 'laramidia',
    kind: 'landmass',
    text: { en: 'Laramidia' },
    paleoLonLat: [-97, 44],
    minZoom: 1.4,
  },
  {
    id: 'appalachia',
    kind: 'landmass',
    text: { en: 'Appalachia' },
    paleoLonLat: [-58, 45],
    minZoom: 1,
  },
  {
    id: 'western-interior-seaway',
    kind: 'ocean',
    text: { en: 'Western Interior Seaway' },
    paleoLonLat: [-79, 32],
  },
  {
    id: 'pacific-ocean',
    kind: 'ocean',
    text: { en: 'Pacific Ocean' },
    paleoLonLat: [-138, 5],
  },
  {
    id: 'north-atlantic',
    kind: 'ocean',
    text: { en: 'North Atlantic' },
    paleoLonLat: [-36, 26],
  },
  {
    id: 'south-atlantic',
    kind: 'ocean',
    text: { en: 'South Atlantic' },
    paleoLonLat: [-14, -26],
  },
  {
    id: 'tethys-ocean',
    kind: 'ocean',
    text: { en: 'Tethys Ocean' },
    paleoLonLat: [56, 12],
  },
  {
    id: 'south-america',
    kind: 'landmass',
    text: { en: 'South America' },
    paleoLonLat: [-43, -18],
  },
  {
    id: 'africa',
    kind: 'landmass',
    text: { en: 'Africa' },
    paleoLonLat: [10, 4],
  },
  {
    id: 'india',
    kind: 'landmass',
    text: { en: 'India' },
    paleoLonLat: [61, -24],
  },
  {
    id: 'australia',
    kind: 'landmass',
    text: { en: 'Australia' },
    paleoLonLat: [130, -48],
  },
];

export const MAASTRICHTIAN_SNAPSHOT: PaleoSnapshotRecord = {
  id: 'maastrichtian-70ma',
  title: {
    en: 'Late Cretaceous Earth (~70 Ma Model · Maastrichtian)',
  },
  eraLabel: {
    en: 'Late Cretaceous · Maastrichtian',
  },
  plateModelName: 'PALEOMAP Global Plate Model (Map 17)',
  plateModelAgeMa: 70,
  stratigraphicAgeNote: {
    en: 'Maastrichtian (~69 Ma stratigraphic assignment in Scotese & Wright 2018; nearest 5 Ma PaleoDEM slice to ~68 Ma)',
  },
  intendedCollectionWindow: {
    en: '~68–66 Ma (Late Maastrichtian Western North America)',
  },
  projectionCode: 'EPSG:8857',
  tileUrlTemplate: '/tiles/maastrichtian-70ma/{z}/{x}/{y}.webp',
  overlaysPath: '/data/paleomap/maastrichtian-70ma-overlays.json',
  manifestPath: '/data/paleomap/maastrichtian-70ma-manifest.json',
  limitations: [
    {
      en: 'PALEOMAP PaleoDEMs and PaleoCoastlines publish at 5 Ma intervals (70 Ma and 65 Ma). Rather than inventing interpolated shorelines for 68 Ma, this prototype uses the internally consistent 70 Ma reconstruction (~69 Ma Maastrichtian) while distinguishing the 68–66 Ma fossil window.',
    },
    {
      en: '70Ma_CS_v7 coastlines reflect Kocsis & Scotese (2021) maximum transgressive marine surfaces constrained by PBDB occurrences; by ~68–66 Ma, the Western Interior Seaway continued retreating south and north.',
    },
    {
      en: 'Deep abyssal ocean (>2,100 m depth) is lightly smoothed to remove artificial oceanic-plate stitching seams in synthetic Pacific seafloor grids while preserving terrestrial topography, continental shelves, and ridges.',
    },
    {
      en: 'Highlighted region boundaries represent generalized continental/paleogeographic corridors rather than pinpoint local ecosystems.',
    },
  ],
  datasets: [
    {
      id: 'paleomap-paleodem-map17',
      title: 'PALEOMAP Paleodigital Elevation Models (Map 17 · 6 arc-minute)',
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
        modelName: 'PALEOMAP Global Plate Model (Map 17, 70 Ma)',
        resolution: '0.1° × 0.1° (6 arc-minutes)',
        notes: {
          en: 'Provides paleoelevation and paleobathymetry on the PALEOMAP 70 Ma plate frame, classified by Scotese & Wright as Maastrichtian (~69 Ma).',
        },
      },
    },
    {
      id: 'paleomap-coastlines-v7',
      title: 'PaleoMAP PaleoCoastlines Data v7 (70Ma_CS_v7 & 70Ma_CM_v7)',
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
        modelName: 'PALEOMAP 70 Ma (PBDB-adjusted coastlines & -1400 m margins)',
        resolution: 'Vector polygons',
        notes: {
          en: 'Directly derived from the 70 Ma PALEOMAP PaleoDEM and adjusted with Paleobiology Database marine fossil occurrences to capture epicontinental seas including the retreating Western Interior Seaway.',
        },
      },
    },
    {
      id: 'pbdb-maastrichtian-check',
      title: 'Paleobiology Database (PBDB) Maastrichtian Reference Check',
      creators: 'PBDB Contributors (queried via API v1.2, pgm=scotese)',
      year: 2026,
      citation:
        'Paleobiology Database API v1.2 — Maastrichtian Tyrannosaurus rex, Triceratops, and Edmontosaurus occurrence paleocoordinates (pgm=scotese).',
      sourceUrl: 'https://paleobiodb.org/',
      legalRights: {
        license: 'CC0 1.0 / Public Domain Dedication',
        licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attributionRequired: false,
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'verified',
        modelName: 'PBDB pgm=scotese',
        resolution: '60 sampled occurrences (60/60 map onto 70Ma_CS_v7 landmass)',
        notes: {
          en: 'Used in Phase 0A to verify spatial compatibility between Maastrichtian North American dinosaur localities and the 70 Ma PALEOMAP landmass.',
        },
      },
    },
  ],
  labels: MAASTRICHTIAN_LABELS,
};

export const FEASIBILITY_REGION_WNA: AncientRegionRecord = {
  slug: 'western-north-america',
  snapshotId: 'maastrichtian-70ma',
  name: { en: 'Western North America' },
  paleoLandmass: { en: 'Laramidia' },
  ageRangeMa: [68, 66],
  hook: {
    en: 'Coastal floodplains and Cordilleran foothills bordering the retreating Western Interior Seaway.',
  },
  ecologicalSummary: {
    en: 'Meandering river floodplains, cypress-sequoia lowlands, and warm coastal deltas stretched between rising Cordilleran highlands and the shrinking Western Interior Seaway.',
  },
  environmentTags: [
    { en: 'Coastal floodplains' },
    { en: 'Retreating inland seaway' },
    { en: 'Subtropical conifer-angiosperm forests' },
  ],
  mapReconstructionLabel: { en: '~70 Ma PALEOMAP (Maastrichtian)' },
  fossilWindowLabel: { en: '~68–66 Ma (Hell Creek / Lance / Scollard / Frenchman)' },
  caveat: {
    en: 'Regional association reflects compatible Late Maastrichtian North American age and geography; it does not imply every taxon coexisted at one locality or instant.',
  },
  markerPaleoLonLat: [-89, 54],
  focusBoundsPaleoLonLat: [-116, 26, -58, 66],
  featuredSpeciesSlugs: [
    'tyrannosaurus-rex',
    'triceratops-horridus',
    'edmontosaurus-annectens',
  ],
};
