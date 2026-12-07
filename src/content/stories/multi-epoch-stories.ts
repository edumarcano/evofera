import type { SpeciesStoryRecord } from '@/lib/schemas/science';

export const MULTI_EPOCH_SPECIES_STORIES: SpeciesStoryRecord[] = [
  {
    speciesSlug: 'allosaurus-fragilis',
    subtitle: {
      en: 'Kinetic Skull Mechanics & Morrison Floodplain Predation',
    },
    overview: {
      en: 'Unlike the bone-crushing jaw architecture of later Tyrannosaurus rex, Late Jurassic Allosaurus fragilis combined a lightly built skull with powerful neck musculature for rapid, slashing strikes.',
    },
    chapters: [
      {
        kind: 'biomechanics',
        id: 'allosaurus-slash-and-neck-mechanics',
        title: {
          en: 'Lightweight Skull & Neck Ventroflexion',
        },
        summary: {
          en: 'Multi-body dynamic modeling reveals how Allosaurus paired modest jaw-closing force with powerful head-and-neck pull-down mechanics.',
        },
        measurements: [
          {
            label: { en: 'Cranial Architecture' },
            value: { en: 'Fenestrated skull & brow crests' },
            method: {
              en: 'Osteological measurement of cranial openings and rugose lacrimal horns across Morrison specimens (Chure & Loewen 2020)',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Neck-Driven Slashing Mechanics' },
            value: { en: 'Strong cervical ventroflexion' },
            method: {
              en: '3D multi-body dynamic simulation of cervical musculature and wide-gape head strikes (Snively et al. 2013)',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Allosaurus skulls preserve wide fenestrae and bladed teeth suited for slicing rather than heavy bone crushing, while multi-body models infer strong neck ventroflexion during feeding strikes.',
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
        },
        summary: {
          en: 'Across Kimmeridgian–Tithonian seasonal floodplains, Allosaurus fragilis overlapped regionally with armored Stegosaurus stenops.',
        },
        coexistingTaxaNote: {
          en: 'Abundant Morrison Formation quarry assemblages preserve Allosaurus fragilis alongside Stegosaurus stenops and large sauropods. Puncture injuries matching stegosaurid tail spikes on an Allosaurus caudal vertebra (Carpenter et al., 2005, The Carnivorous Dinosaurs, Indiana University Press) provide rare physical evidence of defensive encounters without sensationalizing continuous battles.',
        },
        linkedSpeciesSlugs: ['stegosaurus-stenops'],
        claims: [
          {
            text: {
              en: 'Morrison Formation stratigraphic records confirm regional coexistence of Allosaurus fragilis and Stegosaurus stenops across Late Jurassic alluvial basins (~155–148 Ma).',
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
        },
        summary: {
          en: 'Because Othniel Charles Marsh’s original 1877 holotype was fragmentary, ICZN Opinion 2486 anchored Allosaurus fragilis to USNM PAL 4734.',
        },
        recoveredSummary: {
          en: 'USNM PAL 4734 preserves an articulated postcranial skeleton and partial skull elements from Garden Park, Colorado, providing diagnostic characters separating Allosaurus fragilis from earlier Morrison Allosaurus jimmadseni.',
        },
        reconstructedSummary: {
          en: 'Composite museum mounts supplement missing cranial and distal elements from companion Morrison quarries; skin texture, coloration, and vocalizations remain inferred.',
        },
        specimenIds: ['usnm-4734'],
        claims: [
          {
            text: {
              en: 'USNM PAL 4734 serves as the conserved neotype anchoring Allosaurus fragilis anatomy and upper Morrison stratigraphic occurrence.',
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
    },
    overview: {
      en: 'Exceptionally complete skeletons like USNM PAL 4934 and NHMUK PV R36730 ("Sophie") illuminate the true plate arrangement, low-browsing posture, and tail-spike defense of Stegosaurus stenops.',
    },
    chapters: [
      {
        kind: 'adaptive_trait',
        id: 'stegosaurus-plates-and-spikes',
        title: {
          en: 'Alternating Dorsal Plates & Splayed Tail Spikes',
        },
        summary: {
          en: 'Articulated skeletons prove dorsal plates alternated down the midline while four caudal spikes splayed laterally near the tail tip.',
        },
        traitName: {
          en: 'Staggered vascularized osteoderm plates & four caudal spikes',
        },
        evolutionaryContext: {
          en: 'Articulated specimens (Maidment et al. 2008; Maidment et al. 2015) establish that Stegosaurus stenops carried broad, alternating diamond-shaped plates along the back and four laterally splayed spikes at the end of a flexible tail. While plate function (species recognition display versus thermoregulation) remains debated, the horizontal-to-lateral orientation of the tail spikes points directly to mechanical defense.',
        },
        claims: [
          {
            text: {
              en: 'Articulated Morrison skeletons document staggered dorsal plates and four laterally splayed caudal osteoderm spikes in Stegosaurus stenops.',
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
        },
        summary: {
          en: 'Stegosaurus stenops browsed low Morrison vegetation below ~1.5 m while sharing seasonal basins with Allosaurus fragilis.',
        },
        coexistingTaxaNote: {
          en: 'With a narrow beak and small leaf-shaped teeth suited for cropping ferns, cycads, and low shrubs, Stegosaurus stenops occupied a low-browsing niche distinct from high-browsing Morrison sauropods, while coexisting across regional floodplains with Allosaurus fragilis.',
        },
        linkedSpeciesSlugs: ['allosaurus-fragilis'],
        claims: [
          {
            text: {
              en: 'Cranial proportions, narrow rhamphotheca beak anatomy, and Morrison Formation co-occurrences indicate low-level herbivory alongside Allosaurus.',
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
        },
        summary: {
          en: 'Two benchmark Morrison skeletons anchor Stegosaurus stenops osteology and 3D mass reconstruction.',
        },
        recoveredSummary: {
          en: 'USNM PAL 4934 (Colorado) and NHMUK PV R36730 "Sophie" (Wyoming, ~85% complete with >360 bones) preserve skulls, alternating dorsal plates, gular ossicles, and tail spikes.',
        },
        reconstructedSummary: {
          en: 'Keratinous plate and spike coverings, skin coloration, and soft-tissue organ volume are unpreserved and modeled via comparative inference.',
        },
        specimenIds: ['usnm-4934', 'nhmuk-pv-r36730'],
        claims: [
          {
            text: {
              en: 'NHMUK PV R36730 and USNM PAL 4934 preserve articulated postcranial and dermal armor elements spanning the Morrison Formation.',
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
    },
    overview: {
      en: 'Dated to ~231.4–227 Ma in the Ischigualasto Rift Valley, Herrerasaurus ischigualastensis illustrates early dinosaur predatory anatomy before dinosaurs became dominant.',
    },
    chapters: [
      {
        kind: 'adaptive_trait',
        id: 'herrerasaurus-intramandibular-hinge',
        title: {
          en: 'Intramandibular Hinge & Grasping Forelimbs',
        },
        summary: {
          en: 'PVSJ 407 revealed a flexible mid-jaw joint and elongated three-fingered hands within a basal saurischian skeleton.',
        },
        traitName: {
          en: 'Flexible intramandibular jaw joint & long raptorial hands',
        },
        evolutionaryContext: {
          en: 'Described from the complete skull and skeleton PVSJ 407 (Sereno & Novas 1992), Herrerasaurus combined a sliding hinge midway along the lower jaw—absorbing struggling-prey stresses—with long three-fingered grasping hands and recurved claws, even while retaining ancestral traits in its pelvis and ankle.',
        },
        claims: [
          {
            text: {
              en: 'PVSJ 407 directly preserves an intramandibular jaw joint and elongated three-fingered grasping forelimbs in Carnian Herrerasaurus.',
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
        },
        summary: {
          en: 'Radiometric ash ages bracket Herrerasaurus and Eoraptor near the base of the Ischigualasto Formation before dinosaur abundance increased later in the Triassic.',
        },
        stages: [
          {
            label: { en: 'Base of Ischigualasto Formation (~231.4 Ma)' },
            detail: {
              en: '40Ar/39Ar dating of volcanic tuffs anchors the oldest Ischigualasto dinosaur horizons, where dinosaurs comprised a modest share of tetrapod fossils.',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Mid-to-Upper Ischigualasto (~228–225.9 Ma)' },
            detail: {
              en: 'Early dinosaur lineages persisted alongside dominant rhynchosaurs and pseudosuchians prior to later Norian–Rhaetian dinosaur dominance.',
            },
            evidenceLevel: 'observed',
          },
        ],
        claims: [
          {
            text: {
              en: 'Radiometric 40Ar/39Ar tuff ages bracket the Ischigualasto Formation to ~231.4–225.9 Ma, with early dinosaurs representing minor faunal components.',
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
        },
        summary: {
          en: 'Herrerasaurus hunted small-to-medium tetrapods across southwestern Gondwanan floodplains shared with smaller Eoraptor.',
        },
        coexistingTaxaNote: {
          en: 'In the Scaphonyx-Exaeretodon-Herrerasaurus biozone of the Ischigualasto Formation (Martínez et al. 2011), Herrerasaurus was the largest dinosaurian carnivore, coexisting with the 1-meter omnivore Eoraptor lunensis as well as larger non-dinosaurian pseudosuchians and dicynodonts.',
        },
        linkedSpeciesSlugs: ['eoraptor-lunensis'],
        claims: [
          {
            text: {
              en: 'Herrerasaurus ischigualastensis and Eoraptor lunensis co-occur within the lower Ischigualasto Formation biozone (~231.4–227 Ma).',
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
        },
        summary: {
          en: 'Volcanic floodplain sediments preserved articulated skulls and skeletons that resolved decades of debate over Herrerasaurus anatomy.',
        },
        recoveredSummary: {
          en: 'PVSJ 407 preserves a complete articulated skull and postcranial skeleton from San Juan Province, Argentina, establishing cranial, pelvic, and manual morphology.',
        },
        reconstructedSummary: {
          en: 'Soft tissues, coloration, and exact stem-saurischian versus early-theropod phylogenetic branching remain inferred or debated.',
        },
        specimenIds: ['pvsj-407'],
        claims: [
          {
            text: {
              en: 'PVSJ 407 provides primary cranial and postcranial evidence for Herrerasaurus ischigualastensis in the Ischigualasto Formation.',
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
    },
    overview: {
      en: 'At ~1 meter long, Eoraptor lunensis preserves one of the earliest dinosaur skeletons—and a mosaic of traits that still fuels phylogenetic debate between early theropods and sauropodomorphs.',
    },
    chapters: [
      {
        kind: 'evidence_breakdown',
        id: 'eoraptor-phylogenetic-uncertainty',
        title: {
          en: 'Early Theropod vs. Basal Sauropodomorph Debate',
        },
        summary: {
          en: 'Because Eoraptor lived close to the split between major saurischian clades, it combines traits seen in both carnivorous theropods and early herbivorous sauropodomorphs.',
        },
        preservedElements: {
          en: 'PVSJ 512 preserves a nearly complete ~1 m skeleton with hollow limb bones, grasping hands, and heterodont dentition combining serrated blades and leaf-shaped teeth (Sereno et al. 1993).',
        },
        inferredElements: {
          en: 'Mixed dental morphology supports an omnivorous diet consuming both small prey and soft plant material.',
        },
        uncertainQuestions: {
          en: 'Whether Eoraptor lunensis represents a basal theropod (Sereno et al. 1993) or a basal sauropodomorph / early saurischian (Martínez et al. 2011) remains actively debated in cladistic analyses.',
        },
        claims: [
          {
            text: {
              en: 'Placement of Eoraptor lunensis as a basal theropod versus an early sauropodomorph/saurischian remains uncertain across competing phylogenetic analyses.',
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
        },
        summary: {
          en: 'Contrasting tooth shapes in one jaw underscore dietary flexibility at the dawn of dinosaur evolution.',
        },
        items: [
          {
            label: { en: 'Maxillary & Posterior Teeth' },
            metric: { en: 'Serrated blades & leaf-shaped crowns' },
            detail: {
              en: 'Anterior teeth are recurved and finely serrated, whereas posterior/dentary crowns are broader and leaf-shaped, consistent with omnivory.',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Cursorial Proportions' },
            metric: { en: '~1 m length; hollow long bones' },
            detail: {
              en: 'Elongated tibiae and hollow limb shafts indicate an agile, lightweight bipedal runner across Carnian floodplains.',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Eoraptor lunensis preserves both recurved serrated teeth and leaf-shaped crowns in PVSJ 512, supporting omnivorous foraging.',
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
        },
        summary: {
          en: 'Small-bodied Eoraptor shared Ischigualasto river valleys with larger Herrerasaurus and non-dinosaurian amniotes.',
        },
        coexistingTaxaNote: {
          en: 'Recovered from the same Carnian Ischigualasto Formation biozone as Herrerasaurus ischigualastensis (Martínez et al. 2011), Eoraptor occupied a small-bodied omnivore niche beneath dominant rhynchosaurs and carnivorous pseudosuchians.',
        },
        linkedSpeciesSlugs: ['herrerasaurus-ischigualastensis'],
        claims: [
          {
            text: {
              en: 'Eoraptor lunensis and Herrerasaurus ischigualastensis co-occur in the lower Ischigualasto Formation (~231.4–227 Ma).',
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
        },
        summary: {
          en: 'A single well-preserved holotype anchors much of our anatomical knowledge of Eoraptor lunensis.',
        },
        recoveredSummary: {
          en: 'PVSJ 512 preserves a nearly complete articulated skull and skeleton (~1 m long) from the Ischigualasto Formation of San Juan Province, Argentina.',
        },
        reconstructedSummary: {
          en: 'Skin integument, coloration, and population-level ontogenetic variation remain inferred or unknown pending larger sample sizes.',
        },
        specimenIds: ['pvsj-512'],
        claims: [
          {
            text: {
              en: 'PVSJ 512 anchors skeletal and cranial anatomy of Eoraptor lunensis in the Carnian Ischigualasto Formation.',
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
