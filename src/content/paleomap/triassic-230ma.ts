import type {
  AncientRegionRecord,
  CartographicLabel,
  PaleoSnapshotRecord,
} from '@/lib/schemas/science';

export const TRIASSIC_230MA_LABELS: CartographicLabel[] = [
  {
    id: 'pangaea',
    kind: 'landmass',
    text: { en: 'Pangaea', es: 'Pangea' },
    paleoLonLat: [8, 14],
  },
  {
    id: 'sw-gondwana',
    kind: 'landmass',
    text: { en: 'SW Gondwana', es: 'Gondwana SO' },
    paleoLonLat: [-34, -42],
  },
  {
    id: 'panthalassic-ocean-triassic',
    kind: 'ocean',
    text: { en: 'Panthalassic Ocean', es: 'Océano Pantalásico' },
    paleoLonLat: [-128, 0],
  },
  {
    id: 'tethys-ocean-triassic',
    kind: 'ocean',
    text: { en: 'Tethys Ocean', es: 'Océano Tetis' },
    paleoLonLat: [62, -6],
  },
];

export const TRIASSIC_230MA_SNAPSHOT: PaleoSnapshotRecord = {
  id: 'late-triassic-230ma',
  title: {
    en: 'Late Triassic Earth (~230 Ma Model · Carnian)',
    es: 'Tierra del Triásico Tardío (Modelo ~230 Ma · Carniense)',
  },
  eraLabel: {
    en: 'Late Triassic · Carnian Pangaea',
    es: 'Triásico Tardío · Pangea Carniense',
  },
  plateModelName: 'PALEOMAP Global Plate Model (Map 46)',
  plateModelAgeMa: 230,
  stratigraphicAgeNote: {
    en: 'Carnian (~230 Ma PALEOMAP Map 46; PALEOMAP Coastlines publishes at 230 Ma and 220 Ma rather than 225 Ma, pairing cleanly with ~231.4–225.9 Ma Ischigualasto strata)',
    es: 'Carniense (PALEOMAP Mapa 46 de ~230 Ma; PALEOMAP Coastlines publica en 230 Ma y 220 Ma en lugar de 225 Ma, emparejándose de forma coherente con los estratos de Ischigualasto de ~231.4–225.9 Ma)',
  },
  intendedCollectionWindow: {
    en: '~231.4–225.9 Ma (Ischigualasto Formation, NW Argentina)',
    es: '~231.4–225.9 Ma (Formación Ischigualasto, NO de Argentina)',
  },
  projectionCode: 'EPSG:8857',
  tileUrlTemplate: '/tiles/late-triassic-230ma/{z}/{x}/{y}.webp',
  overlaysPath: '/data/paleomap/late-triassic-230ma-overlays.json',
  manifestPath: '/data/paleomap/late-triassic-230ma-manifest.json',
  limitations: [
    {
      en: 'PALEOMAP Coastlines publishes at 230 Ma and 220 Ma rather than 225 Ma; Evofera uses the exact 230 Ma DEM (Map 46) and coastline slice (230Ma_CS_v7) without inventing an interpolated 225 Ma shoreline.',
      es: 'PALEOMAP Coastlines se publica en 230 Ma y 220 Ma en lugar de 225 Ma; Evofera utiliza exactamente el DEM de 230 Ma (Mapa 46) y el corte de línea de costa (230Ma_CS_v7) sin inventar una costa interpolada para 225 Ma.',
    },
    {
      en: 'The ~231.4–225.9 Ma Carnian Ischigualasto Formation fauna lies directly within this 230 Ma plate-tectonic window on southwestern Pangaea.',
      es: 'La fauna carniense de la Formación Ischigualasto (~231.4–225.9 Ma) se sitúa directamente dentro de esta ventana tectónica de 230 Ma en el suroeste de Pangea.',
    },
    {
      en: 'Highlighted Ischigualasto Rift Valley marker represents generalized rift-basin paleogeography in southwestern Gondwana.',
      es: 'El marcador resaltado del Valle del Rift de Ischigualasto representa una paleogeografía generalizada de cuenca de rift en el suroeste de Gondwana.',
    },
  ],
  datasets: [
    {
      id: 'paleomap-paleodem-map46',
      title: {
        en: 'PALEOMAP Paleodigital Elevation Models (Map 46 · 6 arc-minute)',
        es: 'Modelos Paleodigitales de Elevación PALEOMAP (Mapa 46 · 6 minutos de arco)',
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
        modelName: 'PALEOMAP Global Plate Model (Map 46, 230 Ma)',
        resolution: '0.1° × 0.1° (6 arc-minutes)',
        notes: {
          en: 'Provides global paleoelevation and bathymetry on the 230 Ma Carnian Pangaea plate frame.',
          es: 'Proporciona paleoelevación y batimetría global en el marco tectónico de Pangea del Carniense de 230 Ma.',
        },
      },
    },
    {
      id: 'paleomap-coastlines-230ma-v7',
      title: {
        en: 'PaleoMAP PaleoCoastlines Data v7 (230Ma_CS_v7 & 230Ma_CM_v7)',
        es: 'Datos PaleoMAP PaleoCoastlines v7 (230Ma_CS_v7 y 230Ma_CM_v7)',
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
        modelName: 'PALEOMAP 230 Ma (PBDB-adjusted coastlines & -1400 m margins)',
        resolution: 'Vector polygons',
        notes: {
          en: 'Exact 230 Ma coastline dataset paired directly with Map 46 without unverified temporal interpolation.',
          es: 'Conjunto de datos de líneas de costa exacto de 230 Ma emparejado directamente con el Mapa 46 sin interpolación temporal no verificada.',
        },
      },
    },
  ],
  labels: TRIASSIC_230MA_LABELS,
};

