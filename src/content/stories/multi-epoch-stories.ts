import type { SpeciesStoryRecord } from '@/lib/schemas/science';

export const MULTI_EPOCH_SPECIES_STORIES: SpeciesStoryRecord[] = [
  {
    speciesSlug: 'allosaurus-fragilis',
    subtitle: {
      en: 'Kinetic Skull Mechanics & Morrison Floodplain Predation',
      es: 'Mecánica craneal cinética y depredación en las llanuras aluviales de Morrison',
    },
    overview: {
      en: 'Unlike the bone-crushing jaw architecture of later Tyrannosaurus rex, Late Jurassic Allosaurus fragilis combined a lightly built skull with powerful neck musculature for rapid, slashing strikes.',
      es: 'A diferencia de la arquitectura mandibular trituradora de huesos del posterior Tyrannosaurus rex, Allosaurus fragilis del Jurásico Tardío combinaba un cráneo de construcción ligera con una potente musculatura cervical para asestar golpes rápidos y desgarradores.',
    },
    chapters: [
      {
        kind: 'biomechanics',
        id: 'allosaurus-slash-and-neck-mechanics',
        title: {
          en: 'Lightweight Skull & Neck Ventroflexion',
          es: 'Cráneo ligero y ventroflexión del cuello',
        },
        summary: {
          en: 'Multi-body dynamic modeling reveals how Allosaurus paired modest jaw-closing force with powerful head-and-neck pull-down mechanics.',
          es: 'El modelado dinámico multicuerpo revela cómo Allosaurus combinaba una fuerza de cierre mandibular modesta con una potente mecánica de tracción descendente de cabeza y cuello.',
        },
        measurements: [
          {
            label: { en: 'Cranial Architecture', es: 'Arquitectura craneal' },
            value: { en: 'Fenestrated skull & brow crests', es: 'Cráneo fenestrado y crestas supraorbitales' },
            method: {
              en: 'Osteological measurement of cranial openings and rugose lacrimal horns across Morrison specimens (Chure & Loewen 2020)',
              es: 'Medición osteológica de las fenestras craneales y los cuernos lacrimales rugosos en especímenes de Morrison (Chure & Loewen 2020)',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Neck-Driven Slashing Mechanics', es: 'Mecánica de corte impulsada por el cuello' },
            value: { en: 'Strong cervical ventroflexion', es: 'Fuerte ventroflexión cervical' },
            method: {
              en: '3D multi-body dynamic simulation of cervical musculature and wide-gape head strikes (Snively et al. 2013)',
              es: 'Simulación dinámica multicuerpo en 3D de la musculatura cervical y los ataques cefálicos de amplia apertura bucal (Snively et al. 2013)',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Allosaurus skulls preserve wide fenestrae and bladed teeth suited for slicing rather than heavy bone crushing, while multi-body models infer strong neck ventroflexion during feeding strikes.',
              es: 'Los cráneos de Allosaurus conservan amplias fenestras y dientes en forma de hoja aptos para cortar más que para triturar hueso denso, mientras que los modelos multicuerpo infieren una fuerte ventroflexión del cuello durante los golpes de alimentación.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Snively, E., Cotton, J. R., Ridgely, R., & Witmer, L. M. (2013). Multibody dynamics model of head and neck function in Allosaurus (Dinosauria, Theropoda). Palaeontologia Electronica, 16(2), 11A.',
                url: 'https://doi.org/10.26879/338',
                year: 2013,
              },
              {
                label:
                  'Chure, D. J., & Loewen, M. A. (2020). Cranial anatomy of Allosaurus jimmadseni, a new species from the lower part of the Morrison Formation (Upper Jurassic) of Western North America. PeerJ, 8, e7803.',
                url: 'https://doi.org/10.7717/peerj.7803',
                year: 2020,
              },
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'morrison-floodplain-guild',
        title: {
          en: 'Morrison Savanna Predator-Prey Community',
          es: 'Comunidad depredador-presa en la sabana de Morrison',
        },
        summary: {
          en: 'Across Kimmeridgian–Tithonian seasonal floodplains, Allosaurus fragilis overlapped regionally with armored Stegosaurus stenops.',
          es: 'En las llanuras aluviales estacionales del Kimmeridgiense–Titoniense, Allosaurus fragilis coincidió regionalmente con el acorazado Stegosaurus stenops.',
        },
        coexistingTaxaNote: {
          en: 'Abundant Morrison Formation quarry assemblages preserve Allosaurus fragilis alongside Stegosaurus stenops and large sauropods. Puncture injuries matching stegosaurid tail spikes on an Allosaurus caudal vertebra (Carpenter et al., 2005, The Carnivorous Dinosaurs, Indiana University Press) provide rare physical evidence of defensive encounters without sensationalizing continuous battles.',
          es: 'Los abundantes yacimientos de cantera de la Formación Morrison conservan a Allosaurus fragilis junto con Stegosaurus stenops y grandes saurópodos. Las heridas por punción compatibles con púas caudales de estegosáurido en una vértebra caudal de Allosaurus (Carpenter et al., 2005, The Carnivorous Dinosaurs, Indiana University Press) aportan una rara evidencia física de encuentros defensivos sin exagerar batallas continuas.',
        },
        linkedSpeciesSlugs: ['stegosaurus-stenops'],
        claims: [
          {
            text: {
              en: 'Morrison Formation stratigraphic records confirm regional coexistence of Allosaurus fragilis and Stegosaurus stenops across Late Jurassic alluvial basins (~155–148 Ma).',
              es: 'Los registros estratigráficos de la Formación Morrison confirman la coexistencia regional de Allosaurus fragilis y Stegosaurus stenops en las cuencas aluviales del Jurásico Tardío (~155–148 Ma).',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Chure, D. J., & Loewen, M. A. (2020). Cranial anatomy of Allosaurus jimmadseni, a new species from the lower part of the Morrison Formation (Upper Jurassic) of Western North America. PeerJ, 8, e7803.',
                url: 'https://doi.org/10.7717/peerj.7803',
                year: 2020,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'allosaurus-neotype-record',
        title: {
          en: 'Taxonomic Neotype & Recovered Skeletons',
          es: 'Neotipo taxonómico y esqueletos recuperados',
        },
        summary: {
          en: 'Because Othniel Charles Marsh’s original 1877 holotype was fragmentary, ICZN Opinion 2486 anchored Allosaurus fragilis to USNM PAL 4734.',
          es: 'Dado que el holotipo original de 1877 de Othniel Charles Marsh era fragmentario, la Opinión 2486 de la ICZN fijó Allosaurus fragilis en el espécimen USNM PAL 4734.',
        },
        recoveredSummary: {
          en: 'USNM PAL 4734 preserves an articulated postcranial skeleton and partial skull elements from Garden Park, Colorado, providing diagnostic characters separating Allosaurus fragilis from earlier Morrison Allosaurus jimmadseni.',
          es: 'USNM PAL 4734 conserva un esqueleto poscraneal articulado y elementos craneales parciales de Garden Park, Colorado, proporcionando caracteres diagnósticos que separan a Allosaurus fragilis del más temprano Allosaurus jimmadseni de Morrison.',
        },
        reconstructedSummary: {
          en: 'Composite museum mounts supplement missing cranial and distal elements from companion Morrison quarries; skin texture, coloration, and vocalizations remain inferred.',
          es: 'Los montajes compuestos de museo completan elementos craneales y distales faltantes a partir de canteras acompañantes de Morrison; la textura cutánea, la coloración y las vocalizaciones siguen siendo inferidas.',
        },
        specimenIds: ['usnm-4734'],
        claims: [
          {
            text: {
              en: 'USNM PAL 4734 serves as the conserved neotype anchoring Allosaurus fragilis anatomy and upper Morrison stratigraphic occurrence.',
              es: 'USNM PAL 4734 sirve como el neotipo conservado que fija la anatomía de Allosaurus fragilis y su ocurrencia estratigráfica en la parte superior de Morrison.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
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
          },
        ],
      },
    ],
  },
  {
    speciesSlug: 'stegosaurus-stenops',
    subtitle: {
      en: 'Staggered Dorsal Plates, Caudal Spikes & Articulated Morrison Skeletons',
      es: 'Placas dorsales alternadas, púas caudales y esqueletos articulados de Morrison',
    },
    overview: {
      en: 'Exceptionally complete skeletons like USNM PAL 4934 and NHMUK PV R36730 ("Sophie") illuminate the true plate arrangement, low-browsing posture, and tail-spike defense of Stegosaurus stenops.',
      es: 'Esqueletos excepcionalmente completos como USNM PAL 4934 y NHMUK PV R36730 («Sophie») esclarecen la disposición real de las placas, la postura de ramoneo bajo y la defensa mediante púas caudales de Stegosaurus stenops.',
    },
    chapters: [
      {
        kind: 'adaptive_trait',
        id: 'stegosaurus-plates-and-spikes',
        title: {
          en: 'Alternating Dorsal Plates & Splayed Tail Spikes',
          es: 'Placas dorsales alternadas y púas caudales abiertas lateralmente',
        },
        summary: {
          en: 'Articulated skeletons prove dorsal plates alternated down the midline while four caudal spikes splayed laterally near the tail tip.',
          es: 'Los esqueletos articulados demuestran que las placas dorsales se alternaban a lo largo de la línea media mientras cuatro púas caudales se abrían lateralmente cerca del extremo de la cola.',
        },
        traitName: {
          en: 'Staggered vascularized osteoderm plates & four caudal spikes',
          es: 'Placas osteodérmicas vascularizadas alternadas y cuatro púas caudales',
        },
        evolutionaryContext: {
          en: 'Articulated specimens (Maidment et al. 2008; Maidment et al. 2015) establish that Stegosaurus stenops carried broad, alternating diamond-shaped plates along the back and four laterally splayed spikes at the end of a flexible tail. While plate function (species recognition display versus thermoregulation) remains debated, the horizontal-to-lateral orientation of the tail spikes points directly to mechanical defense.',
          es: 'Los especímenes articulados (Maidment et al. 2008; Maidment et al. 2015) establecen que Stegosaurus stenops portaba placas amplias con forma romboidal dispuestas de manera alternada a lo largo del dorso y cuatro púas abiertas lateralmente al final de una cola flexible. Aunque la función de las placas (exhibición de reconocimiento específico frente a termorregulación) sigue debatiéndose, la orientación horizontal a lateral de las púas caudales apunta directamente a la defensa mecánica.',
        },
        claims: [
          {
            text: {
              en: 'Articulated Morrison skeletons document staggered dorsal plates and four laterally splayed caudal osteoderm spikes in Stegosaurus stenops.',
              es: 'Los esqueletos articulados de Morrison documentan placas dorsales alternadas y cuatro púas osteodérmicas caudales abiertas lateralmente en Stegosaurus stenops.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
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
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'stegosaurus-morrison-coexistence',
        title: {
          en: 'Low-Browsing Herbivory & Predator Defense',
          es: 'Herbivoría de ramoneo bajo y defensa frente a depredadores',
        },
        summary: {
          en: 'Stegosaurus stenops browsed low Morrison vegetation below ~1.5 m while sharing seasonal basins with Allosaurus fragilis.',
          es: 'Stegosaurus stenops ramoneaba vegetación baja de Morrison por debajo de ~1.5 m mientras compartía cuencas estacionales con Allosaurus fragilis.',
        },
        coexistingTaxaNote: {
          en: 'With a narrow beak and small leaf-shaped teeth suited for cropping ferns, cycads, and low shrubs, Stegosaurus stenops occupied a low-browsing niche distinct from high-browsing Morrison sauropods, while coexisting across regional floodplains with Allosaurus fragilis.',
          es: 'Con un pico estrecho y pequeños dientes en forma de hoja aptos para cortar helechos, cícadas y arbustos bajos, Stegosaurus stenops ocupó un nicho de ramoneo bajo distinto del de los saurópodos ramoneadores altos de Morrison, mientras coexistía en las llanuras aluviales regionales con Allosaurus fragilis.',
        },
        linkedSpeciesSlugs: ['allosaurus-fragilis'],
        claims: [
          {
            text: {
              en: 'Cranial proportions, narrow rhamphotheca beak anatomy, and Morrison Formation co-occurrences indicate low-level herbivory alongside Allosaurus.',
              es: 'Las proporciones craneales, la anatomía estrecha del pico con ranfoteca y las coocurrencias en la Formación Morrison indican una herbivoría a baja altura junto a Allosaurus.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Maidment, S. C. R., et al. (2015). The postcranial skeleton of an exceptionally complete individual of the plated dinosaur Stegosaurus stenops. PLOS ONE, 10(10), e0138352.',
                url: 'https://doi.org/10.1371/journal.pone.0138352',
                year: 2015,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'stegosaurus-sophie-and-usnm-record',
        title: {
          en: 'Exceptionally Complete Skeletons: USNM PAL 4934 & "Sophie"',
          es: 'Esqueletos excepcionalmente completos: USNM PAL 4934 y «Sophie»',
        },
        summary: {
          en: 'Two benchmark Morrison skeletons anchor Stegosaurus stenops osteology and 3D mass reconstruction.',
          es: 'Dos esqueletos de referencia de Morrison fundamentan la osteología de Stegosaurus stenops y la reconstrucción de masa en 3D.',
        },
        recoveredSummary: {
          en: 'USNM PAL 4934 (Colorado) and NHMUK PV R36730 "Sophie" (Wyoming, ~85% complete with >360 bones) preserve skulls, alternating dorsal plates, gular ossicles, and tail spikes.',
          es: 'USNM PAL 4934 (Colorado) y NHMUK PV R36730 «Sophie» (Wyoming, ~85 % completo con >360 huesos) conservan cráneos, placas dorsales alternadas, osículos gulares y púas caudales.',
        },
        reconstructedSummary: {
          en: 'Keratinous plate and spike coverings, skin coloration, and soft-tissue organ volume are unpreserved and modeled via comparative inference.',
          es: 'Las cubiertas queratinosas de placas y púas, la coloración de la piel y el volumen de órganos blandos no están preservados y se modelan mediante inferencia comparada.',
        },
        specimenIds: ['usnm-4934', 'nhmuk-pv-r36730'],
        claims: [
          {
            text: {
              en: 'NHMUK PV R36730 and USNM PAL 4934 preserve articulated postcranial and dermal armor elements spanning the Morrison Formation.',
              es: 'NHMUK PV R36730 y USNM PAL 4934 conservan elementos poscraneales y de armadura dérmica articulados a lo largo de la Formación Morrison.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Maidment, S. C. R., Brassey, C., & Barrett, P. M. (2015). The postcranial skeleton of an exceptionally complete individual of the plated dinosaur Stegosaurus stenops. PLOS ONE, 10(10), e0138352.',
                url: 'https://doi.org/10.1371/journal.pone.0138352',
                year: 2015,
              },
              {
                label:
                  'Maidment, S. C. R., et al. (2008). Systematics and phylogeny of Stegosauria. Journal of Systematic Palaeontology, 6(4), 367–407.',
                url: 'https://doi.org/10.1017/S1477201908002459',
                year: 2008,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    speciesSlug: 'herrerasaurus-ischigualastensis',
    subtitle: {
      en: 'An Early Carnian Predator at the Dawn of Dinosaur Diversification',
      es: 'Un depredador carniense temprano en los albores de la diversificación de los dinosaurios',
    },
    overview: {
      en: 'Dated to ~231.4–227 Ma in the Ischigualasto Rift Valley, Herrerasaurus ischigualastensis illustrates early dinosaur predatory anatomy before dinosaurs became dominant.',
      es: 'Datado entre ~231.4–227 Ma en el Valle del Rift de Ischigualasto, Herrerasaurus ischigualastensis ilustra la anatomía depredadora temprana de los dinosaurios antes de que estos alcanzaran la dominancia.',
    },
    chapters: [
      {
        kind: 'adaptive_trait',
        id: 'herrerasaurus-intramandibular-hinge',
        title: {
          en: 'Intramandibular Hinge & Grasping Forelimbs',
          es: 'Bisagra intramandibular y extremidades anteriores prensiles',
        },
        summary: {
          en: 'PVSJ 407 revealed a flexible mid-jaw joint and elongated three-fingered hands within a basal saurischian skeleton.',
          es: 'PVSJ 407 reveló una articulación flexible en la mitad de la mandíbula y manos alargadas de tres dedos dentro de un esqueleto de saurisquio basal.',
        },
        traitName: {
          en: 'Flexible intramandibular jaw joint & long raptorial hands',
          es: 'Articulación mandibular intramandibular flexible y largas manos rapaces',
        },
        evolutionaryContext: {
          en: 'Described from the complete skull and skeleton PVSJ 407 (Sereno & Novas 1992), Herrerasaurus combined a sliding hinge midway along the lower jaw—absorbing struggling-prey stresses—with long three-fingered grasping hands and recurved claws, even while retaining ancestral traits in its pelvis and ankle.',
          es: 'Descrito a partir del cráneo y esqueleto completos PVSJ 407 (Sereno & Novas 1992), Herrerasaurus combinaba una bisagra deslizante en el punto medio de la mandíbula inferior —que absorbía las tensiones de presas que forcejeaban— con largas manos prensiles de tres dedos y garras recurvadas, aun conservando rasgos ancestrales en la pelvis y el tobillo.',
        },
        claims: [
          {
            text: {
              en: 'PVSJ 407 directly preserves an intramandibular jaw joint and elongated three-fingered grasping forelimbs in Carnian Herrerasaurus.',
              es: 'PVSJ 407 conserva directamente una articulación mandibular intramandibular y extremidades anteriores prensiles alargadas de tres dedos en el Herrerasaurus del Carniense.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Sereno, P. C., & Novas, F. E. (1992). The complete skull and skeleton of an early dinosaur. Science, 258(5085), 1137–1140.',
                url: 'https://doi.org/10.1126/science.258.5085.1137',
                year: 1992,
              },
            ],
          },
        ],
      },
      {
        kind: 'timeline_sequence',
        id: 'ischigualasto-carnian-succession',
        title: {
          en: 'Carnian Rift Valley Stratigraphic Context',
          es: 'Contexto estratigráfico del valle de rift carniense',
        },
        summary: {
          en: 'Radiometric ash ages bracket Herrerasaurus and Eoraptor near the base of the Ischigualasto Formation before dinosaur abundance increased later in the Triassic.',
          es: 'Las edades radiométricas de cenizas acotan a Herrerasaurus y Eoraptor cerca de la base de la Formación Ischigualasto, antes de que aumentara la abundancia de dinosaurios más adelante en el Triásico.',
        },
        stages: [
          {
            label: { en: 'Base of Ischigualasto Formation (~231.4 Ma)', es: 'Base de la Formación Ischigualasto (~231.4 Ma)' },
            detail: {
              en: '40Ar/39Ar dating of volcanic tuffs anchors the oldest Ischigualasto dinosaur horizons, where dinosaurs comprised a modest share of tetrapod fossils.',
              es: 'La datación 40Ar/39Ar de tobas volcánicas fija los horizontes más antiguos con dinosaurios de Ischigualasto, donde los dinosaurios representaban una proporción modesta de los fósiles de tetrápodos.',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Mid-to-Upper Ischigualasto (~228–225.9 Ma)', es: 'Ischigualasto medio a superior (~228–225.9 Ma)' },
            detail: {
              en: 'Early dinosaur lineages persisted alongside dominant rhynchosaurs and pseudosuchians prior to later Norian–Rhaetian dinosaur dominance.',
              es: 'Los linajes tempranos de dinosaurios persistieron junto a rincosaurios y pseudosuquios dominantes antes de la posterior dominancia dinosauriana del Noriense–Rhaetiense.',
            },
            evidenceLevel: 'observed',
          },
        ],
        claims: [
          {
            text: {
              en: 'Radiometric 40Ar/39Ar tuff ages bracket the Ischigualasto Formation to ~231.4–225.9 Ma, with early dinosaurs representing minor faunal components.',
              es: 'Las edades radiométricas 40Ar/39Ar de tobas acotan la Formación Ischigualasto a ~231.4–225.9 Ma, con los dinosaurios tempranos como componentes faunísticos minoritarios.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Martínez, R. N., Sereno, P. C., Alcober, O. A., Colombi, C. E., Renne, P. R., Montañez, I. P., & Currie, B. S. (2011). A basal dinosaur from the dawn of the dinosaur era in southwestern Pangaea. Science, 331(6014), 206–210.',
                url: 'https://doi.org/10.1126/science.1198467',
                year: 2011,
              },
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'ischigualasto-early-dinosaur-web',
        title: {
          en: 'Sharing Pangaea with Eoraptor & Non-Dinosaurian Tetrapods',
          es: 'Compartiendo Pangea con Eoraptor y tetrápodos no dinosaurianos',
        },
        summary: {
          en: 'Herrerasaurus hunted small-to-medium tetrapods across southwestern Gondwanan floodplains shared with smaller Eoraptor.',
          es: 'Herrerasaurus cazaba tetrápodos pequeños y medianos en las llanuras aluviales del suroeste de Gondwana compartidas con el más pequeño Eoraptor.',
        },
        coexistingTaxaNote: {
          en: 'In the Scaphonyx-Exaeretodon-Herrerasaurus biozone of the Ischigualasto Formation (Martínez et al. 2011), Herrerasaurus was the largest dinosaurian carnivore, coexisting with the 1-meter omnivore Eoraptor lunensis as well as larger non-dinosaurian pseudosuchians and dicynodonts.',
          es: 'En la biozona de Scaphonyx-Exaeretodon-Herrerasaurus de la Formación Ischigualasto (Martínez et al. 2011), Herrerasaurus era el mayor carnívoro dinosauriano y coexistía con el omnívoro de 1 metro Eoraptor lunensis, así como con pseudosuquios y dicinodontos no dinosaurianos de mayor tamaño.',
        },
        linkedSpeciesSlugs: ['eoraptor-lunensis'],
        claims: [
          {
            text: {
              en: 'Herrerasaurus ischigualastensis and Eoraptor lunensis co-occur within the lower Ischigualasto Formation biozone (~231.4–227 Ma).',
              es: 'Herrerasaurus ischigualastensis y Eoraptor lunensis coexisten dentro de la biozona inferior de la Formación Ischigualasto (~231.4–227 Ma).',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Martínez, R. N., et al. (2011). A basal dinosaur from the dawn of the dinosaur era in southwestern Pangaea. Science, 331(6014), 206–210.',
                url: 'https://doi.org/10.1126/science.1198467',
                year: 2011,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'herrerasaurus-pvsj-407-record',
        title: {
          en: 'PVSJ 407 & Ischigualasto Preservation',
          es: 'PVSJ 407 y la preservación en Ischigualasto',
        },
        summary: {
          en: 'Volcanic floodplain sediments preserved articulated skulls and skeletons that resolved decades of debate over Herrerasaurus anatomy.',
          es: 'Los sedimentos de llanuras aluviales volcánicas preservaron cráneos y esqueletos articulados que resolvieron décadas de debate sobre la anatomía de Herrerasaurus.',
        },
        recoveredSummary: {
          en: 'PVSJ 407 preserves a complete articulated skull and postcranial skeleton from San Juan Province, Argentina, establishing cranial, pelvic, and manual morphology.',
          es: 'PVSJ 407 conserva un cráneo y esqueleto poscraneal articulados completos procedentes de la provincia de San Juan, Argentina, estableciendo la morfología craneal, pélvica y manual.',
        },
        reconstructedSummary: {
          en: 'Soft tissues, coloration, and exact stem-saurischian versus early-theropod phylogenetic branching remain inferred or debated.',
          es: 'Los tejidos blandos, la coloración y la ramificación filogenética exacta como saurisquio basal frente a terópodo temprano siguen siendo inferidos o debatidos.',
        },
        specimenIds: ['pvsj-407'],
        claims: [
          {
            text: {
              en: 'PVSJ 407 provides primary cranial and postcranial evidence for Herrerasaurus ischigualastensis in the Ischigualasto Formation.',
              es: 'PVSJ 407 aporta evidencia craneal y poscraneal primaria para Herrerasaurus ischigualastensis en la Formación Ischigualasto.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Sereno, P. C., & Novas, F. E. (1992). The complete skull and skeleton of an early dinosaur. Science, 258(5085), 1137–1140.',
                url: 'https://doi.org/10.1126/science.258.5085.1137',
                year: 1992,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    speciesSlug: 'eoraptor-lunensis',
    subtitle: {
      en: 'Mosaic Heterodont Dentition & the Early Saurischian Split',
      es: 'Dentición heterodonta en mosaico y la divergencia temprana de los saurisquios',
    },
    overview: {
      en: 'At ~1 meter long, Eoraptor lunensis preserves one of the earliest dinosaur skeletons—and a mosaic of traits that still fuels phylogenetic debate between early theropods and sauropodomorphs.',
      es: 'Con ~1 metro de longitud, Eoraptor lunensis conserva uno de los esqueletos de dinosaurio más antiguos y un mosaico de rasgos que aún alimenta el debate filogenético entre terópodos tempranos y sauropodomorfos.',
    },
    chapters: [
      {
        kind: 'evidence_breakdown',
        id: 'eoraptor-phylogenetic-uncertainty',
        title: {
          en: 'Early Theropod vs. Basal Sauropodomorph Debate',
          es: 'Debate entre terópodo temprano y sauropodomorfo basal',
        },
        summary: {
          en: 'Because Eoraptor lived close to the split between major saurischian clades, it combines traits seen in both carnivorous theropods and early herbivorous sauropodomorphs.',
          es: 'Debido a que Eoraptor vivió cerca de la divergencia entre los principales clados saurisquios, combina rasgos observados tanto en terópodos carnívoros como en los primeros sauropodomorfos herbívoros.',
        },
        preservedElements: {
          en: 'PVSJ 512 preserves a nearly complete ~1 m skeleton with hollow limb bones, grasping hands, and heterodont dentition combining serrated blades and leaf-shaped teeth (Sereno et al. 1993).',
          es: 'PVSJ 512 conserva un esqueleto casi completo de ~1 m con huesos huecos en las extremidades, manos prensiles y dentición heterodonta que combina cuchillas aserradas y dientes en forma de hoja (Sereno et al. 1993).',
        },
        inferredElements: {
          en: 'Mixed dental morphology supports an omnivorous diet consuming both small prey and soft plant material.',
          es: 'La morfología dental mixta respalda una dieta omnívora que consumía tanto pequeñas presas como material vegetal blando.',
        },
        uncertainQuestions: {
          en: 'Whether Eoraptor lunensis represents a basal theropod (Sereno et al. 1993) or a basal sauropodomorph / early saurischian (Martínez et al. 2011) remains actively debated in cladistic analyses.',
          es: 'Sigue debatiéndose activamente en análisis cladísticos si Eoraptor lunensis representa un terópodo basal (Sereno et al. 1993) o un sauropodomorfo basal / saurisquio temprano (Martínez et al. 2011).',
        },
        claims: [
          {
            text: {
              en: 'Placement of Eoraptor lunensis as a basal theropod versus an early sauropodomorph/saurischian remains uncertain across competing phylogenetic analyses.',
              es: 'La ubicación de Eoraptor lunensis como terópodo basal frente a sauropodomorfo temprano o saurisquio sigue siendo incierta entre análisis filogenéticos en competencia.',
            },
            evidenceLevel: 'uncertain',
            verificationState: 'verified',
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
          },
        ],
      },
      {
        kind: 'comparison',
        id: 'eoraptor-heterodont-comparison',
        title: {
          en: 'Heterodont Teeth & Lightweight Cursorial Build',
          es: 'Dientes heterodontos y constitución cursorial ligera',
        },
        summary: {
          en: 'Contrasting tooth shapes in one jaw underscore dietary flexibility at the dawn of dinosaur evolution.',
          es: 'Las formas dentales contrastantes en una misma mandíbula subrayan la flexibilidad alimentaria en los albores de la evolución de los dinosaurios.',
        },
        items: [
          {
            label: { en: 'Maxillary & Posterior Teeth', es: 'Dientes maxilares y posteriores' },
            metric: { en: 'Serrated blades & leaf-shaped crowns', es: 'Cuchillas aserradas y coronas en forma de hoja' },
            detail: {
              en: 'Anterior teeth are recurved and finely serrated, whereas posterior/dentary crowns are broader and leaf-shaped, consistent with omnivory.',
              es: 'Los dientes anteriores son recurvados y finamente aserrados, mientras que las coronas posteriores y dentarias son más anchas y en forma de hoja, lo que concuerda con la omnivoría.',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Cursorial Proportions', es: 'Proporciones cursoriales' },
            metric: { en: '~1 m length; hollow long bones', es: '~1 m de longitud; huesos largos huecos' },
            detail: {
              en: 'Elongated tibiae and hollow limb shafts indicate an agile, lightweight bipedal runner across Carnian floodplains.',
              es: 'Las tibias alargadas y las diáfisis huecas de las extremidades indican un corredor bípedo ágil y ligero en las llanuras aluviales del Carniense.',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Eoraptor lunensis preserves both recurved serrated teeth and leaf-shaped crowns in PVSJ 512, supporting omnivorous foraging.',
              es: 'Eoraptor lunensis conserva tanto dientes recurvados aserrados como coronas en forma de hoja en PVSJ 512, lo que respalda un forrajeo omnívoro.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Sereno, P. C., et al. (1993). Primitive dinosaur skeleton from Argentina and the early evolution of Dinosauria. Nature, 361, 64–66.',
                url: 'https://doi.org/10.1038/361064a0',
                year: 1993,
              },
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'eoraptor-ischigualasto-community',
        title: {
          en: 'Foraging Beside Herrerasaurus',
          es: 'Forrajeo junto a Herrerasaurus',
        },
        summary: {
          en: 'Small-bodied Eoraptor shared Ischigualasto river valleys with larger Herrerasaurus and non-dinosaurian amniotes.',
          es: 'El pequeño Eoraptor compartió los valles fluviales de Ischigualasto con el más grande Herrerasaurus y amniotas no dinosaurianos.',
        },
        coexistingTaxaNote: {
          en: 'Recovered from the same Carnian Ischigualasto Formation biozone as Herrerasaurus ischigualastensis (Martínez et al. 2011), Eoraptor occupied a small-bodied omnivore niche beneath dominant rhynchosaurs and carnivorous pseudosuchians.',
          es: 'Recuperado de la misma biozona carniense de la Formación Ischigualasto que Herrerasaurus ischigualastensis (Martínez et al. 2011), Eoraptor ocupó un nicho omnívoro de pequeño tamaño por debajo de los rincosaurios dominantes y los pseudosuquios carnívoros.',
        },
        linkedSpeciesSlugs: ['herrerasaurus-ischigualastensis'],
        claims: [
          {
            text: {
              en: 'Eoraptor lunensis and Herrerasaurus ischigualastensis co-occur in the lower Ischigualasto Formation (~231.4–227 Ma).',
              es: 'Eoraptor lunensis y Herrerasaurus ischigualastensis coexisten en la Formación Ischigualasto inferior (~231.4–227 Ma).',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Martínez, R. N., et al. (2011). A basal dinosaur from the dawn of the dinosaur era in southwestern Pangaea. Science, 331(6014), 206–210.',
                url: 'https://doi.org/10.1126/science.1198467',
                year: 2011,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'eoraptor-pvsj-512-record',
        title: {
          en: 'Holotype PVSJ 512 & What Remains Unknown',
          es: 'Holotipo PVSJ 512 y lo que sigue siendo desconocido',
        },
        summary: {
          en: 'A single well-preserved holotype anchors much of our anatomical knowledge of Eoraptor lunensis.',
          es: 'Un único holotipo bien preservado sustenta gran parte de nuestro conocimiento anatómico de Eoraptor lunensis.',
        },
        recoveredSummary: {
          en: 'PVSJ 512 preserves a nearly complete articulated skull and skeleton (~1 m long) from the Ischigualasto Formation of San Juan Province, Argentina.',
          es: 'PVSJ 512 conserva un cráneo y esqueleto articulados casi completos (~1 m de longitud) procedentes de la Formación Ischigualasto de la provincia de San Juan, Argentina.',
        },
        reconstructedSummary: {
          en: 'Skin integument, coloration, and population-level ontogenetic variation remain inferred or unknown pending larger sample sizes.',
          es: 'El tegumento cutáneo, la coloración y la variación ontogenética a nivel poblacional siguen siendo inferidos o desconocidos a la espera de tamaños muestrales mayores.',
        },
        specimenIds: ['pvsj-512'],
        claims: [
          {
            text: {
              en: 'PVSJ 512 anchors skeletal and cranial anatomy of Eoraptor lunensis in the Carnian Ischigualasto Formation.',
              es: 'PVSJ 512 sustenta la anatomía esquelética y craneal de Eoraptor lunensis en la Formación Ischigualasto del Carniense.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Sereno, P. C., et al. (1993). Primitive dinosaur skeleton from Argentina and the early evolution of Dinosauria. Nature, 361, 64–66.',
                url: 'https://doi.org/10.1038/361064a0',
                year: 1993,
              },
            ],
          },
        ],
      },
    ],
  },
];
