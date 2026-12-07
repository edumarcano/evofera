import type { SpeciesCollectionSummary } from '@/lib/schemas/science';

export const MULTI_EPOCH_SPECIES_SUMMARIES: SpeciesCollectionSummary[] = [
  {
    slug: 'allosaurus-fragilis',
    binomialName: 'Allosaurus fragilis',
    commonLabel: { en: 'Allosaurus', es: 'Allosaurus' },
    cladeLabel: { en: 'Theropoda · Allosauridae', es: 'Theropoda · Allosauridae' },
    dietCategory: 'carnivore',
    ageRangeMa: [155, 148],
    regionSlugs: ['morrison-basin'],
    hook: {
      en: 'The dominant Morrison floodplain predator, combining a lightweight, kinetic skull with strong neck ventroflexion for slashing bites.',
      es: 'El depredador dominante de las llanuras aluviales de Morrison, que combinaba un cráneo ligero y cinético con una potente ventroflexión del cuello para asestar mordiscos desgarradores.',
    },
    distinguishingFeature: {
      en: 'Prominent rugose lacrimal brow horns, serrated blade-like teeth, three-fingered grasping forelimbs, and reinforced cranial-cervical mechanics.',
      es: 'Prominentes cuernos lacrimales rugosos sobre las órbitas, dientes aserrados en forma de hoja, extremidades anteriores prensiles de tres dedos y mecánica cráneo-cervical reforzada.',
    },
    ecologicalSummary: {
      en: 'Abundant across Kimmeridgian–Tithonian Morrison Formation alluvial basins (CO, UT, WY, MT), overlapping in regional faunas with Stegosaurus stenops and large sauropods.',
      es: 'Abundante en las cuencas aluviales de la Formación Morrison del Kimmeridgiense–Titoniense (CO, UT, WY, MT), coincidiendo en faunas regionales con Stegosaurus stenops y grandes saurópodos.',
    },
    heroMediaId: 'allosaurus-fragilis-paleoart',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from Morrison Formation PBDB occurrences (taxon 52962), ICZN Opinion 2486 neotype designation (USNM PAL 4734), and peer-reviewed cranial and biomechanical syntheses.',
      citations: [
        {
          label:
            'Chure, D. J., & Loewen, M. A. (2020). Cranial anatomy of Allosaurus jimmadseni, a new species from the lower part of the Morrison Formation (Upper Jurassic) of Western North America. PeerJ, 8, e7803.',
          url: 'https://doi.org/10.7717/peerj.7803',
          year: 2020,
        },
        {
          label:
            'Paul, G. S., & Carpenter, K. (2010). Case 3506: Allosaurus Marsh, 1877 (Dinosauria, Theropoda): proposed conservation of usage by designation of a neotype for its type species Allosaurus fragilis Marsh, 1877. Bulletin of Zoological Nomenclature, 67(1), 53–56.',
          url: 'https://doi.org/10.21805/bzn.v67i1.a7',
          year: 2010,
        },
        {
          label:
            'Snively, E., Cotton, J. R., Ridgely, R., & Witmer, L. M. (2013). Multibody dynamics model of head and neck function in Allosaurus (Dinosauria, Theropoda). Palaeontologia Electronica, 16(2), 11A.',
          url: 'https://doi.org/10.26879/338',
          year: 2013,
        },
        {
          label: 'Paleobiology Database (PBDB): Allosaurus fragilis (taxon 52962).',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=52962',
          year: 2026,
        },
      ],
      notes: {
        en: 'ICZN Opinion 2486 conserved Allosaurus fragilis with USNM PAL 4734 as neotype; feeding mechanics models carry explicit muscle-force uncertainty.',
        es: 'La Opinión 2486 de la ICZN conservó Allosaurus fragilis con USNM PAL 4734 como neotipo; los modelos de mecánica alimentaria conllevan incertidumbre explícita en la fuerza muscular.',
      },
    },
  },
  {
    slug: 'stegosaurus-stenops',
    binomialName: 'Stegosaurus stenops',
    commonLabel: { en: 'Stegosaurus', es: 'Stegosaurus' },
    cladeLabel: { en: 'Ornithischia · Stegosauridae', es: 'Ornithischia · Stegosauridae' },
    dietCategory: 'herbivore',
    ageRangeMa: [155, 148],
    regionSlugs: ['morrison-basin'],
    hook: {
      en: 'A low-browsing Morrison armored herbivore carrying two staggered rows of broad dorsal plates and four spiked caudal osteoderms.',
      es: 'Un herbívoro acorazado ramoneador bajo de Morrison que portaba dos filas alternadas de amplias placas dorsales y cuatro osteodermos caudales en forma de púa.',
    },
    distinguishingFeature: {
      en: 'Alternating vascularized dorsal plates, gular ossicles protecting the throat, and four laterally splayed caudal tail spikes ("thagomizer").',
      es: 'Placas dorsales vascularizadas alternadas, osículos gulares que protegían la garganta y cuatro púas caudales abiertas lateralmente en la cola («thagomizer»).',
    },
    ecologicalSummary: {
      en: 'Widespread across Late Jurassic Morrison Formation floodplains (CO, WY, UT), cropping low ferns and cycads while defending against contemporaneous theropods such as Allosaurus.',
      es: 'Ampliamente distribuido en las llanuras aluviales de la Formación Morrison del Jurásico Tardío (CO, WY, UT), cortando helechos bajos y cícadas mientras se defendía de terópodos contemporáneos como Allosaurus.',
    },
    heroMediaId: 'stegosaurus-stenops-paleoart',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from Morrison Formation PBDB occurrences (taxon 56491), taxonomic revision (Maidment et al. 2008), and articulated postcranial monograph of NHMUK PV R36730 ("Sophie").',
      citations: [
        {
          label:
            'Maidment, S. C. R., Norman, D. B., Barrett, P. M., & Upchurch, P. (2008). Systematics and phylogeny of Stegosauria (Dinosauria: Ornithischia). Journal of Systematic Palaeontology, 6(4), 367–407.',
          url: 'https://doi.org/10.1017/S1477201908002459',
          year: 2008,
        },
        {
          label:
            'Maidment, S. C. R., Brassey, C., & Barrett, P. M. (2015). The postcranial skeleton of an exceptionally complete individual of the plated dinosaur Stegosaurus stenops (Dinosauria: Thyreophora) from the Upper Jurassic Morrison Formation of Wyoming, U.S.A. PLOS ONE, 10(10), e0138352.',
          url: 'https://doi.org/10.1371/journal.pone.0138352',
          year: 2015,
        },
        {
          label:
            'Carpenter, K., Sanders, F., McWhinney, L. A., & Wood, L. (2005). Evidence for predator-prey relationships: Examples for Allosaurus and Stegosaurus. In K. Carpenter (Ed.), The Carnivorous Dinosaurs, pp. 325–350. Indiana University Press.',
          year: 2005,
        },
        {
          label: 'Paleobiology Database (PBDB): Stegosaurus stenops (taxon 56491).',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=56491',
          year: 2026,
        },
      ],
      notes: {
        en: 'Plate function (display vs. thermoregulation) remains actively debated; caudal tail-spike puncture trauma on Allosaurus fossils supports defensive use.',
        es: 'La función de las placas (exhibición frente a termorregulación) sigue siendo objeto de debate activo; los traumatismos por punción de púas caudales en fósiles de Allosaurus respaldan un uso defensivo.',
      },
    },
  },
  {
    slug: 'herrerasaurus-ischigualastensis',
    binomialName: 'Herrerasaurus ischigualastensis',
    commonLabel: { en: 'Herrerasaurus', es: 'Herrerasaurus' },
    cladeLabel: { en: 'Saurischia · Herrerasauridae', es: 'Saurischia · Herrerasauridae' },
    dietCategory: 'carnivore',
    ageRangeMa: [231.4, 227],
    regionSlugs: ['ischigualasto-basin'],
    hook: {
      en: 'An agile ~3–6 m Carnian predator preserving one of the earliest complete dinosaur skulls and skeletons from southwestern Pangaea.',
      es: 'Un ágil depredador carniense de ~3–6 m que conserva uno de los cráneos y esqueletos completos de dinosaurio más antiguos del suroeste de Pangea.',
    },
    distinguishingFeature: {
      en: 'Flexible intramandibular lower-jaw hinge, serrated recurved teeth, and long three-fingered grasping hands within an early saurischian body plan.',
      es: 'Bisagra intramandibular flexible en la mandíbula inferior, dientes recurvados y aserrados, y largas manos prensiles de tres dedos dentro de un plan corporal de saurisquio temprano.',
    },
    ecologicalSummary: {
      en: 'Inhabited volcanically active Ischigualasto Rift Valley rivers (~231.4–227 Ma) alongside rhynchosaurs, cynodonts, and smaller early dinosaurs like Eoraptor.',
      es: 'Habitó los ríos volcánicamente activos del Valle del Rift de Ischigualasto (~231.4–227 Ma) junto a rincosaurios, cinodontos y dinosaurios tempranos más pequeños como Eoraptor.',
    },
    heroMediaId: 'herrerasaurus-ischigualastensis-paleoart',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from Ischigualasto Formation PBDB occurrences (taxon 55000), PVSJ 407 complete skull/skeleton description, and 40Ar/39Ar radiometric tuff dating.',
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
        {
          label: 'Paleobiology Database (PBDB): Herrerasaurus ischigualastensis (taxon 55000).',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=55000',
          year: 2026,
        },
      ],
      notes: {
        en: 'Herrerasaurids sit near the base of Saurischia (either stem saurischians or early theropods depending on phylogenetic matrix weighting).',
        es: 'Los herrerasáuridos se sitúan cerca de la base de Saurischia (ya sea como saurisquios basales o terópodos tempranos según la ponderación de las matrices filogenéticas).',
      },
    },
  },
  {
    slug: 'eoraptor-lunensis',
    binomialName: 'Eoraptor lunensis',
    commonLabel: { en: 'Eoraptor', es: 'Eoraptor' },
    cladeLabel: { en: 'Saurischia · Early Saurischian', es: 'Saurischia · Saurisquio temprano' },
    dietCategory: 'omnivore',
    ageRangeMa: [231.4, 227],
    regionSlugs: ['ischigualasto-basin'],
    hook: {
      en: 'A 1-meter Carnian runner whose mixed leaf-shaped and blade-like teeth anchor ongoing debates over the earliest split of Saurischia.',
      es: 'Un corredor carniense de 1 metro cuyos dientes mixtos en forma de hoja y de cuchilla sustentan debates vigentes sobre la divergencia más temprana de Saurischia.',
    },
    distinguishingFeature: {
      en: 'Heterodont dentition combining recurved maxillary blades with leaf-shaped dentary/posterior crowns, paired with lightweight hollow limb bones.',
      es: 'Dentición heterodonta que combina cuchillas maxilares recurvadas con coronas dentarias y posteriores en forma de hoja, junto con huesos huecos ligeros en las extremidades.',
    },
    ecologicalSummary: {
      en: 'Lived across Carnian Ischigualasto floodplains (~231.4–227 Ma) as a small omnivorous/opportunistic forager in an ecosystem still dominated by non-dinosaurian amniotes.',
      es: 'Vivió en las llanuras aluviales carnienses de Ischigualasto (~231.4–227 Ma) como un pequeño buscador omnívoro u oportunista en un ecosistema aún dominado por amniotas no dinosaurianos.',
    },
    heroMediaId: 'eoraptor-lunensis-paleoart',
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis:
        'Documented from PVSJ 512 holotype skeleton, PBDB Ischigualasto occurrences (taxon 57454), and radiometrically dated Ischigualasto Formation horizons.',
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
        {
          label: 'Paleobiology Database (PBDB): Eoraptor lunensis (taxon 57454).',
          url: 'https://paleobiodb.org/classic/basicTaxonInfo?taxon_no=57454',
          year: 2026,
        },
      ],
      notes: {
        en: 'Phylogenetic placement as a basal theropod versus an early sauropodomorph/basal saurischian remains actively debated.',
        es: 'Su ubicación filogenética como terópodo basal frente a sauropodomorfo temprano o saurisquio basal sigue siendo objeto de debate activo.',
      },
    },
  },
];
