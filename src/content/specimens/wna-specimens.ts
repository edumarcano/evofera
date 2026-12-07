import type { FossilSpecimenRecord } from '@/lib/schemas/science';

export const WNA_FOSSIL_SPECIMENS: FossilSpecimenRecord[] = [
  {
    id: 'usnm-555000',
    catalogNumber: 'USNM PAL 555000',
    nickname: "Nation's T. rex (Wankel rex, formerly MOR 555)",
    speciesSlug: 'tyrannosaurus-rex',
    repository: 'Smithsonian National Museum of Natural History (NMNH; USACE loan)',
    localityLabel: {
      en: 'McCone County, Montana, USA',
      es: 'Condado de McCone, Montana, EE. UU.',
    },
    formation: 'Hell Creek Formation',
    ageRangeMa: [67.2, 66],
    localityPrecision: 'county',
    coordinatesLonLat: [-105.76, 47.63],
    preservedMaterial: {
      en: 'Partial (~46%) skeleton discovered in 1988 preserving substantial skull and jaw elements, vertebrae, ribs, pelvic bones, hindlimbs, and one of the first articulated Tyrannosaurus rex forelimbs.',
      es: 'Esqueleto parcial (~46 %) descubierto en 1988 que preserva numerosos elementos del cráneo y la mandíbula, vértebras, costillas, huesos pélvicos, extremidades posteriores y una de las primeras extremidades anteriores articuladas de Tyrannosaurus rex.',
    },
    reconstructedNote: {
      en: 'Unpreserved skeletal elements are supplemented with casts in the Smithsonian David H. Koch Hall of Fossils – Deep Time dynamic mount.',
      es: 'Los elementos esqueléticos no preservados se completan con réplicas en el montaje dinámico del Salón de Fósiles David H. Koch – Deep Time del Smithsonian.',
    },
    revealsNote: {
      en: 'Directly established Tyrannosaurus rex forelimb proportions and associated cranial-postcranial anatomy in the Hell Creek Formation.',
      es: 'Estableció directamente las proporciones de la extremidad anterior y la anatomía craneal-poscraneal asociada de Tyrannosaurus rex en la Formación Hell Creek.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Museum catalog record (USNM PAL 555000) and peer-reviewed Hell Creek stratigraphic and anatomical descriptions; mapped at county centroid precision.',
      citations: [
        {
          label: 'Smithsonian National Museum of Natural History (NMNH) Catalog Record: USNM PAL 555000',
          url: 'https://n2t.net/ark:/65665/381d4ee9c-91b4-4ce0-89eb-9053746a9351',
        },
        {
          label:
            'Farlow, J. O., Smith, M. B., & Robinson, J. M. (1995). Body mass, bone "strength indicator," and cursorial potential of Tyrannosaurus rex. Journal of Vertebrate Paleontology, 15(4), 713–725.',
          url: 'https://doi.org/10.1080/02724634.1995.10011257',
          year: 1995,
        },
        {
          label:
            'Fowler, D. W. (2017). Revised geochronology, correlation, and dinosaur stratigraphic ranges of the Santonian-Maastrichtian (Late Cretaceous) formations of the Western Interior of North America. PLOS ONE, 12(11), e0188426.',
          url: 'https://doi.org/10.1371/journal.pone.0188426',
          year: 2017,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized McCone County centroid rather than restricted quarry coordinates.',
        es: 'Las coordenadas representan el centroide generalizado del condado de McCone y no las coordenadas restringidas de la cantera.',
      },
    },
  },
  {
    id: 'fmnh-pr-2081',
    catalogNumber: 'FMNH PR 2081',
    nickname: 'Sue',
    speciesSlug: 'tyrannosaurus-rex',
    repository: 'Field Museum of Natural History (FMNH)',
    localityLabel: {
      en: 'Ziebach County, South Dakota, USA',
      es: 'Condado de Ziebach, Dakota del Sur, EE. UU.',
    },
    formation: 'Hell Creek Formation',
    ageRangeMa: [67.2, 66],
    localityPrecision: 'county',
    coordinatesLonLat: [-101.66, 44.98],
    preservedMaterial: {
      en: 'Approximately 90% complete skeleton discovered August 12, 1990, preserving a CT-scanned skull, articulated vertebral series, ribs, gastralia, pelvic girdle, and limb bones with extensive healed and infectious pathologies.',
      es: 'Esqueleto completo en aproximadamente un 90 % descubierto el 12 de agosto de 1990, que conserva un cráneo escaneado por TC, serie vertebral articulada, costillas, gastralia, cintura pélvica y huesos de las extremidades con extensas patologías cicatrizadas e infecciosas.',
    },
    reconstructedNote: {
      en: 'Minor missing distal elements and a lightweight cast skull are used on the mounted skeleton while the heavy original fossil skull is displayed separately.',
      es: 'En el esqueleto montado se emplean elementos distales menores faltantes y una réplica ligera del cráneo, mientras el pesado cráneo fósil original se exhibe por separado.',
    },
    revealsNote: {
      en: 'High-resolution CT cranial anatomy, adult mass estimates, and documented bone injuries survived during life.',
      es: 'Anatomía craneal por TC de alta resolución, estimaciones de masa corporal adulta y lesiones óseas documentadas a las que sobrevivió en vida.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Monographic osteological description (Brochu 2003) and Hell Creek stratigraphic framework (Fowler 2017); mapped at county centroid precision.',
      citations: [
        {
          label:
            'Brochu, C. A. (2003). Osteology of Tyrannosaurus rex: insights from a nearly complete skeleton and high-resolution computed tomographic analysis of the skull. Journal of Vertebrate Paleontology, 22(sup4), 1–138.',
          url: 'https://doi.org/10.1080/02724634.2003.10010947',
          year: 2003,
        },
        {
          label:
            'Fowler, D. W. (2017). Revised geochronology, correlation, and dinosaur stratigraphic ranges of the Santonian-Maastrichtian (Late Cretaceous) formations of the Western Interior of North America. PLOS ONE, 12(11), e0188426.',
          url: 'https://doi.org/10.1371/journal.pone.0188426',
          year: 2017,
        },
      ],
      notes: {
        en: 'Discovered August 12, 1990; coordinates represent the generalized Ziebach County centroid.',
        es: 'Descubierto el 12 de agosto de 1990; las coordenadas representan el centroide generalizado del condado de Ziebach.',
      },
    },
  },
  {
    id: 'mor-1125',
    catalogNumber: 'MOR 1125',
    nickname: 'B-rex',
    speciesSlug: 'tyrannosaurus-rex',
    repository: 'Museum of the Rockies (MOR)',
    localityLabel: {
      en: 'Garfield County, Montana, USA',
      es: 'Condado de Garfield, Montana, EE. UU.',
    },
    formation: 'Hell Creek Formation',
    ageRangeMa: [67.2, 66],
    localityPrecision: 'county',
    coordinatesLonLat: [-106.99, 47.28],
    preservedMaterial: {
      en: 'Partial postcranial skeleton (femora, tibiae, pelvic, and vertebral elements) with disarticulated cranial elements, preserving medullary bone inside the femur and mineralized microvascular soft-tissue structures.',
      es: 'Esqueleto poscraneal parcial (fémures, tibias y elementos pélvicos y vertebrales) con elementos craneales desarticulados, que preserva hueso medular en el interior del fémur y estructuras microvasculares de tejido blando mineralizadas.',
    },
    reconstructedNote: {
      en: 'Does not preserve a complete skull or full skeleton; missing elements in comparative diagrams are inferred from other T. rex specimens, and soft-tissue molecular longevity versus diagenetic stabilization remains actively studied.',
      es: 'No conserva un cráneo completo ni un esqueleto íntegro; los elementos faltantes en diagramas comparativos se infieren a partir de otros especímenes de T. rex, y la longevidad molecular del tejido blando frente a la estabilización diagenética sigue siendo objeto de estudio activo.',
    },
    revealsNote: {
      en: 'Medullary bone tissue providing direct reproductive-status evidence in an individual Tyrannosaurus rex alongside mineralized microstructure studies.',
      es: 'Tejido de hueso medular que aporta evidencia directa del estado reproductivo en un individuo de Tyrannosaurus rex, junto con estudios de microestructuras mineralizadas.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Peer-reviewed histological and microstructural studies of MOR 1125; molecular survival vs. diagenetic stabilization mechanisms remain under ongoing scientific study.',
      citations: [
        {
          label:
            'Schweitzer, M. H., Wittmeyer, J. L., & Horner, J. R. (2005). Gender-specific reproductive tissue in ratites and Tyrannosaurus rex. Science, 308(5727), 1456–1460.',
          url: 'https://doi.org/10.1126/science.1112158',
          year: 2005,
        },
        {
          label:
            'Schweitzer, M. H., Wittmeyer, J. L., Horner, J. R., & Toporski, J. K. (2005). Soft-tissue vessels and cellular preservation in Tyrannosaurus rex. Science, 307(5717), 1952–1955.',
          url: 'https://doi.org/10.1126/science.1108397',
          year: 2005,
        },
        {
          label:
            'Schweitzer, M. H., Zheng, W., Zanno, L., Werning, S., & Sugiyama, T. (2016). Chemistry supports the identification of gender-specific reproductive tissue in Tyrannosaurus rex. Scientific Reports, 6, 23099.',
          url: 'https://doi.org/10.1038/srep23099',
          year: 2016,
        },
        {
          label:
            'Schweitzer, M. H., Moyer, A. E., & Zheng, W. (2016). Testing the hypothesis of biofilm as a source for soft tissue and cell-like structures preserved in dinosaur bone. PLOS ONE, 11(2), e0150238.',
          url: 'https://doi.org/10.1371/journal.pone.0150238',
          year: 2016,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized Garfield County centroid; disarticulated cranial elements only.',
        es: 'Las coordenadas representan el centroide generalizado del condado de Garfield; únicamente se conservan elementos craneales desarticulados.',
      },
    },
  },
  {
    id: 'usnm-2100',
    catalogNumber: 'USNM V 2100',
    speciesSlug: 'triceratops-horridus',
    repository: 'Smithsonian National Museum of Natural History (NMNH)',
    localityLabel: {
      en: 'Niobrara County (historically Converse County), Wyoming, USA',
      es: 'Condado de Niobrara (históricamente condado de Converse), Wyoming, EE. UU.',
    },
    formation: 'Lance Formation',
    ageRangeMa: [68, 66.5],
    localityPrecision: 'county',
    coordinatesLonLat: [-104.47, 43.06],
    preservedMaterial: {
      en: 'Well-preserved Triceratops horridus skull preserving the brow horns, orbits, and solid parietosquamosal frill, missing the anterior snout portion.',
      es: 'Cráneo bien preservado de Triceratops horridus que conserva los cuernos supraorbitales, las órbitas y la gola parietoescamosa maciza, aunque falta la porción anterior del hocico.',
    },
    reconstructedNote: {
      en: 'The missing anterior rostrum was restored in plaster, and the skull served as a primary cranial reference in early composite Smithsonian Triceratops mounts (USNM PAL 500000 composite framework).',
      es: 'El rostro anterior faltante fue restaurado en yeso, y el cráneo sirvió como referencia craneal principal en los primeros montajes compuestos de Triceratops del Smithsonian (armazón compuesto USNM PAL 500000).',
    },
    revealsNote: {
      en: 'Documents classic Triceratops horridus Lance Formation cranial proportions, brow-horn curvature, and solid frill anatomy.',
      es: 'Documenta las proporciones craneales clásicas de Triceratops horridus de la Formación Lance, la curvatura de los cuernos supraorbitales y la anatomía de la gola maciza.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Smithsonian NMNH specimen record (USNM V 2100) and ceratopsian ontogenetic literature; mapped at Niobrara County centroid precision.',
      citations: [
        {
          label: 'Smithsonian National Museum of Natural History (NMNH) Catalog Record: USNM V 2100',
          url: 'https://n2t.net/ark:/65665/3ad1ec3da-127e-400b-aaf9-8ec0a69b36e5',
        },
        {
          label:
            'Horner, J. R., & Goodwin, M. B. (2006). Major cranial changes during Triceratops ontogeny. Proc. R. Soc. B, 273(1602), 2757–2761.',
          url: 'https://doi.org/10.1098/rspb.2006.3643',
          year: 2006,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized Niobrara County centroid reflecting historic Converse County collection records.',
        es: 'Las coordenadas representan el centroide generalizado del condado de Niobrara, reflejando registros históricos del condado de Converse.',
      },
    },
  },
  {
    id: 'ndgs-2000',
    catalogNumber: 'NDGS 2000',
    nickname: 'Dakota',
    speciesSlug: 'edmontosaurus-annectens',
    repository: 'North Dakota Geological Survey (NDGS) State Fossil Collection',
    localityLabel: {
      en: 'Slope County, North Dakota, USA',
      es: 'Condado de Slope, Dakota del Norte, EE. UU.',
    },
    formation: 'Hell Creek Formation',
    ageRangeMa: [67.2, 66],
    localityPrecision: 'county',
    coordinatesLonLat: [-103.46, 46.45],
    preservedMaterial: {
      en: 'Articulated postcranial skeleton preserving a 3D fossilized skin envelope with tuberculate scales, midline features, keratinous ungual (hoof-like) limb sheaths, and perimortem carnivore bite marks (skull not preserved).',
      es: 'Esqueleto poscraneal articulado que conserva una envoltura de piel fosilizada en 3D con escamas tuberculadas, rasgos en la línea media, estuches ungueales queratinosos (similares a pezuñas) en las extremidades y marcas perimortem de mordeduras de carnívoros (cráneo no preservado).',
    },
    reconstructedNote: {
      en: 'Lacks a preserved skull; cranial form, living coloration, and internal organs are absent and remain reconstructed inferences.',
      es: 'Carece de cráneo preservado; la forma craneal, la coloración en vida y los órganos internos están ausentes y permanecen como inferencias reconstruidas.',
    },
    revealsNote: {
      en: 'Demonstrates that partial scavenging vented decay gases, allowing the deflated skin envelope and keratinous ungual sheaths to dry and cast in 3D prior to burial.',
      es: 'Demuestra que el carroñeo parcial liberó los gases de descomposición, permitiendo que la envoltura cutánea desinflada y los estuches ungueales queratinosos se secaran y formaran un molde en 3D antes del enterramiento.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Peer-reviewed biostratinomic and soft-tissue documentation of NDGS 2000 (Drumheller et al. 2022); mapped at Slope County centroid precision.',
      citations: [
        {
          label:
            'Drumheller, S. K., Boyd, C. A., Barnes, B. M. S., & Householder, M. L. (2022). Biostratinomic alterations of an Edmontosaurus "mummy" reveal a pathway for soft tissue preservation without invoking "exceptional conditions". PLOS ONE, 17(10), e0275240.',
          url: 'https://doi.org/10.1371/journal.pone.0275240',
          year: 2022,
        },
      ],
      notes: {
        en: 'Skull is not preserved in NDGS 2000; coordinates represent the generalized Slope County centroid.',
        es: 'El cráneo no está preservado en NDGS 2000; las coordenadas representan el centroide generalizado del condado de Slope.',
      },
    },
  },
  {
    id: 'amnh-5060',
    catalogNumber: 'AMNH 5060',
    nickname: 'Sternberg Edmontosaurus Mummy',
    speciesSlug: 'edmontosaurus-annectens',
    repository: 'American Museum of Natural History (AMNH)',
    localityLabel: {
      en: 'Niobrara County (historically Converse County), Wyoming, USA',
      es: 'Condado de Niobrara (históricamente condado de Converse), Wyoming, EE. UU.',
    },
    formation: 'Lance Formation',
    ageRangeMa: [68, 66],
    localityPrecision: 'county',
    coordinatesLonLat: [-104.47, 43.06],
    preservedMaterial: {
      en: 'Nearly complete articulated skeleton excavated in 1908 encased in extensive fossilized skin impressions across the torso, neck, and limbs.',
      es: 'Esqueleto articulado casi completo excavado en 1908, envuelto en extensas impresiones de piel fosilizada a lo largo del torso, el cuello y las extremidades.',
    },
    reconstructedNote: {
      en: 'Minor missing distal elements and unpreserved soft-tissue pigmentation and viscera remain inferred from comparative anatomy.',
      es: 'Elementos distales menores faltantes y la pigmentación de tejidos blandos y vísceras no preservadas se infieren a partir de la anatomía comparada.',
    },
    revealsNote: {
      en: 'Landmark 1908 Lance Formation specimen documenting articulated hadrosaurid posture and regional scale envelopes.',
      es: 'Espécimen emblemático de 1908 de la Formación Lance que documenta la postura articulada de hadrosáuridos y las envolturas regionales de escamas.',
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Taxonomic revision of Edmontosaurus annectens (Campione & Evans 2011) and PBDB Lance Formation occurrence records; mapped at Niobrara County centroid precision.',
      citations: [
        {
          label:
            'Campione, N. E., & Evans, D. C. (2011). Cranial growth and variation in edmontosaurs (Dinosauria: Hadrosauridae): implications for latest Cretaceous megaherbivore diversity in North America. PLOS ONE, 6(9), e25186.',
          url: 'https://doi.org/10.1371/journal.pone.0025186',
          year: 2011,
        },
        {
          label: 'Paleobiology Database (PBDB): Edmontosaurus annectens occurrences.',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=54239',
          year: 2026,
        },
      ],
      notes: {
        en: 'Coordinates represent the generalized Niobrara County centroid reflecting historic Converse County collection records.',
        es: 'Las coordenadas representan el centroide generalizado del condado de Niobrara, reflejando registros históricos del condado de Converse.',
      },
    },
  },
];
