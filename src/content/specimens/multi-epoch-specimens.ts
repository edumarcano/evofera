import type { FossilSpecimenRecord } from '@/lib/schemas/science';

export const MULTI_EPOCH_FOSSIL_SPECIMENS: FossilSpecimenRecord[] = [
  {
    id: 'usnm-4734',
    catalogNumber: 'USNM PAL 4734',
    nickname: 'Allosaurus fragilis Neotype',
    speciesSlug: 'allosaurus-fragilis',
    repository: 'Smithsonian National Museum of Natural History (NMNH)',
    localityLabel: {
      en: 'Fremont County, Colorado, USA',
      es: 'Condado de Fremont, Colorado, EE. UU.',
    },
    formation: 'Morrison Formation',
    ageRangeMa: [155, 148],
    localityPrecision: 'county',
    coordinatesLonLat: [-105.22, 38.55],
    preservedMaterial: {
      en: 'Well-preserved associated postcranial skeleton with partial cranial elements from Garden Park, formally designated as the ICZN Opinion 2486 neotype of Allosaurus fragilis.',
      es: 'Esqueleto poscraneal asociado bien preservado con elementos craneales parciales procedente de Garden Park, designado formalmente como el neotipo de Allosaurus fragilis por la Opinión 2486 de la ICZN.',
    },
    reconstructedNote: {
      en: 'Missing anterior skull elements in historical displays are supplemented from companion Morrison specimens; soft tissue and coloration are inferred.',
      es: 'Los elementos anteriores del cráneo faltantes en exhibiciones históricas se completan con especímenes acompañantes de Morrison; los tejidos blandos y la coloración son inferidos.',
    },
    revealsNote: {
      en: 'Anchors the taxonomic stability of Allosaurus fragilis across the upper Morrison Formation relative to Allosaurus jimmadseni.',
      es: 'Asegura la estabilidad taxonómica de Allosaurus fragilis en la parte superior de la Formación Morrison frente a Allosaurus jimmadseni.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'ICZN Case 3506 / Opinion 2486 neotype designation and Morrison Formation cranial-taxonomic comparisons; mapped at Fremont County centroid.',
      citations: [
        {
          label:
            'Paul, G. S., & Carpenter, K. (2010). Case 3506: Allosaurus Marsh, 1877 (Dinosauria, Theropoda): proposed conservation of usage by designation of a neotype for its type species Allosaurus fragilis Marsh, 1877. Bulletin of Zoological Nomenclature, 67(1), 53–56.',
          url: 'https://doi.org/10.21805/bzn.v67i1.a7',
          year: 2010,
        },
        {
          label:
            'Chure, D. J., & Loewen, M. A. (2020). Cranial anatomy of Allosaurus jimmadseni, a new species from the lower part of the Morrison Formation (Upper Jurassic) of Western North America. PeerJ, 8, e7803.',
          url: 'https://doi.org/10.7717/peerj.7803',
          year: 2020,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized Fremont County centroid rather than exact Garden Park quarry GPS.',
        es: 'Las coordenadas representan el centroide generalizado del condado de Fremont y no el GPS exacto de la cantera de Garden Park.',
      },
    },
  },
  {
    id: 'usnm-4934',
    catalogNumber: 'USNM PAL 4934',
    nickname: 'Morrison Mounted Stegosaurus',
    speciesSlug: 'stegosaurus-stenops',
    repository: 'Smithsonian National Museum of Natural History (NMNH)',
    localityLabel: {
      en: 'Fremont County, Colorado, USA',
      es: 'Condado de Fremont, Colorado, EE. UU.',
    },
    formation: 'Morrison Formation',
    ageRangeMa: [155, 148],
    localityPrecision: 'county',
    coordinatesLonLat: [-105.22, 38.55],
    preservedMaterial: {
      en: 'Nearly complete articulated Stegosaurus stenops holotype/reference skeleton preserving skull, alternating dorsal plates, and four tail spikes from Felch Quarry 1.',
      es: 'Esqueleto holotipo/de referencia articulado casi completo de Stegosaurus stenops que conserva el cráneo, placas dorsales alternadas y cuatro púas caudales de la cantera Felch Quarry 1.',
    },
    reconstructedNote: {
      en: 'Missing minor elements and keratin plate/spike sheaths are modeled from comparative thyreophoran anatomy.',
      es: 'Los elementos menores faltantes y las fundas queratinosas de placas y púas se modelan a partir de la anatomía comparada de tireóforos.',
    },
    revealsNote: {
      en: 'Demonstrates the staggered two-row dorsal plate arrangement rather than paired rows or flat roof-like armor.',
      es: 'Demuestra la disposición alternada en dos hileras de las placas dorsales en lugar de filas pareadas o una coraza plana en forma de tejado.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Taxonomic revision of Stegosauria (Maidment et al. 2008) and PBDB Morrison Formation records; mapped at Fremont County centroid.',
      citations: [
        {
          label:
            'Maidment, S. C. R., Norman, D. B., Barrett, P. M., & Upchurch, P. (2008). Systematics and phylogeny of Stegosauria (Dinosauria: Ornithischia). Journal of Systematic Palaeontology, 6(4), 367–407.',
          url: 'https://doi.org/10.1017/S1477201908002459',
          year: 2008,
        },
        {
          label: 'Paleobiology Database (PBDB): Stegosaurus stenops (taxon 56491).',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=56491',
          year: 2026,
        },
      ],
      notes: {
        en: 'Co-located at Fremont County centroid with USNM PAL 4734; exact Felch Quarry coordinates withheld.',
        es: 'Coubicado en el centroide del condado de Fremont junto con USNM PAL 4734; las coordenadas exactas de Felch Quarry se mantienen reservadas.',
      },
    },
  },
  {
    id: 'nhmuk-pv-r36730',
    catalogNumber: 'NHMUK PV R36730',
    nickname: 'Sophie',
    speciesSlug: 'stegosaurus-stenops',
    repository: 'Natural History Museum, London (NHMUK)',
    localityLabel: {
      en: 'Big Horn County, Wyoming, USA',
      es: 'Condado de Big Horn, Wyoming, EE. UU.',
    },
    formation: 'Morrison Formation',
    ageRangeMa: [155, 148],
    localityPrecision: 'county',
    coordinatesLonLat: [-107.98, 44.52],
    preservedMaterial: {
      en: 'Exceptionally complete (~85% by bone count) articulated young-adult Stegosaurus stenops skeleton preserving 360+ bones including skull, 18 recovered dorsal plates (19 inferred in life), and four caudal spikes.',
      es: 'Esqueleto articulado excepcionalmente completo (~85 % por recuento óseo) de un adulto joven de Stegosaurus stenops que conserva más de 360 huesos, incluidos el cráneo, 18 placas dorsales recuperadas (19 inferidas en vida) y cuatro púas caudales.',
    },
    reconstructedNote: {
      en: 'Minor missing phalanges and soft-tissue body mass envelopes are reconstructed via 3D volumetric laser-scan modeling.',
      es: 'Las falanges menores faltantes y las envolventes de masa corporal de tejidos blandos se reconstruyen mediante modelado volumétrico 3D por escaneo láser.',
    },
    revealsNote: {
      en: 'Enabled volumetric body-mass, center-of-mass, and detailed postcranial osteological quantification of Stegosaurus stenops.',
      es: 'Permitió cuantificar volumétricamente la masa corporal, el centro de masa y la osteología poscraneal detallada de Stegosaurus stenops.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Full osteological monograph of NHMUK PV R36730 (Maidment et al. 2015); mapped at Big Horn County centroid.',
      citations: [
        {
          label:
            'Maidment, S. C. R., Brassey, C., & Barrett, P. M. (2015). The postcranial skeleton of an exceptionally complete individual of the plated dinosaur Stegosaurus stenops (Dinosauria: Thyreophora) from the Upper Jurassic Morrison Formation of Wyoming, U.S.A. PLOS ONE, 10(10), e0138352.',
          url: 'https://doi.org/10.1371/journal.pone.0138352',
          year: 2015,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized Big Horn County centroid.',
        es: 'Las coordenadas representan el centroide generalizado del condado de Big Horn.',
      },
    },
  },
  {
    id: 'pvsj-407',
    catalogNumber: 'PVSJ 407',
    speciesSlug: 'herrerasaurus-ischigualastensis',
    repository: 'Museo de Ciencias Naturales, Universidad Nacional de San Juan (UNSJ)',
    localityLabel: {
      en: 'Ischigualasto Provincial Park, San Juan, Argentina',
      es: 'Parque Provincial Ischigualasto, San Juan, Argentina',
    },
    formation: 'Ischigualasto Formation',
    ageRangeMa: [231.4, 227],
    localityPrecision: 'formation',
    coordinatesLonLat: [-68.0, -30.07],
    preservedMaterial: {
      en: 'Complete articulated skull and nearly complete skeleton preserving the intramandibular jaw joint, serrated teeth, and elongated three-fingered grasping hands.',
      es: 'Cráneo articulado completo y esqueleto casi completo que conserva la articulación mandibular intramandibular, dientes aserrados y manos prensiles alargadas de tres dedos.',
    },
    reconstructedNote: {
      en: 'Matrix-obscured internal surfaces and soft-tissue musculature/integument are inferred from comparative archosaurian anatomy.',
      es: 'Las superficies internas ocultas por la matriz rocosa y la musculatura o tegumento de tejidos blandos se infieren a partir de la anatomía comparada de arcosaurios.',
    },
    revealsNote: {
      en: 'Provided the first complete cranial anatomy of Herrerasaurus, clarifying early saurischian jaw mechanics and cursorial predatory adaptations.',
      es: 'Aportó la primera anatomía craneal completa de Herrerasaurus, aclarando la mecánica mandibular y las adaptaciones depredadoras cursoriales de los primeros saurisquios.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Primary cranial/skeletal description (Sereno & Novas 1992) and Ischigualasto radiometric tuff stratigraphy (Martínez et al. 2011); mapped at formation centroid.',
      citations: [
        {
          label:
            'Sereno, P. C., & Novas, F. E. (1992). The complete skull and skeleton of an early dinosaur. Science, 258(5085), 1137–1140.',
          url: 'https://doi.org/10.1126/science.258.5085.1137',
          year: 1992,
        },
        {
          label:
            'Martínez, R. N., Sereno, P. C., Alcober, O. A., Colombi, C. E., Renne, P. R., Montañez, I. P., & Currie, B. S. (2011). A basal dinosaur from the dawn of the dinosaur era in southwestern Pangaea. Science, 331(6014), 206–210.',
          url: 'https://doi.org/10.1126/science.1198467',
          year: 2011,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized Ischigualasto Formation centroid in San Juan Province.',
        es: 'Las coordenadas representan el centroide generalizado de la Formación Ischigualasto en la provincia de San Juan.',
      },
    },
  },
  {
    id: 'pvsj-512',
    catalogNumber: 'PVSJ 512',
    nickname: 'Eoraptor Holotype',
    speciesSlug: 'eoraptor-lunensis',
    repository: 'Museo de Ciencias Naturales, Universidad Nacional de San Juan (UNSJ)',
    localityLabel: {
      en: 'Ischigualasto Provincial Park, San Juan, Argentina',
      es: 'Parque Provincial Ischigualasto, San Juan, Argentina',
    },
    formation: 'Ischigualasto Formation',
    ageRangeMa: [231.4, 227],
    localityPrecision: 'formation',
    coordinatesLonLat: [-68.0, -30.07],
    preservedMaterial: {
      en: 'Nearly complete articulated ~1 m skeleton and skull preserving heterodont dentition (both blade-like and leaf-shaped teeth) and hollow limb bones.',
      es: 'Esqueleto y cráneo articulados casi completos de ~1 m que conservan dentición heterodonta (tanto dientes en forma de cuchilla como en forma de hoja) y huesos huecos en las extremidades.',
    },
    reconstructedNote: {
      en: 'Soft tissues, coloration, and precise phylogenetic node placement (basal theropod vs. early sauropodomorph/saurischian) remain inferred or contested.',
      es: 'Los tejidos blandos, la coloración y la ubicación nodal filogenética precisa (terópodo basal frente a sauropodomorfo o saurisquio temprano) siguen siendo inferidos o debatidos.',
    },
    revealsNote: {
      en: 'Documents mosaic ancestral traits near the earliest evolutionary divergence of saurischian dinosaurs in the Carnian.',
      es: 'Documenta un mosaico de rasgos ancestrales cerca de la divergencia evolutiva más temprana de los dinosaurios saurisquios en el Carniense.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Holotype description (Sereno et al. 1993) and Ischigualasto stratigraphic framework (Martínez et al. 2011); mapped at formation centroid.',
      citations: [
        {
          label:
            'Sereno, P. C., Forster, C. A., Rogers, R. R., & Monetta, A. M. (1993). Primitive dinosaur skeleton from Argentina and the early evolution of Dinosauria. Nature, 361, 64–66.',
          url: 'https://doi.org/10.1038/361064a0',
          year: 1993,
        },
        {
          label:
            'Martínez, R. N., Sereno, P. C., Alcober, O. A., Colombi, C. E., Renne, P. R., Montañez, I. P., & Currie, B. S. (2011). A basal dinosaur from the dawn of the dinosaur era in southwestern Pangaea. Science, 331(6014), 206–210.',
          url: 'https://doi.org/10.1126/science.1198467',
          year: 2011,
        },
      ],
      notes: {
        en: 'Co-located at Ischigualasto Formation centroid with PVSJ 407.',
        es: 'Coubicado en el centroide de la Formación Ischigualasto junto con PVSJ 407.',
      },
    },
  },
];
