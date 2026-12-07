import type { SpeciesStoryRecord } from '@/lib/schemas/science';

export const WNA_SPECIES_STORIES: SpeciesStoryRecord[] = [
  {
    speciesSlug: 'tyrannosaurus-rex',
    subtitle: {
      en: 'From Slender Juvenile Morphs to Bone-Crushing Apex Predator',
      es: 'De morfotipos juveniles gráciles a superdepredador triturador de huesos',
    },
    overview: {
      en: 'Across latest Maastrichtian floodplains of Laramidia (~68–66 Ma), Tyrannosaurus rex transitioned into an adult osteophagous predator with deeply fused skull bones and extreme bite mechanics—while the taxonomic identity of smaller coexisting tyrannosaurs remains an active scientific debate.',
      es: 'En las llanuras aluviales del Maastrichtiense terminal de Laramidia (~68–66 Ma), Tyrannosaurus rex pasaba a convertirse en un depredador osteófago adulto con huesos craneales profundamente fusionados y una mecánica de mordida extrema, mientras la identidad taxonómica de tiranosaurios más pequeños coexistentes sigue siendo objeto de debate científico activo.',
    },
    chapters: [
      {
        kind: 'ontogeny',
        id: 'growth-and-nanotyrannus-debate',
        title: {
          en: 'Growth Series & the Nanotyrannus Debate',
          es: 'Serie de crecimiento y el debate sobre Nanotyrannus',
        },
        summary: {
          en: 'Large Tyrannosaurus rex skeletons document pronounced skull deepening and mass gain into adulthood, whereas whether small slender Hell Creek individuals represent juvenile T. rex or a distinct coexisting taxon (Nanotyrannus) remains scientifically contested.',
          es: 'Los esqueletos grandes de Tyrannosaurus rex documentan un marcado engrosamiento vertical del cráneo y ganancia de masa hasta la adultez, mientras sigue siendo objeto de debate científico si los individuos pequeños y gráciles de Hell Creek representan juveniles de T. rex o un taxón distinto coexistente (Nanotyrannus).',
        },
        stages: [
          {
            stageName: {
              en: 'Small Slender Hell Creek Morphs (e.g., BMRP 2002.4.1 "Jane" & "Dueling Dinosaurs")',
              es: 'Morfotipos pequeños y gráciles de Hell Creek (p. ej., BMRP 2002.4.1 «Jane» y «Dueling Dinosaurs»)',
            },
            estimatedSize: {
              en: '~6.5 m body length; narrow snout, ziphodont teeth, relatively long forelimbs',
              es: '~6.5 m de longitud corporal; hocico estrecho, dientes zifodontos y extremidades anteriores relativamente largas',
            },
            notes: {
              en: 'Carr (2020) and Woodward et al. (2020) interpreted BMRP 2002.4.1 and similar slender individuals as rapidly growing immature T. rex experiencing ontogenetic niche shifts. In contrast, Longrich & Saitta (2024) and Zanno & Napoli (2025) documented decelerating growth lines, distinct cranial/dental traits, and forelimb proportions in small-bodied Hell Creek specimens (including the "Dueling Dinosaurs" tyrannosaur), supporting Nanotyrannus as a separate coexisting taxon.',
              es: 'Carr (2020) y Woodward et al. (2020) interpretaron BMRP 2002.4.1 e individuos gráciles similares como T. rex inmaduros de crecimiento rápido que experimentaban cambios ontogenéticos de nicho. En contraste, Longrich & Saitta (2024) y Zanno & Napoli (2025) documentaron líneas de crecimiento desaceleradas, rasgos craneales y dentales distintivos y proporciones de extremidades anteriores en especímenes de cuerpo pequeño de Hell Creek (incluido el tiranosaurio de «Dueling Dinosaurs»), respaldando a Nanotyrannus como un taxón separado coexistente.',
            },
            evidenceLevel: 'uncertain',
          },
          {
            stageName: {
              en: 'Adolescent-to-Subadult Transition',
              es: 'Transición de adolescente a subadulto',
            },
            estimatedSize: {
              en: '~8–10 m body length; rapid bone remodeling and cranial broadening',
              es: '~8–10 m de longitud corporal; remodelación ósea rápida y ensanchamiento craneal',
            },
            notes: {
              en: 'Histological growth series reconstruct an accelerated teenage growth phase during which skull depth, temporal musculature, and tooth robustness increased substantially toward adult osteophagous proportions.',
              es: 'Las series histológicas de crecimiento reconstruyen una fase de crecimiento juvenil acelerada durante la cual la altura del cráneo, la musculatura temporal y la robustez dental aumentaron sustancialmente hacia proporciones osteófagas adultas.',
            },
            evidenceLevel: 'inferred',
          },
          {
            stageName: {
              en: 'Somatic Adult Tyrannosaurus rex',
              es: 'Tyrannosaurus rex somáticamente adulto',
            },
            estimatedSize: {
              en: '~12 m body length; deeply fused nasals and robust oval-sectioned teeth',
              es: '~12 m de longitud corporal; nasales profundamente fusionados y dientes robustos de sección ovalada',
            },
            notes: {
              en: 'Mature Hell Creek and Lancian skeletons directly preserve heavy osteological fusion, wide postorbital skull expansion, and thick incrassate crowns capable of resisting high torsional loads.',
              es: 'Los esqueletos maduros de Hell Creek y del Lanciense preservan directamente una intensa fusión osteológica, amplia expansión postorbital del cráneo y coronas gruesas incrasadas capaces de resistir altas cargas de torsión.',
            },
            evidenceLevel: 'observed',
          },
        ],
        claims: [
          {
            text: {
              en: 'Mature Tyrannosaurus rex skeletons exhibit deeply fused nasals, broadened skulls, and thicker teeth than smaller tyrannosaurids, with rapid subadult growth reconstructed from bone histology.',
              es: 'Los esqueletos maduros de Tyrannosaurus rex muestran nasales profundamente fusionados, cráneos ensanchados y dientes más gruesos que los de tiranosáuridos más pequeños, con un crecimiento subadulto rápido reconstruido mediante histología ósea.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Carr, T. D. (2020). A high-resolution growth series of Tyrannosaurus rex obtained from multiple lines of evidence. PeerJ, 8, e9192.',
                url: 'https://doi.org/10.7717/peerj.9192',
                year: 2020,
              },
              {
                label:
                  'Woodward, H. N., Tremaine, K., Williams, S. A., Zanno, L. E., Horner, J. R., & Myhrvold, N. (2020). Growing up Tyrannosaurus rex: Osteohistology refutes the pygmy "Nanotyrannus" and supports ontogenetic niche partitioning in juvenile Tyrannosaurus. Science Advances, 6(1), eaax6250.',
                url: 'https://doi.org/10.1126/sciadv.aax6250',
                year: 2020,
              },
            ],
          },
          {
            text: {
              en: 'Taxonomic assignment of small slender Hell Creek tyrannosaurs—such as BMRP 2002.4.1 ("Jane") and the "Dueling Dinosaurs" specimen—as juvenile T. rex versus a distinct coexisting Nanotyrannus taxon remains unresolved across competing peer-reviewed studies.',
              es: 'La asignación taxonómica de los tiranosaurios pequeños y gráciles de Hell Creek —como BMRP 2002.4.1 («Jane») y el espécimen de «Dueling Dinosaurs»— como juveniles de T. rex frente a un taxón distinto coexistente de Nanotyrannus sigue sin resolverse entre estudios revisados por pares en competencia.',
            },
            evidenceLevel: 'uncertain',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Carr, T. D. (2020). A high-resolution growth series of Tyrannosaurus rex obtained from multiple lines of evidence. PeerJ, 8, e9192.',
                url: 'https://doi.org/10.7717/peerj.9192',
                year: 2020,
              },
              {
                label:
                  'Woodward, H. N., et al. (2020). Growing up Tyrannosaurus rex: Osteohistology refutes the pygmy "Nanotyrannus" and supports ontogenetic niche partitioning in juvenile Tyrannosaurus. Science Advances, 6(1), eaax6250.',
                url: 'https://doi.org/10.1126/sciadv.aax6250',
                year: 2020,
              },
              {
                label:
                  'Longrich, N. R., & Saitta, E. T. (2024). Taxonomic Status of Nanotyrannus lancensis (Dinosauria: Tyrannosauroidea)—A Distinct Taxon of Small-Bodied Tyrannosaur. Fossil Studies, 2(1), 1–66.',
                url: 'https://doi.org/10.3390/fossils2010001',
                year: 2024,
              },
              {
                label:
                  'Zanno, L. E., & Napoli, J. G. (2025). Nanotyrannus and Tyrannosaurus coexisted at the close of the Cretaceous. Nature, 648(8093), 357–367.',
                url: 'https://doi.org/10.1038/s41586-025-09801-6',
                year: 2025,
              },
            ],
          },
        ],
      },
      {
        kind: 'biomechanics',
        id: 'jaw-architecture-and-osteophagy',
        title: {
          en: 'Jaw Architecture & Bone-Crushing Specialization',
          es: 'Arquitectura mandibular y especialización trituradora de huesos',
        },
        summary: {
          en: 'Fused cranial sutures, robust dentition, and physical tooth-indentation traces show Tyrannosaurus rex was specialized for osteophagy—biting through and fracturing dense bone during feeding.',
          es: 'Las suturas craneales fusionadas, la dentición robusta y las marcas físicas de hendiduras dentales muestran que Tyrannosaurus rex estaba especializado para la osteofagia: morder y fracturar hueso denso al alimentarse.',
        },
        measurements: [
          {
            label: { en: 'Cranial & Dental Reinforcement', es: 'Refuerzo craneal y dental' },
            value: { en: 'Fused nasals & incrassate teeth', es: 'Nasales fusionados y dientes incrasados' },
            method: {
              en: 'Direct osteological observation of fused nasal arches and deeply rooted oval tooth crowns',
              es: 'Observación osteológica directa de arcos nasales fusionados y coronas dentales ovaladas de raíz profunda',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Multi-Body Posterior Bite Range', es: 'Rango de mordida posterior multicuerpo' },
            value: { en: '~35–57 kN', es: '~35–57 kN' },
            method: {
              en: '3D multi-body dynamic modeling across muscle-architecture sensitivity bounds (Bates & Falkingham 2012)',
              es: 'Modelado dinámico multicuerpo en 3D a través de límites de sensibilidad de arquitectura muscular (Bates & Falkingham 2012)',
            },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Osteophagy Bite & Tooth-Tip Stress', es: 'Mordida osteófaga y tensión en la punta dental' },
            value: { en: '~34.5 kN · up to ~2,974 MPa', es: '~34.5 kN · hasta ~2,974 MPa' },
            method: {
              en: 'Muscle-architecture reconstruction paired with tooth-pressure indentation scaling (Gignac & Erickson 2017)',
              es: 'Reconstrucción de arquitectura muscular combinada con escalado de presión de indentación dental (Gignac & Erickson 2017)',
            },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Bone-Puncturing Feeding Traces', es: 'Huellas alimentarias de punción ósea' },
            value: { en: 'Deep cortical bone punctures', es: 'Punciones profundas en hueso cortical' },
            method: {
              en: 'Measured tooth-marked Triceratops pelvis indentations compared against mechanical bone-fracture thresholds (Erickson et al. 1996)',
              es: 'Medición de marcas dentales en pelvis de Triceratops comparadas con umbrales mecánicos de fractura ósea (Erickson et al. 1996)',
            },
            evidenceLevel: 'observed',
          },
        ],
        claims: [
          {
            text: {
              en: 'Deeply fused nasal bones, thick incrassate teeth, and puncture traces on Triceratops pelvic bone document osteophagous feeding capable of fracturing dense cortical bone.',
              es: 'Los huesos nasales profundamente fusionados, los dientes gruesos incrasados y las marcas de punción en hueso pélvico de Triceratops documentan una alimentación osteófaga capaz de fracturar hueso cortical denso.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Erickson, G. M., Van Kirk, S. D., Su, J., Levenston, M. E., Caler, W. E., & Carter, D. R. (1996). Bite-force estimation for Tyrannosaurus rex from tooth-marked bones. Nature, 382, 706–708.',
                url: 'https://doi.org/10.1038/382706a0',
                year: 1996,
              },
            ],
          },
          {
            text: {
              en: 'Multi-body dynamics and tooth-pressure biomechanical models estimate adult posterior bite forces spanning roughly 34.5–57 kN and localized tooth-tip pressures up to ~2,974 MPa.',
              es: 'Los modelos biomecánicos de dinámica multicuerpo y presión dental estiman fuerzas de mordida posterior en adultos de aproximadamente 34.5–57 kN y presiones localizadas en la punta dental de hasta ~2,974 MPa.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Bates, K. T., & Falkingham, P. L. (2012). Estimating maximum bite performance in Tyrannosaurus rex using multi-body dynamics. Biology Letters, 8(4), 660–664.',
                url: 'https://doi.org/10.1098/rsbl.2012.0056',
                year: 2012,
              },
              {
                label:
                  'Gignac, P. M., & Erickson, G. M. (2017). The biomechanics behind extreme osteophagy in Tyrannosaurus rex. Scientific Reports, 7, 2012.',
                url: 'https://doi.org/10.1038/s41598-017-02161-w',
                year: 2017,
              },
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'hell-creek-predator-prey-web',
        title: {
          en: 'Coastal Floodplain Feeding Ecology',
          es: 'Ecología alimentaria en las llanuras aluviales costeras',
        },
        summary: {
          en: 'Physical bite traces across Lancian river basins demonstrate both active predation on living herbivores and osteophagous scavenging on carcasses.',
          es: 'Las huellas físicas de mordeduras en cuencas fluviales lancienses demuestran tanto depredación activa sobre herbívoros vivos como carroñeo osteófago de cadáveres.',
        },
        coexistingTaxaNote: {
          en: 'In Hell Creek and correlative Maastrichtian strata, Tyrannosaurus rex coexisted across coastal floodplains and inland river valleys with Triceratops and Edmontosaurus. Rather than relying on speculative arena duels, trophic links rest on direct physical traces: a tyrannosaurid tooth crown embedded and healed inside a hadrosaurid caudal vertebra (DePalma et al. 2013, demonstrating survival of an active attack) alongside bone-fracturing bite traces on a Triceratops pelvis (Erickson et al. 1996) and basin-scale habitat overlap (Lyson & Longrich 2011). Both active predation and scavenging contributed to its ecological role.',
          es: 'En Hell Creek y estratos maastrichtienses correlativos, Tyrannosaurus rex coexistió en llanuras aluviales costeras y valles fluviales interiores con Triceratops y Edmontosaurus. En lugar de basarse en duelos especulativos, los vínculos tróficos descansan en trazas físicas directas: una corona dental de tiranosáurido incrustada y cicatrizada dentro de una vértebra caudal de hadrosáurido (DePalma et al. 2013, que demuestra la supervivencia a un ataque activo) junto con marcas de mordedura que fracturaron hueso en una pelvis de Triceratops (Erickson et al. 1996) y solapamiento de hábitat a escala de cuenca (Lyson & Longrich 2011). Tanto la depredación activa como el carroñeo contribuyeron a su papel ecológico.',
        },
        linkedSpeciesSlugs: ['triceratops-horridus', 'edmontosaurus-annectens'],
        claims: [
          {
            text: {
              en: 'A tyrannosaurid tooth crown embedded and overgrown by healed bone in a hadrosaurid tail vertebra provides direct evidence of active predation survived by the prey.',
              es: 'Una corona dental de tiranosáurido incrustada y recubierta por hueso cicatrizado en una vértebra caudal de hadrosáurido aporta evidencia directa de depredación activa a la que sobrevivió la presa.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'DePalma, R. A., Burnham, D. A., Martin, L. D., Rothschild, B. M., & Larson, P. L. (2013). Physical evidence of predatory behavior in Tyrannosaurus rex. PNAS, 110(31), 12560–12564.',
                url: 'https://doi.org/10.1073/pnas.1216534110',
                year: 2013,
              },
            ],
          },
          {
            text: {
              en: 'Stratigraphic occurrence data and feeding marks across Hell Creek, Lance, and Scollard formations show T. rex overlapped with Triceratops and Edmontosaurus while utilizing both predation and carcass osteophagy.',
              es: 'Los datos de ocurrencia estratigráfica y las marcas alimentarias en las formaciones Hell Creek, Lance y Scollard muestran que T. rex coincidió con Triceratops y Edmontosaurus mientras practicaba tanto la depredación como la osteofagia de carroña.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Erickson, G. M., et al. (1996). Bite-force estimation for Tyrannosaurus rex from tooth-marked bones. Nature, 382, 706–708.',
                url: 'https://doi.org/10.1038/382706a0',
                year: 1996,
              },
              {
                label:
                  'Lyson, T. R., & Longrich, N. R. (2011). Spatial niche partitioning in dinosaurs from the latest Cretaceous (Maastrichtian) of North America. Proc. R. Soc. B, 278(1709), 1158–1164.',
                url: 'https://doi.org/10.1098/rspb.2010.1444',
                year: 2011,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'observed-vs-reconstructed-rex',
        title: {
          en: 'What Is Recovered vs. Reconstructed',
          es: 'Qué se recupera frente a qué se reconstruye',
        },
        summary: {
          en: 'Even among the best-known theropods, individual skeletons are incomplete; museum mounts and life restorations combine recovered fossil bone with careful anatomical inference.',
          es: 'Incluso entre los terópodos mejor conocidos, los esqueletos individuales están incompletos; los montajes museográficos y las reconstrucciones en vida combinan hueso fósil recuperado con cuidadosa inferencia anatómica.',
        },
        recoveredSummary: {
          en: 'Major Lancian skeletons such as USNM 555000, FMNH PR 2081, and MOR 1125 preserve substantial cranial elements, vertebrae, ribs, pelvic girdles, and hindlimb bones, anchoring body proportions across latest Maastrichtian units (~68–66 Ma).',
          es: 'Grandes esqueletos lancienses como USNM 555000, FMNH PR 2081 y MOR 1125 conservan numerosos elementos craneales, vértebras, costillas, cinturas pélvicas y huesos de las extremidades posteriores, fijando las proporciones corporales en las unidades del Maastrichtiense terminal (~68–66 Ma).',
        },
        reconstructedSummary: {
          en: 'Missing distal phalanges, tail tips, and unpreserved bilateral elements in museum mounts are cast from companion individuals; full soft-tissue muscle volume, lips or oral mucosa, skin coloration, and adult integument distribution remain reconstructed inferences.',
          es: 'Las falanges distales faltantes, los extremos de la cola y los elementos bilaterales no preservados en los montajes de museo se moldean a partir de individuos acompañantes; el volumen muscular completo de tejidos blandos, los labios o mucosa oral, la coloración de la piel y la distribución del tegumento adulto siguen siendo inferencias reconstruidas.',
        },
        specimenIds: ['usnm-555000', 'fmnh-pr-2081', 'mor-1125'],
        claims: [
          {
            text: {
              en: 'Multiple articulated and associated Lancian skeletons establish adult T. rex skeletal proportions, whereas missing bones in individual specimens are supplemented via comparative casts and soft tissues are inferred.',
              es: 'Múltiples esqueletos lancienses articulados y asociados establecen las proporciones esqueléticas de T. rex adulto, mientras que los huesos faltantes en especímenes individuales se completan con réplicas comparativas y los tejidos blandos son inferidos.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Carr, T. D. (2020). A high-resolution growth series of Tyrannosaurus rex obtained from multiple lines of evidence. PeerJ, 8, e9192.',
                url: 'https://doi.org/10.7717/peerj.9192',
                year: 2020,
              },
              {
                label:
                  'Fowler, D. W. (2017). Revised geochronology, correlation, and dinosaur stratigraphic ranges of the Santonian-Maastrichtian (Late Cretaceous) formations of the Western Interior of North America. PLOS ONE, 12(11), e0188426.',
                url: 'https://doi.org/10.1371/journal.pone.0188426',
                year: 2017,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    speciesSlug: 'triceratops-horridus',
    subtitle: {
      en: 'Self-Sharpening Dental Batteries, Cranial Remodeling & Frill Evidence',
      es: 'Baterías dentales autoafilables, remodelación craneal y evidencia de la gola',
    },
    overview: {
      en: 'Triceratops horridus dominated lower-to-middle Hell Creek and Lance lowland communities using complex shearing tooth batteries and heavily remodeled skulls whose ontogenetic changes fuel ongoing ceratopsian research.',
      es: 'Triceratops horridus dominó las comunidades de tierras bajas de Hell Creek inferior-medio y Lance gracias a complejas baterías dentales cortantes y cráneos intensamente remodelados cuyos cambios ontogenéticos impulsan la investigación ceratopsiana actual.',
    },
    chapters: [
      {
        kind: 'adaptive_trait',
        id: 'five-tissue-shearing-battery',
        title: {
          en: 'Five-Tissue Self-Sharpening Shearing Battery',
          es: 'Batería dental cortante autoafilable de cinco tejidos',
        },
        summary: {
          en: 'Unlike simple reptilian peg teeth, Triceratops horridus evolved tightly packed dental batteries built from five distinct dental tissues that wore unevenly to keep slicing edges sharp.',
          es: 'A diferencia de los simples dientes cónicos reptilianos, Triceratops horridus desarrolló baterías dentales densamente compactadas formadas por cinco tejidos dentales distintos que se desgastaban de forma desigual para mantener afilados los bordes cortantes.',
        },
        traitName: {
          en: 'Five-tissue self-sharpening shearing dental battery',
          es: 'Batería dental cortante autoafilable de cinco tejidos',
        },
        evolutionaryContext: {
          en: 'Histological sectioning demonstrates five biomechanically distinct tissues—enamel, orthodentine, vasodentine, cementum, and a specialized mantle/hard dentine layer—arranged so softer tissues erode faster than harder faces. This differential wear maintained steep vertical shearing planes capable of slicing tough fibrous late Cretaceous vegetation.',
          es: 'El seccionamiento histológico demuestra cinco tejidos biomecánicamente distintos —esmalte, ortodentina, vasodentina, cemento y una capa especializada de dentina de manto o dura— dispuestos de modo que los tejidos más blandos se erosionaran más rápido que las caras más duras. Este desgaste diferencial mantenía planos de corte verticales empinados capaces de seccionar la vegetación fibrosa y dura del Cretácico Tardío.',
        },
        claims: [
          {
            text: {
              en: 'Triceratops dental batteries comprise five histologically distinct dental tissues with measurable hardness differences across worn tooth surfaces.',
              es: 'Las baterías dentales de Triceratops comprenden cinco tejidos dentales histológicamente distintos con diferencias medibles de dureza en las superficies dentales desgastadas.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Erickson, G. M., Sidebottom, M. A., Kay, D. I., Turner, K. T., Ip, N., Norell, M. A., Sawyer, W. G., & Krick, B. A. (2015). Wear biomechanics in the slicing dentition of the giant horned dinosaur Triceratops. Science Advances, 1, e1500055.',
                url: 'https://doi.org/10.1126/sciadv.1500055',
                year: 2015,
              },
            ],
          },
          {
            text: {
              en: 'Differential tissue wear passively maintained self-sharpening vertical blades suited for processing tough fibrous plant matter.',
              es: 'El desgaste diferencial de los tejidos mantenía de forma pasiva cuchillas verticales autoafilables aptas para procesar materia vegetal fibrosa y dura.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Erickson, G. M., et al. (2015). Wear biomechanics in the slicing dentition of the giant horned dinosaur Triceratops. Science Advances, 1, e1500055.',
                url: 'https://doi.org/10.1126/sciadv.1500055',
                year: 2015,
              },
            ],
          },
        ],
      },
      {
        kind: 'ontogeny',
        id: 'horns-frill-and-torosaurus-question',
        title: {
          en: 'Horns, Frill Remodeling & the Torosaurus Question',
          es: 'Cuernos, remodelación de la gola y la cuestión de Torosaurus',
        },
        summary: {
          en: 'More than fifty stratigraphically sampled Hell Creek skulls reveal radical horn reorientation and frill remodeling during growth—and raise an unresolved debate over whether Torosaurus represents extreme adult Triceratops.',
          es: 'Más de cincuenta cráneos de Hell Creek muestreados estratigráficamente revelan una reorientación radical de los cuernos y remodelación de la gola durante el crecimiento, y plantean un debate sin resolver sobre si Torosaurus representa un Triceratops adulto extremo.',
        },
        stages: [
          {
            stageName: {
              en: 'Juvenile Cranial Stage',
              es: 'Etapa craneal juvenil',
            },
            estimatedSize: {
              en: 'Skull < 0.8 m; backward-curving brow horns and triangular epoccipitals',
              es: 'Cráneo < 0.8 m; cuernos supraorbitales curvados hacia atrás y epoccipitales triangulares',
            },
            notes: {
              en: 'Young individuals preserved in Hell Creek strata exhibit short, backward-curved supraorbital horn cores and pointed marginal epoccipital ossifications along an unexpanded solid frill.',
              es: 'Los individuos jóvenes preservados en los estratos de Hell Creek muestran núcleos óseos de cuernos supraorbitales cortos y curvados hacia atrás, junto con osificaciones epoccipitales marginales puntiagudas a lo largo de una gola maciza sin expandir.',
            },
            evidenceLevel: 'observed',
          },
          {
            stageName: {
              en: 'Adult T. horridus & Stratigraphic Evolution',
              es: 'T. horridus adulto y evolución estratigráfica',
            },
            estimatedSize: {
              en: 'Skull ~1.8–2.4 m; forward-sweeping brow horns and flattened epoccipitals',
              es: 'Cráneo de ~1.8–2.4 m; cuernos supraorbitales proyectados hacia adelante y epoccipitales aplanados',
            },
            notes: {
              en: 'Through maturation, brow horns reoriented forward while epoccipitals flattened and fused into the frill margin (Horner & Goodwin 2006). Stratigraphic sampling places T. horridus at ~67–66.5 Ma in the lower-to-middle Hell Creek Formation within the broader ~68–66 Ma Lancian window, transitioning upward into T. prorsus (Scannella et al. 2014).',
              es: 'Durante la maduración, los cuernos supraorbitales se reorientaron hacia adelante mientras los epoccipitales se aplanaron y fusionaron al margen de la gola (Horner & Goodwin 2006). El muestreo estratigráfico sitúa a T. horridus entre ~67–66.5 Ma en la parte inferior a media de la Formación Hell Creek dentro de la ventana lanciense más amplia de ~68–66 Ma, transicionando hacia arriba hacia T. prorsus (Scannella et al. 2014).',
            },
            evidenceLevel: 'observed',
          },
          {
            stageName: {
              en: 'Extreme Mature Morph vs. Torosaurus Debate',
              es: 'Morfotipo maduro extremo frente al debate de Torosaurus',
            },
            estimatedSize: {
              en: 'Expanded fenestrated frill (>2.5 m total skull length)',
              es: 'Gola expandida y fenestrada (>2.5 m de longitud craneal total)',
            },
            notes: {
              en: 'Scannella & Horner (2010) proposed that extreme adult Triceratops remodeled and thinned their parietosquamosal frills into fenestrated "Torosaurus" skulls, whereas Longrich & Field (2012) documented mature histology and cranial distinctions supporting Torosaurus as a separate genus.',
              es: 'Scannella & Horner (2010) propusieron que los Triceratops adultos extremos remodelaban y adelgazaban sus golas parietoescamosas hasta formar cráneos fenestrados de tipo «Torosaurus», mientras que Longrich & Field (2012) documentaron histología madura y distinciones craneales que respaldan a Torosaurus como un género separado.',
            },
            evidenceLevel: 'uncertain',
          },
        ],
        claims: [
          {
            text: {
              en: 'Hell Creek growth series directly document brow-horn reorientation from backward-curved juveniles to forward-curved adults, epoccipital flattening, and stratigraphic transition from lower T. horridus to upper T. prorsus.',
              es: 'Las series de crecimiento de Hell Creek documentan directamente la reorientación de los cuernos supraorbitales de juveniles curvados hacia atrás a adultos curvados hacia adelante, el aplanamiento de los epoccipitales y la transición estratigráfica de T. horridus inferior a T. prorsus superior.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Horner, J. R., & Goodwin, M. B. (2006). Major cranial changes during Triceratops ontogeny. Proc. R. Soc. B, 273(1602), 2757–2761.',
                url: 'https://doi.org/10.1098/rspb.2006.3643',
                year: 2006,
              },
              {
                label:
                  'Scannella, J. B., Fowler, D. W., Goodwin, M. B., & Horner, J. R. (2014). Evolutionary trends in Triceratops from the Hell Creek Formation, Montana. PNAS, 111(28), 10245–10250.',
                url: 'https://doi.org/10.1073/pnas.1313334111',
                year: 2014,
              },
            ],
          },
          {
            text: {
              en: 'Whether Torosaurus represents an extreme mature ontogenetic stage of Triceratops or a distinct valid ceratopsid genus remains contested.',
              es: 'Sigue siendo objeto de debate si Torosaurus representa una etapa ontogenética madura extrema de Triceratops o un género ceratópsido válido distinto.',
            },
            evidenceLevel: 'uncertain',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Scannella, J. B., & Horner, J. R. (2010). Torosaurus Marsh, 1891, is Triceratops Marsh, 1889 (Ceratopsidae: Chasmosaurinae): synonymy through ontogeny. Journal of Vertebrate Paleontology, 30(4), 1157–1168.',
                url: 'https://doi.org/10.1080/02724634.2010.483632',
                year: 2010,
              },
              {
                label:
                  'Longrich, N. R., & Field, D. J. (2012). Torosaurus is not Triceratops: ontogeny in chasmosaurine ceratopsids as a case study in dinosaur taxonomy. PLOS ONE, 7(2), e32623.',
                url: 'https://doi.org/10.1371/journal.pone.0032623',
                year: 2012,
              },
            ],
          },
        ],
      },
      {
        kind: 'evidence_breakdown',
        id: 'squamosal-lesions-and-combat',
        title: {
          en: 'Squamosal Lesions & Frill Function Evidence',
          es: 'Lesiones en el escamoso y evidencia sobre la función de la gola',
        },
        summary: {
          en: 'Comparative pathology across horned dinosaurs separates measurable bone-lesion patterns from behavioral and soft-tissue inferences.',
          es: 'La patología comparada entre dinosaurios con cuernos separa los patrones medibles de lesiones óseas de las inferencias conductuales y de tejidos blandos.',
        },
        preservedElements: {
          en: 'Triceratops skulls preserve a statistically elevated incidence of healed periosteal lesions on the squamosal margin of the frill compared with the short-browed Centrosaurus (Farke et al. 2009).',
          es: 'Los cráneos de Triceratops conservan una incidencia estadísticamente elevada de lesiones periósticas cicatrizadas en el margen escamoso de la gola en comparación con Centrosaurus, de cuernos supraorbitales cortos (Farke et al. 2009).',
        },
        inferredElements: {
          en: 'The anatomical placement and higher lesion rate in long-browed Triceratops support intraspecific horn-locking combat between conspecifics as a primary cause of frill trauma, rather than predator defense alone.',
          es: 'La ubicación anatómica y la mayor tasa de lesiones en Triceratops, de largos cuernos supraorbitales, respaldan el combate intraespecífico con enganche de cuernos entre conespecíficos como causa principal del trauma en la gola, más que la defensa frente a depredadores por sí sola.',
        },
        uncertainQuestions: {
          en: 'Exact keratin sheath length over bony horn cores, vascular skin coloration across the frill, and seasonal frequency of sparring encounters remain unresolved.',
          es: 'La longitud exacta de las fundas queratinosas sobre los núcleos óseos de los cuernos, la coloración vascular de la piel en la gola y la frecuencia estacional de los enfrentamientos siguen sin resolverse.',
        },
        claims: [
          {
            text: {
              en: 'Triceratops squamosal bones display significantly higher periosteal lesion rates than Centrosaurus, supporting intraspecific horn-locking behavior while soft-tissue frill display remains uncertain.',
              es: 'Los huesos escamosos de Triceratops presentan tasas significativamente mayores de lesiones periósticas que Centrosaurus, respaldando el comportamiento intraespecífico de combate con cuernos mientras la exhibición de tejidos blandos en la gola sigue siendo incierta.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Farke, A. A., Wolff, E. D. S., & Tanke, D. H. (2009). Evidence of combat in Triceratops. PLOS ONE, 4(1), e4252.',
                url: 'https://doi.org/10.1371/journal.pone.0004252',
                year: 2009,
              },
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'maastrichtian-herbivore-coexistence',
        title: {
          en: 'Maastrichtian Lowland Coexistence',
          es: 'Coexistencia en tierras bajas del Maastrichtiense',
        },
        summary: {
          en: 'Triceratops horridus shared coastal river plains with Edmontosaurus annectens while facing Tyrannosaurus rex predation and scavenging.',
          es: 'Triceratops horridus compartió las llanuras fluviales costeras con Edmontosaurus annectens mientras afrontaba la depredación y el carroñeo de Tyrannosaurus rex.',
        },
        coexistingTaxaNote: {
          en: 'Stratigraphic occurrence syntheses across latest Maastrichtian deposits show Triceratops was especially abundant across inland and coastal floodplain sediments alongside Edmontosaurus annectens (Lyson & Longrich 2011). Bite marks on a Triceratops pelvis confirm trophic interaction with Tyrannosaurus rex (Erickson et al. 1996), without implying ceratopsian cranial armor single-handedly drove tyrannosaurid bite evolution.',
          es: 'Las síntesis de ocurrencia estratigráfica en depósitos del Maastrichtiense terminal muestran que Triceratops fue especialmente abundante en sedimentos de llanuras aluviales interiores y costeras junto a Edmontosaurus annectens (Lyson & Longrich 2011). Las marcas de mordedura en una pelvis de Triceratops confirman la interacción trófica con Tyrannosaurus rex (Erickson et al. 1996), sin implicar que la armadura craneal ceratopsiana impulsara por sí sola la evolución de la mordida tiranosáurida.',
        },
        linkedSpeciesSlugs: ['tyrannosaurus-rex', 'edmontosaurus-annectens'],
        claims: [
          {
            text: {
              en: 'Physical puncture traces on a Triceratops pelvis document Tyrannosaurus rex feeding on Triceratops.',
              es: 'Las huellas físicas de punción en una pelvis de Triceratops documentan que Tyrannosaurus rex se alimentaba de Triceratops.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Erickson, G. M., Van Kirk, S. D., Su, J., Levenston, M. E., Caler, W. E., & Carter, D. R. (1996). Bite-force estimation for Tyrannosaurus rex from tooth-marked bones. Nature, 382, 706–708.',
                url: 'https://doi.org/10.1038/382706a0',
                year: 1996,
              },
            ],
          },
          {
            text: {
              en: 'Spatial occurrence patterns across Maastrichtian formations support habitat coexistence and niche partitioning among Triceratops, Edmontosaurus, and Tyrannosaurus.',
              es: 'Los patrones de distribución espacial en formaciones del Maastrichtiense respaldan la coexistencia de hábitat y la partición de nichos entre Triceratops, Edmontosaurus y Tyrannosaurus.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Lyson, T. R., & Longrich, N. R. (2011). Spatial niche partitioning in dinosaurs from the latest Cretaceous (Maastrichtian) of North America. Proc. R. Soc. B, 278(1709), 1158–1164.',
                url: 'https://doi.org/10.1098/rspb.2010.1444',
                year: 2011,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'triceratops-skull-abundance-record',
        title: {
          en: 'Abundant Skulls vs. Scarcer Postcrania',
          es: 'Cráneos abundantes frente a esqueletos poscraneales más escasos',
        },
        summary: {
          en: 'The preservation bias toward dense Triceratops skulls yields rich cranial growth series alongside comparatively rarer articulated skeletons.',
          es: 'El sesgo de preservación hacia los cráneos densos de Triceratops produce ricas series de crecimiento craneal junto con esqueletos articulados comparativamente más raros.',
        },
        recoveredSummary: {
          en: 'Lower-to-middle Hell Creek, Lance, and Scollard formations preserve dozens of robust skulls, isolated brow horns, frill plates, and jaws, enabling detailed cranial ontogenetic and stratigraphic correlation.',
          es: 'Las formaciones Hell Creek inferior-media, Lance y Scollard conservan decenas de cráneos robustos, cuernos supraorbitales aislados, placas de gola y mandíbulas, lo que permite una detallada correlación ontogenética y estratigráfica craneal.',
        },
        reconstructedSummary: {
          en: 'Mounted skeletons often supplement missing vertebrae, ribs, or limb bones from multiple individuals; keratinous horn-sheath extensions beyond bony cores and skin patterning are reconstructed inferences.',
          es: 'Los esqueletos montados suelen completar vértebras, costillas o huesos de extremidades faltantes a partir de múltiples individuos; las extensiones queratinosas de las fundas de los cuernos más allá de los núcleos óseos y los patrones cutáneos son inferencias reconstruidas.',
        },
        specimenIds: ['usnm-2100'],
        claims: [
          {
            text: {
              en: 'Triceratops horridus is anchored by abundant cranial specimens (~67–66.5 Ma in the lower-to-middle Hell Creek Formation within the broader ~68–66 Ma Lancian window), whereas complete articulated postcranial skeletons are less common.',
              es: 'Triceratops horridus está sustentado por abundantes especímenes craneales (~67–66.5 Ma en la parte inferior a media de la Formación Hell Creek dentro de la ventana lanciense más amplia de ~68–66 Ma), mientras que los esqueletos poscraneales articulados completos son menos frecuentes.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Scannella, J. B., et al. (2014). Evolutionary trends in Triceratops from the Hell Creek Formation, Montana. PNAS, 111(28), 10245–10250.',
                url: 'https://doi.org/10.1073/pnas.1313334111',
                year: 2014,
              },
              {
                label:
                  'Horner, J. R., & Goodwin, M. B. (2006). Major cranial changes during Triceratops ontogeny. Proc. R. Soc. B, 273(1602), 2757–2761.',
                url: 'https://doi.org/10.1098/rspb.2006.3643',
                year: 2006,
              },
            ],
          },
        ],
      },
    ],
  },
  {
    speciesSlug: 'edmontosaurus-annectens',
    subtitle: {
      en: 'Six-Tissue Grinding Batteries, "Mummy" Skin Envelopes & Coastal Herds',
      es: 'Baterías trituradoras de seis tejidos, envolturas cutáneas «momia» y manadas costeras',
    },
    overview: {
      en: 'Edmontosaurus annectens combined one of the most intricate plant-grinding dental systems in vertebrate history with rare soft-tissue skin impressions that document how carcass scavenging shaped fossilization.',
      es: 'Edmontosaurus annectens combinó uno de los sistemas dentales de trituración vegetal más intrincados en la historia de los vertebrados con raras impresiones de piel de tejidos blandos que documentan cómo el carroñeo de cadáveres moldeó la fosilización.',
    },
    chapters: [
      {
        kind: 'biomechanics',
        id: 'six-tissue-grinding-mill',
        title: {
          en: 'Six-Tissue Grinding Dental Battery',
          es: 'Batería dental trituradora de seis tejidos',
        },
        summary: {
          en: 'Hundreds of tightly interlocked teeth composed of six dental tissues formed a self-maintaining grinding mill for coarse Cretaceous plants.',
          es: 'Cientos de dientes estrechamente entrelazados y compuestos por seis tejidos dentales formaban un molino triturador autorrenovado para plantas ásperas del Cretácico.',
        },
        measurements: [
          {
            label: { en: 'Dental Tissue Complexity', es: 'Complejidad de tejidos dentales' },
            value: { en: '6 distinct mineralized tissues', es: '6 tejidos mineralizados distintos' },
            method: {
              en: 'Microstructural histology and 3D tribological wear mapping across Edmontosaurus tooth batteries (Erickson et al. 2012)',
              es: 'Histología microestructural y mapeo tribológico de desgaste en 3D en baterías dentales de Edmontosaurus (Erickson et al. 2012)',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Occlusal Grinding Function', es: 'Función de trituración oclusal' },
            value: { en: 'Continuous complex wear basins', es: 'Cuencas de desgaste complejas continuas' },
            method: {
              en: 'Differential erosion modeling showing tissue hardness gradients prevented flat tooth blunting during chewing (Erickson et al. 2012)',
              es: 'Modelado de erosión diferencial que muestra cómo los gradientes de dureza tisular evitaban el embotamiento plano de los dientes al masticar (Erickson et al. 2012)',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Hadrosaurid dental batteries in Edmontosaurus incorporate six dental tissues whose differential wear continuously sculpted ridges and basins for grinding fibrous vegetation.',
              es: 'Las baterías dentales de hadrosáurido en Edmontosaurus incorporan seis tejidos dentales cuyo desgaste diferencial esculpía continuamente crestas y cuencas para triturar vegetación fibrosa.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Erickson, G. M., Krick, B. A., Hamilton, M., Bourne, G. R., Norell, M. A., Lilleodden, E., & Sawyer, W. G. (2012). Complex dental structure and wear biomechanics in hadrosaurid dinosaurs. Science, 338(6103), 98–101.',
                url: 'https://doi.org/10.1126/science.1224495',
                year: 2012,
              },
            ],
          },
        ],
      },
      {
        kind: 'narrative',
        id: 'mummies-and-scavenging-preservation',
        title: {
          en: 'How Scavenging Preserved "Mummy" Skin Envelopes',
          es: 'Cómo el carroñeo preservó las envolturas cutáneas «momia»',
        },
        summary: {
          en: 'Exceptional Edmontosaurus annectens specimens such as "Dakota" preserve vast sheets of scale impressions—not from instant oxygen-free burial, but because partial scavenging let the skin deflate and dry.',
          es: 'Especímenes excepcionales de Edmontosaurus annectens como «Dakota» conservan extensas láminas de impresiones de escamas, no por un enterramiento anóxico instantáneo, sino porque el carroñeo parcial permitió que la piel se desinflara y secara.',
        },
        body: {
          en: 'For decades, paleontologists assumed dinosaur skin-impression "mummies" required rapid, anoxic burial before scavengers could disturb the carcass. Biostratinomic study of the Hell Creek Edmontosaurus annectens specimen "Dakota" (NDGS 2000) revealed a different pathway: bite and tear marks across the forelimb and tail indicate carnivores scavenged internal soft tissues, puncturing the body cavity and allowing gases and fluids to escape. That partial scavenging deflated the skin envelope so it dried onto the skeleton and resisted decay long enough for river sediments to cast tuberculate scales, midline features, and keratinous ungual (hoof-like) sheaths on the limbs.',
          es: 'Durante décadas, los paleontólogos asumieron que las «momias» de dinosaurios con impresiones cutáneas requerían un enterramiento rápido y anóxico antes de que los carroñeros perturbaran el cadáver. El estudio bioestratinómico del espécimen de Edmontosaurus annectens «Dakota» (NDGS 2000) de Hell Creek reveló una vía distinta: las marcas de mordedura y desgarro en la extremidad anterior y la cola indican que los carnívoros carroñearon tejidos blandos internos, perforando la cavidad corporal y permitiendo escapar gases y fluidos. Ese carroñeo parcial desinfló la envoltura cutánea para que se secara sobre el esqueleto y resistiera la descomposición el tiempo suficiente para que sedimentos fluviales moldearan escamas tuberculadas, rasgos de la línea media y estuches ungueales queratinosos (similares a pezuñas) en las extremidades.',
        },
        claims: [
          {
            text: {
              en: 'Perimortem carnivore bite marks on the Edmontosaurus annectens "mummy" Dakota (NDGS 2000) demonstrate that partial scavenging vented decay gases and enabled skin deflation and desiccation prior to burial, preserving scale envelopes and keratinous ungual sheaths.',
              es: 'Las marcas perimortem de mordeduras de carnívoros en la «momia» de Edmontosaurus annectens Dakota (NDGS 2000) demuestran que el carroñeo parcial liberó los gases de descomposición y permitió el desinflado y desecación de la piel antes del enterramiento, preservando envolturas de escamas y estuches ungueales queratinosos.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Drumheller, S. K., Boyd, C. A., Barnes, B. M. S., & Householder, M. L. (2022). Biostratinomic alterations of an Edmontosaurus "mummy" reveal a pathway for soft tissue preservation without invoking "exceptional conditions". PLOS ONE, 17(10), e0275240.',
                url: 'https://doi.org/10.1371/journal.pone.0275240',
                year: 2022,
              },
            ],
          },
        ],
      },
      {
        kind: 'comparison',
        id: 'lancian-scale-and-growth-record',
        title: {
          en: 'Lancian Cranial Growth vs. Soft-Tissue Inferences',
          es: 'Crecimiento craneal lanciense frente a inferencias de tejidos blandos',
        },
        summary: {
          en: 'Morphometric revision consolidated disparate latest Maastrichtian skulls into one growth series while keeping soft-tissue interpretations bounded by preserved impressions.',
          es: 'La revisión morfométrica consolidó cráneos dispares del Maastrichtiense terminal en una única serie de crecimiento, manteniendo las interpretaciones de tejidos blandos acotadas a las impresiones preservadas.',
        },
        items: [
          {
            label: { en: 'Adult Cranial Variation ("Anatotitan copei")', es: 'Variación craneal adulta («Anatotitan copei»)' },
            metric: { en: 'Elongated, crestless flat snout', es: 'Hocico plano, alargado y sin cresta' },
            detail: {
              en: 'Morphometric analysis across Lancian specimens showed long-skulled individuals formerly named Anatotitan copei represent mature adult Edmontosaurus annectens (Campione & Evans 2011).',
              es: 'El análisis morfométrico entre especímenes lancienses mostró que los individuos de cráneo largo anteriormente denominados Anatotitan copei representan adultos maduros de Edmontosaurus annectens (Campione & Evans 2011).',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Integument & Behavioral Inferences', es: 'Inferencias tegumentarias y conductuales' },
            metric: { en: 'Scale envelopes vs. unpreserved traits', es: 'Envolturas de escamas frente a rasgos no preservados' },
            detail: {
              en: 'Skin impressions on NDGS 2000 ("Dakota") document regional scale patterns and keratinous ungual sheaths on the limbs (Drumheller et al. 2022), whereas skin color, internal organs, and group social structure remain inferred.',
              es: 'Las impresiones cutáneas en NDGS 2000 («Dakota») documentan patrones regionales de escamas y estuches ungueales queratinosos en las extremidades (Drumheller et al. 2022), mientras que el color de la piel, los órganos internos y la estructura social grupal siguen siendo inferidos.',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Morphometric growth analysis synonymized Anatotitan copei with mature Edmontosaurus annectens and restricted the species to latest Maastrichtian units.',
              es: 'El análisis morfométrico de crecimiento sinonimizó Anatotitan copei con Edmontosaurus annectens maduro y restringió la especie a unidades del Maastrichtiense terminal.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Campione, N. E., & Evans, D. C. (2011). Cranial growth and variation in edmontosaurs (Dinosauria: Hadrosauridae): implications for latest Cretaceous megaherbivore diversity in North America. PLOS ONE, 6(9), e25186.',
                url: 'https://doi.org/10.1371/journal.pone.0025186',
                year: 2011,
              },
            ],
          },
          {
            text: {
              en: 'Preserved skin-envelope impressions document regional tuberculate scales and limb ungual sheaths, while living coloration and social group structure remain inferred.',
              es: 'Las impresiones preservadas de envoltura cutánea documentan escamas tuberculadas regionales y estuches ungueales en las extremidades, mientras que la coloración en vida y la estructura social grupal siguen siendo inferidas.',
            },
            evidenceLevel: 'inferred',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Drumheller, S. K., Boyd, C. A., Barnes, B. M. S., & Householder, M. L. (2022). Biostratinomic alterations of an Edmontosaurus "mummy" reveal a pathway for soft tissue preservation without invoking "exceptional conditions". PLOS ONE, 17(10), e0275240.',
                url: 'https://doi.org/10.1371/journal.pone.0275240',
                year: 2022,
              },
            ],
          },
        ],
      },
      {
        kind: 'ecology',
        id: 'lowland-foragers-and-predation-traces',
        title: {
          en: 'Lowland Foragers & Predation Evidence',
          es: 'Forrajeadores de tierras bajas y evidencia de depredación',
        },
        summary: {
          en: 'Edmontosaurus annectens grazed coastal delta plains alongside Triceratops and survived documented encounters with tyrannosaurid predators.',
          es: 'Edmontosaurus annectens pastaba en las llanuras deltaicas costeras junto a Triceratops y sobrevivió a encuentros documentados con depredadores tiranosáuridos.',
        },
        coexistingTaxaNote: {
          en: 'Across the Hell Creek, Lance, Scollard, and Frenchman formations, Edmontosaurus annectens occupied lowland coastal floodplains alongside Triceratops horridus and Tyrannosaurus rex (Lyson & Longrich 2011). A hadrosaurid caudal vertebra preserving an embedded tyrannosaurid tooth crown sealed by healed bone remodeling (DePalma et al. 2013) records a non-fatal predatory bite in life.',
          es: 'En las formaciones Hell Creek, Lance, Scollard y Frenchman, Edmontosaurus annectens ocupó llanuras aluviales costeras bajas junto a Triceratops horridus y Tyrannosaurus rex (Lyson & Longrich 2011). Una vértebra caudal de hadrosáurido que conserva una corona dental de tiranosáurido incrustada y sellada por remodelación ósea cicatrizada (DePalma et al. 2013) registra una mordedura depredadora no mortal ocurrida en vida.',
        },
        linkedSpeciesSlugs: ['tyrannosaurus-rex', 'triceratops-horridus'],
        claims: [
          {
            text: {
              en: 'A healed tyrannosaurid tooth embedded in a hadrosaurid tail vertebra documents active predation on lowland hadrosaurids during the latest Maastrichtian.',
              es: 'Un diente de tiranosáurido cicatrizado e incrustado en una vértebra caudal de hadrosáurido documenta la depredación activa sobre hadrosáuridos de tierras bajas durante el Maastrichtiense terminal.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'DePalma, R. A., et al. (2013). Physical evidence of predatory behavior in Tyrannosaurus rex. PNAS, 110(31), 12560–12564.',
                url: 'https://doi.org/10.1073/pnas.1216534110',
                year: 2013,
              },
              {
                label:
                  'Lyson, T. R., & Longrich, N. R. (2011). Spatial niche partitioning in dinosaurs from the latest Cretaceous (Maastrichtian) of North America. Proc. R. Soc. B, 278(1709), 1158–1164.',
                url: 'https://doi.org/10.1098/rspb.2010.1444',
                year: 2011,
              },
            ],
          },
        ],
      },
      {
        kind: 'fossil_evidence',
        id: 'edmontosaurus-taphonomy-record',
        title: {
          en: 'Bonebeds, Skin Impressions & Preservation Limits',
          es: 'Lechos óseos, impresiones cutáneas y límites de preservación',
        },
        summary: {
          en: 'Extensive Lancian bonebeds and rare skin-envelope casts record anatomy and scale distribution while leaving color and viscera unpreserved.',
          es: 'Extensos lechos óseos lancienses y raros moldes de envoltura cutánea registran la anatomía y distribución de las escamas, dejando sin preservar el color y las vísceras.',
        },
        recoveredSummary: {
          en: 'Articulated skeletons, monodominant Lancian bonebeds, and exceptional skin-impression envelopes preserving tuberculate scales, midline features, and keratinous ungual (hoof-like) sheaths on the limbs.',
          es: 'Esqueletos articulados, lechos óseos monodominantes lancienses y excepcionales envolturas con impresiones cutáneas que preservan escamas tuberculadas, rasgos de la línea media y estuches ungueales queratinosos (similares a pezuñas) en las extremidades.',
        },
        reconstructedSummary: {
          en: 'Pigment chemistry, living skin coloration, internal organs, and unpreserved soft-tissue volume are absent from the fossil record and reconstructed via comparative inference.',
          es: 'La química de pigmentos, la coloración de la piel en vida, los órganos internos y el volumen de tejidos blandos no preservados están ausentes del registro fósil y se reconstruyen mediante inferencia comparada.',
        },
        specimenIds: ['ndgs-2000', 'amnh-5060'],
        claims: [
          {
            text: {
              en: 'Lancian bonebeds and skin-impression specimens document skeletal variation and scale patterns directly, while coloration and internal anatomy remain inferred.',
              es: 'Los lechos óseos lancienses y los especímenes con impresiones cutáneas documentan directamente la variación esquelética y los patrones de escamas, mientras que la coloración y la anatomía interna siguen siendo inferidas.',
            },
            evidenceLevel: 'observed',
            verificationState: 'verified',
            citations: [
              {
                label:
                  'Campione, N. E., & Evans, D. C. (2011). Cranial growth and variation in edmontosaurs (Dinosauria: Hadrosauridae): implications for latest Cretaceous megaherbivore diversity in North America. PLOS ONE, 6(9), e25186.',
                url: 'https://doi.org/10.1371/journal.pone.0025186',
                year: 2011,
              },
              {
                label:
                  'Drumheller, S. K., et al. (2022). Biostratinomic alterations of an Edmontosaurus "mummy" reveal a pathway for soft tissue preservation without invoking "exceptional conditions". PLOS ONE, 17(10), e0275240.',
                url: 'https://doi.org/10.1371/journal.pone.0275240',
                year: 2022,
              },
            ],
          },
        ],
      },
    ],
  },
];
