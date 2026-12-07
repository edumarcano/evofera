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
    },
    formation: 'Morrison Formation',
    ageRangeMa: [155, 148],
    localityPrecision: 'county',
    coordinatesLonLat: [-105.22, 38.55],
    preservedMaterial: {
      en: 'Well-preserved associated postcranial skeleton with partial cranial elements from Garden Park, formally designated as the ICZN Opinion 2486 neotype of Allosaurus fragilis.',
    },
    reconstructedNote: {
      en: 'Missing anterior skull elements in historical displays are supplemented from companion Morrison specimens; soft tissue and coloration are inferred.',
    },
    revealsNote: {
      en: 'Anchors the taxonomic stability of Allosaurus fragilis across the upper Morrison Formation relative to Allosaurus jimmadseni.',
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
    },
    formation: 'Morrison Formation',
    ageRangeMa: [155, 148],
    localityPrecision: 'county',
    coordinatesLonLat: [-105.22, 38.55],
    preservedMaterial: {
      en: 'Nearly complete articulated Stegosaurus stenops holotype/reference skeleton preserving skull, alternating dorsal plates, and four tail spikes from Felch Quarry 1.',
    },
    reconstructedNote: {
      en: 'Missing minor elements and keratin plate/spike sheaths are modeled from comparative thyreophoran anatomy.',
    },
    revealsNote: {
      en: 'Demonstrates the staggered two-row dorsal plate arrangement rather than paired rows or flat roof-like armor.',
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
    },
    formation: 'Morrison Formation',
    ageRangeMa: [155, 148],
    localityPrecision: 'county',
    coordinatesLonLat: [-107.98, 44.52],
    preservedMaterial: {
      en: 'Exceptionally complete (~85% by bone count) articulated young-adult Stegosaurus stenops skeleton preserving 360+ bones including skull, 18 recovered dorsal plates (19 inferred in life), and four caudal spikes.',
    },
    reconstructedNote: {
      en: 'Minor missing phalanges and soft-tissue body mass envelopes are reconstructed via 3D volumetric laser-scan modeling.',
    },
    revealsNote: {
      en: 'Enabled volumetric body-mass, center-of-mass, and detailed postcranial osteological quantification of Stegosaurus stenops.',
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
    },
    formation: 'Ischigualasto Formation',
    ageRangeMa: [231.4, 227],
    localityPrecision: 'formation',
    coordinatesLonLat: [-68.0, -30.07],
    preservedMaterial: {
      en: 'Complete articulated skull and nearly complete skeleton preserving the intramandibular jaw joint, serrated teeth, and elongated three-fingered grasping hands.',
    },
    reconstructedNote: {
      en: 'Matrix-obscured internal surfaces and soft-tissue musculature/integument are inferred from comparative archosaurian anatomy.',
    },
    revealsNote: {
      en: 'Provided the first complete cranial anatomy of Herrerasaurus, clarifying early saurischian jaw mechanics and cursorial predatory adaptations.',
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
    },
    formation: 'Ischigualasto Formation',
    ageRangeMa: [231.4, 227],
    localityPrecision: 'formation',
    coordinatesLonLat: [-68.0, -30.07],
    preservedMaterial: {
      en: 'Nearly complete articulated ~1 m skeleton and skull preserving heterodont dentition (both blade-like and leaf-shaped teeth) and hollow limb bones.',
    },
    reconstructedNote: {
      en: 'Soft tissues, coloration, and precise phylogenetic node placement (basal theropod vs. early sauropodomorph/saurischian) remain inferred or contested.',
    },
    revealsNote: {
      en: 'Documents mosaic ancestral traits near the earliest evolutionary divergence of saurischian dinosaurs in the Carnian.',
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
      },
    },
  },
];
