import type { MediaAssetRecord } from '@/lib/schemas/science';

export const MULTI_EPOCH_MEDIA_ASSETS: MediaAssetRecord[] = [
  {
    id: 'allosaurus-fragilis-paleoart',
    kind: 'paleoart',
    src: '/media/species/allosaurus-fragilis.webp',
    alt: {
      en: 'Living reconstruction of Allosaurus fragilis moving across a semi-arid Late Jurassic Morrison floodplain savanna.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration of Allosaurus fragilis in Late Jurassic Morrison Formation lowlands.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl: 'https://doi.org/10.7717/peerj.7803',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical basis: Chure & Loewen (2020) and USNM PAL 4734 Morrison osteology.',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration grounded in Allosaurus fragilis lacrimal crest morphology, three-fingered forelimb proportions, and Morrison Formation paleoecology.',
      citations: [
        {
          label:
            'Chure, D. J., & Loewen, M. A. (2020). Cranial anatomy of Allosaurus jimmadseni, a new species from the lower part of the Morrison Formation (Upper Jurassic) of Western North America. PeerJ, 8, e7803.',
          url: 'https://doi.org/10.7717/peerj.7803',
          year: 2020,
        },
      ],
      notes: {
        en: 'Skin texture, coloration, and atmospheric vegetation are artistic inferences rather than directly preserved traits.',
      },
    },
  },
  {
    id: 'stegosaurus-stenops-paleoart',
    kind: 'paleoart',
    src: '/media/species/stegosaurus-stenops.webp',
    alt: {
      en: 'Living reconstruction of Stegosaurus stenops walking through Late Jurassic Morrison fern-conifer savanna.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration of Stegosaurus stenops showing alternating dorsal plates and paired tail spikes.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl: 'https://doi.org/10.1371/journal.pone.0138352',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical basis: Maidment et al. (2015) NHMUK PV R36730 ("Sophie") & USNM PAL 4934.',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration reflecting alternating diamond-shaped dorsal plates and four caudal osteoderm spikes documented in Stegosaurus stenops.',
      citations: [
        {
          label:
            'Maidment, S. C. R., Brassey, C., & Barrett, P. M. (2015). The postcranial skeleton of an exceptionally complete individual of the plated dinosaur Stegosaurus stenops (Dinosauria: Thyreophora) from the Upper Jurassic Morrison Formation of Wyoming, U.S.A. PLOS ONE, 10(10), e0138352.',
          url: 'https://doi.org/10.1371/journal.pone.0138352',
          year: 2015,
        },
      ],
      notes: {
        en: 'Disclosure: this concept plate renders the caudal spikes slightly upward-tilted; articulated osteology indicates a flatter, more laterally splayed tail-spike orientation in life. Plate coloration and keratin sheath thickness are inferred.',
      },
    },
  },
  {
    id: 'herrerasaurus-ischigualastensis-paleoart',
    kind: 'paleoart',
    src: '/media/species/herrerasaurus-ischigualastensis.webp',
    alt: {
      en: 'Living reconstruction of Herrerasaurus ischigualastensis crossing a Late Triassic volcanic ash floodplain in southwestern Gondwana.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration of Herrerasaurus ischigualastensis in the Carnian Ischigualasto Rift Valley.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl: 'https://doi.org/10.1126/science.258.5085.1137',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical basis: Sereno & Novas (1992) PVSJ 407 cranial & postcranial descriptions.',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration grounded in PVSJ 407 skeletal proportions, intramandibular jaw joint, and grasping manual claws.',
      citations: [
        {
          label:
            'Sereno, P. C., & Novas, F. E. (1992). The complete skull and skeleton of an early dinosaur. Science, 258(5085), 1137–1140.',
          url: 'https://doi.org/10.1126/science.258.5085.1137',
          year: 1992,
        },
      ],
      notes: {
        en: 'Integumentary texture, coloration, and exact posture are inferred rather than preserved in Ischigualasto fossils.',
      },
    },
  },
  {
    id: 'eoraptor-lunensis-paleoart',
    kind: 'paleoart',
    src: '/media/species/eoraptor-lunensis.webp',
    alt: {
      en: 'Living reconstruction of Eoraptor lunensis foraging beside Late Triassic horsetails and ferns in the Ischigualasto Rift Valley.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration of the small (~1 m) early saurischian Eoraptor lunensis.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl: 'https://doi.org/10.1038/361064a0',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical basis: Sereno et al. (1993) & Martínez et al. (2011) PVSJ 512.',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration reflecting the ~1 m cursorial body plan and heterodont skull of PVSJ 512.',
      citations: [
        {
          label:
            'Sereno, P. C., Forster, C. A., Rogers, R. R., & Monetta, A. M. (1993). Primitive dinosaur skeleton from Argentina and the early evolution of Dinosauria. Nature, 361, 64–66.',
          url: 'https://doi.org/10.1038/361064a0',
          year: 1993,
        },
      ],
      notes: {
        en: 'Coloration and integument are inferred; phylogenetic position near basal Theropoda vs. basal Sauropodomorpha remains actively studied.',
      },
    },
  },
];
