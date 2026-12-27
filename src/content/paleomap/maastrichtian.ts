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
    text: { en: 'Laramidia', es: 'Laramidia' },
    paleoLonLat: [-97, 44],
    minZoom: 1.4,
  },
  {
    id: 'appalachia',
    kind: 'landmass',
    text: { en: 'Appalachia', es: 'Apalachia' },
    paleoLonLat: [-58, 45],
    minZoom: 1,
  },
  {
    id: 'western-interior-seaway',
    kind: 'ocean',
    text: { en: 'Western Interior Seaway', es: 'Mar Interior Occidental' },
    paleoLonLat: [-79, 32],
  },
  {
    id: 'pacific-ocean',
    kind: 'ocean',
    text: { en: 'Pacific Ocean', es: 'Océano Pacífico' },
    paleoLonLat: [-138, 5],
  },
  {
    id: 'north-atlantic',
    kind: 'ocean',
    text: { en: 'North Atlantic', es: 'Atlántico Norte' },
    paleoLonLat: [-36, 26],
  },
  {
    id: 'south-atlantic',
    kind: 'ocean',
    text: { en: 'South Atlantic', es: 'Atlántico Sur' },
    paleoLonLat: [-14, -26],
  },
  {
    id: 'tethys-ocean',
    kind: 'ocean',
    text: { en: 'Tethys Ocean', es: 'Océano Tetis' },
    paleoLonLat: [56, 12],
  },
  {
    id: 'south-america',
    kind: 'landmass',
    text: { en: 'South America', es: 'Sudamérica' },
    paleoLonLat: [-43, -18],
  },
  {
    id: 'africa',
    kind: 'landmass',
    text: { en: 'Africa', es: 'África' },
    paleoLonLat: [10, 4],
  },
  {
    id: 'india',
    kind: 'landmass',
    text: { en: 'India', es: 'India' },
    paleoLonLat: [61, -24],
  },
  {
    id: 'australia',
    kind: 'landmass',
    text: { en: 'Australia', es: 'Australia' },
    paleoLonLat: [130, -48],
  },
];

export const MAASTRICHTIAN_SNAPSHOT: PaleoSnapshotRecord = {
  id: 'maastrichtian-70ma',
  title: {
    en: 'Late Cretaceous Earth (~70 Ma Model · Maastrichtian)',
    es: 'Tierra del Cretácico Tardío (Modelo ~70 Ma · Maastrichtiense)',
  },
  eraLabel: {
    en: 'Late Cretaceous · Maastrichtian',
    es: 'Cretácico Tardío · Maastrichtiense',
  },
  plateModelName: 'PALEOMAP Global Plate Model (Map 17)',
  plateModelAgeMa: 70,
  stratigraphicAgeNote: {
    en: 'Maastrichtian (~69 Ma stratigraphic assignment in Scotese & Wright 2018; nearest 5 Ma PaleoDEM slice to ~68 Ma)',
    es: 'Maastrichtiense (asignación estratigráfica de ~69 Ma en Scotese & Wright 2018; corte PaleoDEM de 5 Ma más cercano a ~68 Ma)',
  },
  intendedCollectionWindow: {
    en: '~68–66 Ma (Late Maastrichtian Western North America)',
    es: '~68–66 Ma (Maastrichtiense Tardío, Oeste de Norteamérica)',
  },
  projectionCode: 'EPSG:8857',
  tileUrlTemplate: '/tiles/maastrichtian-70ma/{z}/{x}/{y}.webp',
  overlaysPath: '/data/paleomap/maastrichtian-70ma-overlays.json',
  manifestPath: '/data/paleomap/maastrichtian-70ma-manifest.json',
  limitations: [
    {
      en: 'PALEOMAP PaleoDEMs and PaleoCoastlines publish at 5 Ma intervals (70 Ma and 65 Ma). Rather than inventing interpolated shorelines for 68 Ma, this prototype uses the internally consistent 70 Ma reconstruction (~69 Ma Maastrichtian) while distinguishing the 68–66 Ma fossil window.',
      es: 'Los modelos PaleoDEM y PaleoCoastlines de PALEOMAP se publican en intervalos de 5 Ma (70 Ma y 65 Ma). En lugar de inventar líneas de costa interpoladas para 68 Ma, este prototipo utiliza la reconstrucción internamente consistente de 70 Ma (~69 Ma Maastrichtiense) mientras distingue la ventana fósil de 68–66 Ma.',
    },
    {
      en: '70Ma_CS_v7 coastlines reflect Kocsis & Scotese (2021) maximum transgressive marine surfaces constrained by PBDB occurrences; by ~68–66 Ma, the Western Interior Seaway continued retreating south and north.',
      es: 'Las líneas de costa 70Ma_CS_v7 reflejan las superficies marinas transgresivas máximas de Kocsis & Scotese (2021) acotadas por registros de PBDB; hacia ~68–66 Ma, el Mar Interior Occidental continuó retirándose hacia el sur y el norte.',
    },
    {
      en: 'Deep abyssal ocean (>2,100 m depth) is lightly smoothed to remove artificial oceanic-plate stitching seams in synthetic Pacific seafloor grids while preserving terrestrial topography, continental shelves, and ridges.',
      es: 'El océano abisal profundo (>2.100 m de profundidad) está ligeramente suavizado para eliminar uniones artificiales entre placas oceánicas en las grillas sintéticas del fondo del Pacífico, preservando la topografía terrestre, las plataformas continentales y las dorsales.',
    },
    {
      en: 'Highlighted region boundaries represent generalized continental/paleogeographic corridors rather than pinpoint local ecosystems.',
      es: 'Los límites regionales resaltados representan corredores continentales o paleogeográficos generalizados y no ecosistemas locales puntuales.',
    },
  ],
  datasets: [
    {
      id: 'paleomap-paleodem-map17',
      title: {
        en: 'PALEOMAP Paleodigital Elevation Models (Map 17 · 6 arc-minute)',
        es: 'Modelos Paleodigitales de Elevación PALEOMAP (Mapa 17 · 6 minutos de arco)',
      },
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
          es: 'Proporciona paleoelevación y paleobatimetría en el marco tectónico de 70 Ma de PALEOMAP, clasificado por Scotese & Wright como Maastrichtiense (~69 Ma).',
        },
      },
    },
    {
      id: 'paleomap-coastlines-v7',
      title: {
        en: 'PaleoMAP PaleoCoastlines Data v7 (70Ma_CS_v7 & 70Ma_CM_v7)',
        es: 'Datos PaleoMAP PaleoCoastlines v7 (70Ma_CS_v7 y 70Ma_CM_v7)',
      },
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
          es: 'Derivado directamente del PaleoDEM de 70 Ma de PALEOMAP y ajustado con registros fósiles marinos de la Paleobiology Database para representar mares epicontinentales, incluido el Mar Interior Occidental en retroceso.',
        },
      },
    },
    {
      id: 'pbdb-maastrichtian-check',
      title: {
        en: 'Paleobiology Database (PBDB) Maastrichtian Reference Check',
        es: 'Verificación de referencia del Maastrichtiense en Paleobiology Database (PBDB)',
      },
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
          es: 'Utilizado en la Fase 0A para verificar la compatibilidad espacial entre localidades norteamericanas de dinosaurios del Maastrichtiense y la masa continental PALEOMAP de 70 Ma.',
        },
      },
    },
  ],
  labels: MAASTRICHTIAN_LABELS,
};

