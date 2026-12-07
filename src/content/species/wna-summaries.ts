import type { SpeciesCollectionSummary } from '@/lib/schemas/science';

export const WNA_SPECIES_SUMMARIES: SpeciesCollectionSummary[] = [
  {
    slug: 'tyrannosaurus-rex',
    binomialName: 'Tyrannosaurus rex',
    commonLabel: { en: 'T. rex', es: 'T. rex' },
    cladeLabel: { en: 'Theropoda · Tyrannosauridae', es: 'Theropoda · Tyrannosauridae' },
    dietCategory: 'carnivore',
    ageRangeMa: [68, 66],
    regionSlugs: ['western-north-america'],
    hook: {
      en: 'An apex theropod whose skull and bite mechanics shifted dramatically from agile juvenile to bone-crushing adult.',
      es: 'Un terópodo superdepredador cuyo cráneo y mecánica de mordida cambiaron drásticamente de juvenil ágil a adulto triturador de huesos.',
    },
    distinguishingFeature: {
      en: 'Deeply fused snout, forward-facing orbits, and robust incrassate teeth capable of extreme osteophagy (~34.5–57 kN modeled adult peak bite force across tooth-pressure and multi-body models).',
      es: 'Hocico profundamente fusionado, órbitas orientadas hacia adelante y dientes robustos incrasados capaces de osteofagia extrema (~34.5–57 kN de fuerza máxima de mordida modelada en adultos entre modelos de presión dental y multicuerpo).',
    },
    ecologicalSummary: {
      en: 'Widespread across latest Maastrichtian coastal floodplains and inland basins (Hell Creek, Lance, Scollard, Denver, and Ferris formations), co-occurring in regional faunas with Triceratops and Edmontosaurus.',
      es: 'Ampliamente distribuido en llanuras aluviales costeras y cuencas interiores del Maastrichtiense terminal (formaciones Hell Creek, Lance, Scollard, Denver y Ferris), coexistiendo en faunas regionales con Triceratops y Edmontosaurus.',
    },
    heroMediaId: 'tyrannosaurus-rex-paleoart',
    silhouetteMediaId: 'tyrannosaurus-rex-silhouette',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from 68 Late Maastrichtian / Lancian PBDB occurrences (sampled Dec 2026; primarily Hell Creek: 43, Lance: 10, Denver: 5, Ferris: 4, Scollard: 2; excluding 2 ambiguous Campanian listings) and high-precision Hell Creek / Scollard chronostratigraphy.',
      citations: [
        {
          label:
            'Carr, T. D. (2020). A high-resolution growth series of Tyrannosaurus rex obtained from multiple lines of evidence. PeerJ, 8, e9192.',
          url: 'https://doi.org/10.7717/peerj.9192',
          year: 2020,
        },
        {
          label:
            'Gignac, P. M., & Erickson, G. M. (2017). The biomechanics behind extreme osteophagy in Tyrannosaurus rex. Scientific Reports, 7, 2012.',
          url: 'https://doi.org/10.1038/s41598-017-02161-w',
          year: 2017,
        },
        {
          label:
            'Bates, K. T., & Falkingham, P. L. (2012). Estimating maximum bite performance in Tyrannosaurus rex using multi-body dynamics. Biology Letters, 8(4), 660–664.',
          url: 'https://doi.org/10.1098/rsbl.2012.0056',
          year: 2012,
        },
        {
          label:
            'Fowler, D. W. (2017). Revised geochronology, correlation, and dinosaur stratigraphic ranges of the Santonian-Maastrichtian (Late Cretaceous) formations of the Western Interior of North America. PLOS ONE, 12(11), e0188426.',
          url: 'https://doi.org/10.1371/journal.pone.0188426',
          year: 2017,
        },
        {
          label: 'Paleobiology Database (PBDB API v1.2, sampled Dec 2026): Tyrannosaurus rex occurrences.',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=54833',
          year: 2026,
        },
      ],
      notes: {
        en: 'Age bracket reflects Lancian / latest Maastrichtian deposits (~68–66.0 Ma up to the K-Pg boundary); modeled bite forces and juvenile-versus-distinct-taxon hypotheses carry explicit uncertainty.',
        es: 'El rango temporal refleja depósitos lancienses / del Maastrichtiense terminal (~68–66.0 Ma hasta el límite K-Pg); las fuerzas de mordida modeladas y las hipótesis de juvenil frente a taxón distinto conllevan incertidumbre explícita.',
      },
    },
  },
  {
    slug: 'triceratops-horridus',
    binomialName: 'Triceratops horridus',
    commonLabel: { en: 'Triceratops', es: 'Triceratops' },
    cladeLabel: { en: 'Ornithischia · Ceratopsidae', es: 'Ornithischia · Ceratopsidae' },
    dietCategory: 'herbivore',
    ageRangeMa: [68, 66.5],
    regionSlugs: ['western-north-america'],
    hook: {
      en: 'A heavy-horned low browser whose skulls record dramatic remodeling from juvenile to adult across the lower Hell Creek strata.',
      es: 'Un ramoneador bajo de pesados cuernos cuyos cráneos registran una remodelación drástica de juvenil a adulto a lo largo de los estratos inferiores de Hell Creek.',
    },
    distinguishingFeature: {
      en: 'Solid, unfenestrated parietosquamosal frill, paired supraorbital brow horns, elongated rostrum, and a modest nasal horn compared with later Triceratops prorsus.',
      es: 'Gola parietoescamosa maciza y sin fenestras, un par de cuernos supraorbitales, rostro alargado y un cuerno nasal modesto en comparación con el posterior Triceratops prorsus.',
    },
    ecologicalSummary: {
      en: 'Abundant herbivore of Late Maastrichtian floodplain and coastal settings (Lance, Hell Creek, and Scollard formations), using self-sharpening shearing dental batteries to process tough fibrous vegetation.',
      es: 'Herbívoro abundante de entornos costeros y llanuras aluviales del Maastrichtiense Tardío (formaciones Lance, Hell Creek y Scollard), que empleaba baterías dentales cortantes autoafilables para procesar vegetación fibrosa y dura.',
    },
    heroMediaId: 'triceratops-horridus-paleoart',
    silhouetteMediaId: 'triceratops-horridus-silhouette',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from 40 Maastrichtian / Lancian PBDB occurrences (sampled Dec 2026; Lance: 26, Hell Creek: 10, Scollard: 2, Evanston: 1, Laramie: 1; excluding 1 anomalous Dinosaur Park listing) and stratigraphic sampling of >50 Hell Creek skulls.',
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
            'Erickson, G. M., Sidebottom, M. A., Kay, D. I., Turner, K. T., Ip, N., Norell, M. A., Sawyer, W. G., & Krick, B. A. (2015). Wear biomechanics in the slicing dentition of the giant horned dinosaur Triceratops. Science Advances, 1, e1500055.',
          url: 'https://doi.org/10.1126/sciadv.1500055',
          year: 2015,
        },
        {
          label:
            'Lyson, T. R., & Longrich, N. R. (2011). Spatial niche partitioning in dinosaurs from the latest Cretaceous (Maastrichtian) of North America. Proc. R. Soc. B, 278(1709), 1158–1164.',
          url: 'https://doi.org/10.1098/rspb.2010.1444',
          year: 2011,
        },
        {
          label: 'Paleobiology Database (PBDB API v1.2, sampled Dec 2026): Triceratops horridus occurrences.',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=63766',
          year: 2026,
        },
      ],
      notes: {
        en: 'Stratigraphic work places T. horridus at ~67–66.5 Ma in the lower-to-middle Hell Creek Formation within the broader ~68–66 Ma Lancian window before transitioning into T. prorsus in the upper third; fine vertical resolution is less constrained in older Lance collections.',
        es: 'Los estudios estratigráficos sitúan a T. horridus entre ~67–66.5 Ma en la parte inferior a media de la Formación Hell Creek dentro de la ventana lanciense más amplia de ~68–66 Ma antes de transicionar hacia T. prorsus en el tercio superior; la resolución vertical fina está menos acotada en colecciones antiguas de Lance.',
      },
    },
  },
  {
    slug: 'edmontosaurus-annectens',
    binomialName: 'Edmontosaurus annectens',
    commonLabel: { en: 'Edmontosaurus', es: 'Edmontosaurus' },
    cladeLabel: { en: 'Ornithischia · Hadrosauridae', es: 'Ornithischia · Hadrosauridae' },
    dietCategory: 'herbivore',
    ageRangeMa: [68, 66],
    regionSlugs: ['western-north-america'],
    hook: {
      en: 'A crestless late-Maastrichtian duck-billed dinosaur known from both vast bonebeds and rare skin-impression "mummies."',
      es: 'Un dinosaurio hadrosáurido sin cresta del Maastrichtiense tardío conocido tanto por extensos lechos óseos como por raras «momias» con impresiones cutáneas.',
    },
    distinguishingFeature: {
      en: 'Broad, flat, crestless snout paired with interlocking dental batteries of hundreds of teeth and exceptional fossilized skin envelopes showing tuberculate scales.',
      es: 'Hocico ancho, plano y sin cresta, combinado con baterías dentales entrelazadas de cientos de dientes y excepcionales envolturas de piel fosilizada que muestran escamas tuberculadas.',
    },
    ecologicalSummary: {
      en: 'Dominant late Maastrichtian coastal-plain herbivore across the Hell Creek, Lance, Scollard, and Frenchman formations, shearing coarse vegetation while serving as frequent prey and carrion in lowland river valleys.',
      es: 'Herbívoro dominante de las llanuras costeras del Maastrichtiense tardío en las formaciones Hell Creek, Lance, Scollard y Frenchman, que cortaba vegetación áspera mientras servía con frecuencia de presa y carroña en los valles fluviales bajos.',
    },
    heroMediaId: 'edmontosaurus-annectens-paleoart',
    silhouetteMediaId: 'edmontosaurus-annectens-silhouette',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from 29 Late Maastrichtian / Lancian PBDB occurrences (sampled Dec 2026; Hell Creek: 15, Lance: 11, Frenchman: 2, plus 1 unspecified Lancian unit; excluding 1 older Campanian synonymized listing) and morphometric revision across North American edmontosaurs.',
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
            'Mallon, J. C., & Anderson, J. S. (2014). The functional and palaeoecological implications of tooth morphology and wear for the megaherbivorous dinosaurs from the Dinosaur Park Formation (Upper Campanian) of Alberta, Canada (comparative hadrosaurid context). PLOS ONE, 9(6), e98605.',
          url: 'https://doi.org/10.1371/journal.pone.0098605',
          year: 2014,
        },
        {
          label:
            'Lyson, T. R., & Longrich, N. R. (2011). Spatial niche partitioning in dinosaurs from the latest Cretaceous (Maastrichtian) of North America. Proc. R. Soc. B, 278(1709), 1158–1164.',
          url: 'https://doi.org/10.1098/rspb.2010.1444',
          year: 2011,
        },
        {
          label: 'Paleobiology Database (PBDB API v1.2, sampled Dec 2026): Edmontosaurus annectens occurrences.',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=54239',
          year: 2026,
        },
      ],
      notes: {
        en: 'Campione & Evans (2011) synonymized Anatotitan copei as mature individuals of Edmontosaurus annectens and restricted the species to latest Maastrichtian strata (Hell Creek, Lance, Scollard, and Frenchman formations). Mallon & Anderson (2014) provides comparative hadrosaurid microwear context from the older Campanian Dinosaur Park assemblage.',
        es: 'Campione & Evans (2011) sinonimizaron Anatotitan copei como individuos maduros de Edmontosaurus annectens y restringieron la especie a estratos del Maastrichtiense terminal (formaciones Hell Creek, Lance, Scollard y Frenchman). Mallon & Anderson (2014) aporta un contexto comparativo de microdesgaste en hadrosáuridos del conjunto más antiguo de Dinosaur Park (Campaniense).',
      },
    },
  },
];
