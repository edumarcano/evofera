import type {
  AncientRegionRecord,
  CartographicLabel,
  PaleoSnapshotRecord,
} from '@/lib/schemas/science';

export const JURASSIC_150MA_LABELS: CartographicLabel[] = [
  {
    id: 'laurasia',
    kind: 'landmass',
    text: { en: 'Laurasia' },
    paleoLonLat: [22, 48],
  },
  {
    id: 'north-america-jurassic',
    kind: 'landmass',
    text: { en: 'North America' },
    paleoLonLat: [-55, 36],
    minZoom: 1.1,
  },
  {
    id: 'gondwana',
    kind: 'landmass',
    text: { en: 'Gondwana' },
    paleoLonLat: [12, -26],
  },
  {
    id: 'panthalassic-ocean-jurassic',
    kind: 'ocean',
    text: { en: 'Panthalassic Ocean' },
    paleoLonLat: [-132, 8],
  },
  {
    id: 'young-north-atlantic',
    kind: 'ocean',
    text: { en: 'Young North Atlantic' },
    paleoLonLat: [-28, 22],
  },
  {
    id: 'tethys-ocean-jurassic',
    kind: 'ocean',
    text: { en: 'Tethys Ocean' },
    paleoLonLat: [46, 8],
  },
];

export const JURASSIC_150MA_SNAPSHOT: PaleoSnapshotRecord = {
  id: 'late-jurassic-150ma',
  title: {
    en: 'Late Jurassic Earth (~150 Ma Model · Kimmeridgian–Tithonian)',
  },
  eraLabel: {
    en: 'Late Jurassic · Morrison Interval',
  },
  plateModelName: 'PALEOMAP Global Plate Model (Map 33)',
  plateModelAgeMa: 150,
  stratigraphicAgeNote: {
    en: 'Kimmeridgian–Tithonian (~150 Ma PALEOMAP Map 33 plate frame paired with ~155–148 Ma Morrison Formation continental deposits)',
  },
  intendedCollectionWindow: {
    en: '~155–148 Ma (Morrison Formation, Western Interior)',
  },
  projectionCode: 'EPSG:8857',
  tileUrlTemplate: '/tiles/late-jurassic-150ma/{z}/{x}/{y}.webp',
  overlaysPath: '/data/paleomap/late-jurassic-150ma-overlays.json',
  manifestPath: '/data/paleomap/late-jurassic-150ma-manifest.json',
  limitations: [
    {
      en: 'PALEOMAP Map 33 represents the 150 Ma global plate configuration while Morrison Formation deposition spans ~155–148 Ma across semi-arid seasonal floodplains.',
    },
    {
      en: '150Ma_CS_v7 shorelines reflect Kocsis & Scotese (2021) paleocoastline synthesis showing the opening Young North Atlantic and retreating Sundance Seaway.',
    },
    {
      en: 'Highlighted Morrison Floodplains corridor represents generalized Late Jurassic basin distribution rather than pinpoint local habitats.',
    },
  ],
  datasets: [
    {
      id: 'paleomap-paleodem-map33',
      title: 'PALEOMAP Paleodigital Elevation Models (Map 33 · 6 arc-minute)',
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
        modelName: 'PALEOMAP Global Plate Model (Map 33, 150 Ma)',
        resolution: '0.1° × 0.1° (6 arc-minutes)',
        notes: {
          en: 'Provides global paleoelevation and bathymetry on the 150 Ma Late Jurassic plate frame.',
        },
      },
    },
    {
      id: 'paleomap-coastlines-150ma-v7',
      title: 'PaleoMAP PaleoCoastlines Data v7 (150Ma_CS_v7 & 150Ma_CM_v7)',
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
        modelName: 'PALEOMAP 150 Ma (PBDB-adjusted coastlines & -1400 m margins)',
        resolution: 'Vector polygons',
        notes: {
          en: 'Derived from the 150 Ma PALEOMAP PaleoDEM and adjusted with PBDB marine fossil occurrences.',
        },
      },
    },
  ],
  labels: JURASSIC_150MA_LABELS,
};

export const MORRISON_REGION: AncientRegionRecord = {
  slug: 'morrison-basin',
  snapshotId: 'late-jurassic-150ma',
  name: { en: 'Morrison Floodplains' },
  paleoLandmass: { en: 'Western North America (Laurasia)' },
  ageRangeMa: [155, 148],
  hook: {
    en: 'Semi-arid seasonal river basins and fern-conifer savannas spanning western Laurasia after the Sundance Seaway retreat.',
  },
  ecologicalSummary: {
    en: 'Broad alluvial plains, braided channels, and ephemeral floodplain lakes across the Morrison Basin supported large theropods, plated ornithischians, and sauropod megaherbivores under strongly seasonal rainfall.',
  },
  environmentTags: [
    { en: 'Seasonal river floodplains' },
    { en: 'Fern & conifer savannas' },
    { en: 'Semi-arid alluvial basins' },
  ],
  mapReconstructionLabel: { en: '~150 Ma PALEOMAP (Map 33)' },
  fossilWindowLabel: { en: '~155–148 Ma (Morrison Formation)' },
  caveat: {
    en: 'Morrison Formation strata span ~7 million years across western North America; regional pairing indicates basin-level compatibility rather than single-bed contemporaneity.',
  },
  markerPaleoLonLat: [-53.5, 37.5],
  focusBoundsPaleoLonLat: [-82, 18, -22, 56],
  featuredSpeciesSlugs: ['allosaurus-fragilis', 'stegosaurus-stenops'],
};
