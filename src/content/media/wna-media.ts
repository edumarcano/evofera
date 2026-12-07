import type { MediaAssetRecord } from '@/lib/schemas/science';

export const WNA_MEDIA_ASSETS: MediaAssetRecord[] = [
  {
    id: 'tyrannosaurus-rex-paleoart',
    kind: 'paleoart',
    src: '/media/species/tyrannosaurus-rex.webp',
    alt: {
      en: 'Living reconstruction of Tyrannosaurus rex moving through a misty Late Cretaceous coastal floodplain forest in Laramidia.',
      es: 'Reconstrucción en vida de Tyrannosaurus rex desplazándose por un bosque costero de llanura aluvial con bruma del Cretácico Tardío en Laramidia.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration depicting an adult Tyrannosaurus rex in Late Maastrichtian coastal lowlands.',
      es: 'Ilustración conceptual provisional guiada por referencias que representa a un Tyrannosaurus rex adulto en tierras bajas costeras del Maastrichtiense Tardío.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl:
        'https://commons.wikimedia.org/wiki/File:Life_reconstruction_of_Tyrannosaurus_rex_specimen_TMP_1981.006.0001_(%22Black_Beauty%22).png',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical profile reference: Connor Ashbridge, TMP 1981.006.0001 reconstruction (CC BY 4.0, Wikimedia Commons).',
      derivativesPermitted: true,
      rightsNotes:
        'Stored at /media/species/tyrannosaurus-rex.webp as a provisional reference-guided concept illustration; sourceUrl cites the open-licensed anatomical reference used for proportions.',
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration grounded in mature Tyrannosaurus rex skeletal proportions (TMP 1981.006.0001) and Hell Creek / Scollard floodplain paleoecology.',
      citations: [
        {
          label:
            'Carr, T. D. (2020). A high-resolution growth series of Tyrannosaurus rex obtained from multiple lines of evidence. PeerJ, 8, e9192.',
          url: 'https://doi.org/10.7717/peerj.9192',
          year: 2020,
        },
        {
          label:
            'Connor Ashbridge (Wikimedia Commons): Life reconstruction of Tyrannosaurus rex specimen TMP 1981.006.0001 ("Black Beauty") (CC BY 4.0).',
          url: 'https://commons.wikimedia.org/wiki/File:Life_reconstruction_of_Tyrannosaurus_rex_specimen_TMP_1981.006.0001_(%22Black_Beauty%22).png',
        },
      ],
      notes: {
        en: 'Soft-tissue integument, coloration, and atmospheric vegetation are artistic inferences rather than directly preserved traits.',
        es: 'El tegumento de tejidos blandos, la coloración y la vegetación atmosférica son inferencias artísticas y no rasgos preservados directamente.',
      },
    },
  },
  {
    id: 'triceratops-horridus-paleoart',
    kind: 'paleoart',
    src: '/media/species/triceratops-horridus.webp',
    alt: {
      en: 'Living reconstruction of Triceratops horridus foraging along a vegetated river margin in Late Cretaceous western North America.',
      es: 'Reconstrucción en vida de Triceratops horridus alimentándose junto a una ribera con vegetación del Cretácico Tardío en el oeste de Norteamérica.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration showing the broad solid frill, long brow horns, and modest nasal horn typical of Triceratops horridus.',
      es: 'Ilustración conceptual provisional guiada por referencias que muestra la amplia gola maciza, los largos cuernos supraorbitales y el modesto cuerno nasal propios de Triceratops horridus.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Triceratops_TD.png',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical profile reference: TotalDino, Triceratops horridus restoration (CC BY 4.0, Wikimedia Commons).',
      derivativesPermitted: true,
      rightsNotes:
        'Stored at /media/species/triceratops-horridus.webp as a provisional reference-guided concept illustration; sourceUrl cites the open-licensed anatomical reference used for proportions.',
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration reflecting lower-to-middle Hell Creek Triceratops horridus cranial proportions (elongated rostrum, smaller nasal horn, solid parietosquamosal frill).',
      citations: [
        {
          label:
            'Scannella, J. B., Fowler, D. W., Goodwin, M. B., & Horner, J. R. (2014). Evolutionary trends in Triceratops from the Hell Creek Formation, Montana. PNAS, 111(28), 10245–10250.',
          url: 'https://doi.org/10.1073/pnas.1313334111',
          year: 2014,
        },
        {
          label:
            'Horner, J. R., & Goodwin, M. B. (2006). Major cranial changes during Triceratops ontogeny. Proc. R. Soc. B, 273(1602), 2757–2761.',
          url: 'https://doi.org/10.1098/rspb.2006.3643',
          year: 2006,
        },
        {
          label:
            'TotalDino (Wikimedia Commons): Triceratops horridus life restoration (CC BY 4.0).',
          url: 'https://commons.wikimedia.org/wiki/File:Triceratops_TD.png',
        },
      ],
      notes: {
        en: 'Skin patterning, coloration, and horn-sheath length beyond the bony horn cores are inferred.',
        es: 'El patrón cutáneo, la coloración y la longitud de las fundas queratinosas más allá de los núcleos óseos de los cuernos son inferidos.',
      },
    },
  },
  {
    id: 'edmontosaurus-annectens-paleoart',
    kind: 'paleoart',
    src: '/media/species/edmontosaurus-annectens.webp',
    alt: {
      en: 'Living reconstruction of Edmontosaurus annectens walking quadrupedally across a Late Maastrichtian coastal delta plain.',
      es: 'Reconstrucción en vida de Edmontosaurus annectens caminando de forma cuadrúpeda por una llanura deltaica costera del Maastrichtiense Tardío.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Provisional reference-guided concept illustration informed by skeletal and skin-impression ("mummy") specimens of Edmontosaurus annectens.',
      es: 'Ilustración conceptual provisional guiada por referencias e informada por especímenes esqueléticos y con impresiones cutáneas («momias») de Edmontosaurus annectens.',
    },
    isConceptIllustration: true,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Evofera Concept Illustration (Reference-Guided)',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Edmontosaurus_annectens.png',
      attributionRequired: true,
      attributionText:
        'Evofera reference-guided concept illustration (CC BY 4.0); anatomical profile reference: Connor Ashbridge, Edmontosaurus annectens reconstruction (CC BY 4.0, Wikimedia Commons).',
      derivativesPermitted: true,
      rightsNotes:
        'Stored at /media/species/edmontosaurus-annectens.webp as a provisional reference-guided concept illustration; sourceUrl cites the open-licensed anatomical reference used for proportions.',
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'provisional',
      evidenceBasis:
        'Provisional reference-guided concept illustration grounded in Edmontosaurus annectens cranial proportions and preserved integument envelopes (tuberculate scales and midline ridge).',
      citations: [
        {
          label:
            'Campione, N. E., & Evans, D. C. (2011). Cranial growth and variation in edmontosaurs (Dinosauria: Hadrosauridae): implications for latest Cretaceous megaherbivore diversity in North America. PLOS ONE, 6(9), e25186.',
          url: 'https://doi.org/10.1371/journal.pone.0025186',
          year: 2011,
        },
        {
          label:
            'Drumheller, S. K., Boyd, C. A., Barnes, B. M. S., & Householder, M. L. (2022). Biostratinomic alterations of an Edmontosaurus "mummy" reveal a pathway for soft tissue preservation without invoking "exceptional conditions". PLOS ONE, 17(10), e0275240.',
          url: 'https://doi.org/10.1371/journal.pone.0275240',
          year: 2022,
        },
        {
          label:
            'Connor Ashbridge (Wikimedia Commons): Edmontosaurus annectens life reconstruction (CC BY 4.0).',
          url: 'https://commons.wikimedia.org/wiki/File:Edmontosaurus_annectens.png',
        },
      ],
      notes: {
        en: 'Scale distribution follows preserved skin impressions, whereas coloration and soft-tissue shading remain inferred.',
        es: 'La distribución de las escamas sigue las impresiones cutáneas preservadas, mientras que la coloración y el sombreado de tejidos blandos siguen siendo inferidos.',
      },
    },
  },
  {
    id: 'tyrannosaurus-rex-silhouette',
    kind: 'silhouette',
    src: '/media/silhouettes/tyrannosaurus-rex.svg',
    alt: {
      en: 'Side-profile silhouette of Tyrannosaurus rex.',
      es: 'Silueta de perfil lateral de Tyrannosaurus rex.',
    },
    aspectHint: 'landscape',
    isConceptIllustration: false,
    legalRights: {
      license: 'CC0 1.0 Universal',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      creator: 'Richard Rich',
      sourceUrl: 'https://www.phylopic.org/images/ccb9b896-20b5-4e0b-8979-001742a884c5',
      attributionRequired: false,
      attributionText: 'Richard Rich via PhyloPic (CC0 1.0 Public Domain Dedication).',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'verified',
      evidenceBasis:
        'Verified PhyloPic v2 taxonomic silhouette assigned to Tyrannosaurus rex (build 564).',
      citations: [
        {
          label: 'PhyloPic: Tyrannosaurus rex silhouette by Richard Rich (CC0 1.0)',
          url: 'https://www.phylopic.org/images/ccb9b896-20b5-4e0b-8979-001742a884c5',
        },
      ],
    },
  },
  {
    id: 'triceratops-horridus-silhouette',
    kind: 'silhouette',
    src: '/media/silhouettes/triceratops-horridus.svg',
    alt: {
      en: 'Side-profile silhouette of Triceratops horridus.',
      es: 'Silueta de perfil lateral de Triceratops horridus.',
    },
    aspectHint: 'landscape',
    isConceptIllustration: false,
    legalRights: {
      license: 'CC0 1.0 Universal',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      creator: 'Marie Aimée ALLARD',
      sourceUrl: 'https://www.phylopic.org/images/740d02b9-d790-4931-ab2b-b3bc13a88a1b',
      attributionRequired: false,
      attributionText: 'Marie Aimée ALLARD via PhyloPic (CC0 1.0 Public Domain Dedication).',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'verified',
      evidenceBasis:
        'Verified PhyloPic v2 taxonomic silhouette assigned to Triceratops horridus (build 564).',
      citations: [
        {
          label: 'PhyloPic: Triceratops horridus silhouette by Marie Aimée ALLARD (CC0 1.0)',
          url: 'https://www.phylopic.org/images/740d02b9-d790-4931-ab2b-b3bc13a88a1b',
        },
      ],
    },
  },
  {
    id: 'edmontosaurus-annectens-silhouette',
    kind: 'silhouette',
    src: '/media/silhouettes/edmontosaurus-annectens.svg',
    alt: {
      en: 'Side-profile silhouette of Edmontosaurus annectens.',
      es: 'Silueta de perfil lateral de Edmontosaurus annectens.',
    },
    aspectHint: 'landscape',
    isConceptIllustration: false,
    legalRights: {
      license: 'CC0 1.0 Universal',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      creator: 'artrociraptor',
      sourceUrl: 'https://www.phylopic.org/images/b077bbf7-1d16-4ce2-a54d-05d9aeb37543',
      attributionRequired: false,
      attributionText: 'artrociraptor via PhyloPic (CC0 1.0 Public Domain Dedication).',
      derivativesPermitted: true,
    },
    scientificEvaluation: {
      status: 'inferred',
      verificationState: 'verified',
      evidenceBasis:
        'Verified PhyloPic v2 taxonomic silhouette assigned to Edmontosaurus annectens (build 564).',
      citations: [
        {
          label: 'PhyloPic: Edmontosaurus annectens silhouette by artrociraptor (CC0 1.0)',
          url: 'https://www.phylopic.org/images/b077bbf7-1d16-4ce2-a54d-05d9aeb37543',
        },
      ],
    },
  },
];