export const ISCHIGUALASTO_REGION: AncientRegionRecord = {
  slug: 'ischigualasto-basin',
  snapshotId: 'late-triassic-230ma',
  name: { en: 'Ischigualasto Rift Valley', es: 'Valle del Rift de Ischigualasto' },
  paleoLandmass: { en: 'Southwestern Gondwana (Pangaea)', es: 'Gondwana Suroccidental (Pangea)' },
  ageRangeMa: [231.4, 225.9],
  hook: {
    en: 'Volcanically active alluvial rift basins in southwestern Pangaea preserving some of the earliest known dinosaurs.',
    es: 'Cuencas aluviales de rift volcánicamente activas en el suroeste de Pangea que preservan algunos de los dinosaurios más antiguos conocidos.',
  },
  ecologicalSummary: {
    en: 'Warm, seasonally humid rift-valley rivers and volcanic ash-rich floodplains where early saurischian dinosaurs remained subordinate in abundance to rhynchosaurs, dicynodonts, and pseudosuchian archosaurs.',
    es: 'Ríos de valle de rift cálidos y estacionalmente húmedos y llanuras aluviales ricas en ceniza volcánica, donde los primeros dinosaurios saurisquios permanecieron subordinados en abundancia frente a rincosaurios, dicinodontos y arcosaurios pseudosuquios.',
  },
  environmentTags: [
    { en: 'Continental rift valley', es: 'Valle de rift continental' },
    { en: 'Volcanic ash floodplains', es: 'Llanuras aluviales con ceniza volcánica' },
    { en: 'Early dinosaur radiation', es: 'Radiación temprana de dinosaurios' },
  ],
  mapReconstructionLabel: { en: '~230 Ma PALEOMAP (Map 46)', es: '~230 Ma PALEOMAP (Mapa 46)' },
  fossilWindowLabel: { en: '~231.4–225.9 Ma (Ischigualasto Formation)', es: '~231.4–225.9 Ma (Formación Ischigualasto)' },
  caveat: {
    en: 'Radiometric tuff ages constrain Ischigualasto deposition to ~231.4–225.9 Ma; early dinosaurs were minor faunal components alongside dominant non-dinosaurian tetrapods.',
    es: 'Las edades radiométricas de tobas acotan la sedimentación de Ischigualasto a ~231.4–225.9 Ma; los dinosaurios tempranos eran componentes faunísticos minoritarios junto a tetrápodos no dinosaurianos dominantes.',
  },
  markerPaleoLonLat: [-36.2, -46.5],
  focusBoundsPaleoLonLat: [-66, -64, -8, -24],
  featuredSpeciesSlugs: ['herrerasaurus-ischigualastensis', 'eoraptor-lunensis'],
};