export const FEASIBILITY_REGION_WNA: AncientRegionRecord = {
  slug: 'western-north-america',
  snapshotId: 'maastrichtian-70ma',
  name: { en: 'Western North America', es: 'Oeste de Norteamérica' },
  paleoLandmass: { en: 'Laramidia', es: 'Laramidia' },
  ageRangeMa: [68, 66],
  hook: {
    en: 'Coastal floodplains and Cordilleran foothills bordering the retreating Western Interior Seaway.',
    es: 'Llanuras aluviales costeras y estribaciones cordilleranas al borde del Mar Interior Occidental en retroceso.',
  },
  ecologicalSummary: {
    en: 'Meandering river floodplains, cypress-sequoia lowlands, and warm coastal deltas stretched between rising Cordilleran highlands and the shrinking Western Interior Seaway.',
    es: 'Llanuras aluviales de ríos meandriformes, tierras bajas de cipreses y secuoyas, y deltas costeros cálidos se extendían entre las tierras altas cordilleranas en ascenso y el Mar Interior Occidental en contracción.',
  },
  environmentTags: [
    { en: 'Coastal floodplains', es: 'Llanuras aluviales costeras' },
    { en: 'Retreating inland seaway', es: 'Mar interior en retroceso' },
    { en: 'Subtropical conifer-angiosperm forests', es: 'Bosques subtropicales de coníferas y angiospermas' },
  ],
  mapReconstructionLabel: { en: '~70 Ma PALEOMAP (Maastrichtian)', es: '~70 Ma PALEOMAP (Maastrichtiense)' },
  fossilWindowLabel: { en: '~68–66 Ma (Hell Creek / Lance / Scollard / Frenchman)', es: '~68–66 Ma (Hell Creek / Lance / Scollard / Frenchman)' },
  caveat: {
    en: 'Regional association reflects compatible Late Maastrichtian North American age and geography; it does not imply every taxon coexisted at one locality or instant.',
    es: 'La asociación regional refleja una edad y geografía compatibles del Maastrichtiense Tardío en Norteamérica; no implica que todos los taxones coexistieran en una misma localidad o instante.',
  },
  markerPaleoLonLat: [-89, 54],
  focusBoundsPaleoLonLat: [-116, 26, -58, 66],
  featuredSpeciesSlugs: [
    'tyrannosaurus-rex',
    'triceratops-horridus',
    'edmontosaurus-annectens',
  ],
};
