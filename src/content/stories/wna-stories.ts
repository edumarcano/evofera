import type { SpeciesStoryRecord } from '@/lib/schemas/science';

export const WNA_SPECIES_STORIES: SpeciesStoryRecord[] = [
  {
    speciesSlug: 'tyrannosaurus-rex',
    subtitle: {
      en: 'From Slender Juvenile Morphs to Bone-Crushing Apex Predator',
    },
    overview: {
      en: 'Across latest Maastrichtian floodplains of Laramidia (~68–66 Ma), Tyrannosaurus rex transitioned into an adult osteophagous predator with deeply fused skull bones and extreme bite mechanics—while the taxonomic identity of smaller coexisting tyrannosaurs remains an active scientific debate.',
    },
    chapters: [
      {
        kind: 'ontogeny',
        id: 'growth-and-nanotyrannus-debate',
        title: {
          en: 'Growth Series & the Nanotyrannus Debate',
        },
        summary: {
          en: 'Large Tyrannosaurus rex skeletons document pronounced skull deepening and mass gain into adulthood, whereas whether small slender Hell Creek individuals represent juvenile T. rex or a distinct coexisting taxon (Nanotyrannus) remains scientifically contested.',
        },
        stages: [
          {
            stageName: {
              en: 'Small Slender Hell Creek Morphs (e.g., BMRP 2002.4.1 "Jane" & "Dueling Dinosaurs")',
            },
            estimatedSize: {
              en: '~6.5 m body length; narrow snout, ziphodont teeth, relatively long forelimbs',
            },
            notes: {
              en: 'Carr (2020) and Woodward et al. (2020) interpreted BMRP 2002.4.1 and similar slender individuals as rapidly growing immature T. rex experiencing ontogenetic niche shifts. In contrast, Longrich & Saitta (2024) and Zanno & Napoli (2025) documented decelerating growth lines, distinct cranial/dental traits, and forelimb proportions in small-bodied Hell Creek specimens (including the "Dueling Dinosaurs" tyrannosaur), supporting Nanotyrannus as a separate coexisting taxon.',
            },
            evidenceLevel: 'uncertain',
          },
          {
            stageName: {
              en: 'Adolescent-to-Subadult Transition',
            },
            estimatedSize: {
              en: '~8–10 m body length; rapid bone remodeling and cranial broadening',
            },
            notes: {
              en: 'Histological growth series reconstruct an accelerated teenage growth phase during which skull depth, temporal musculature, and tooth robustness increased substantially toward adult osteophagous proportions.',
            },
            evidenceLevel: 'inferred',
          },
          {
            stageName: {
              en: 'Somatic Adult Tyrannosaurus rex',
            },
            estimatedSize: {
              en: '~12 m body length; deeply fused nasals and robust oval-sectioned teeth',
            },
            notes: {
              en: 'Mature Hell Creek and Lancian skeletons directly preserve heavy osteological fusion, wide postorbital skull expansion, and thick incrassate crowns capable of resisting high torsional loads.',
            },
            evidenceLevel: 'observed',
          },
        ],
        claims: [
          {
            text: {
              en: 'Mature Tyrannosaurus rex skeletons exhibit deeply fused nasals, broadened skulls, and thicker teeth than smaller tyrannosaurids, with rapid subadult growth reconstructed from bone histology.',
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
        },
        summary: {
          en: 'Fused cranial sutures, robust dentition, and physical tooth-indentation traces show Tyrannosaurus rex was specialized for osteophagy—biting through and fracturing dense bone during feeding.',
        },
        measurements: [
          {
            label: { en: 'Cranial & Dental Reinforcement' },
            value: { en: 'Fused nasals & incrassate teeth' },
            method: {
              en: 'Direct osteological observation of fused nasal arches and deeply rooted oval tooth crowns',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Multi-Body Posterior Bite Range' },
            value: { en: '~35–57 kN' },
            method: {
              en: '3D multi-body dynamic modeling across muscle-architecture sensitivity bounds (Bates & Falkingham 2012)',
            },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Osteophagy Bite & Tooth-Tip Stress' },
            value: { en: '~34.5 kN · up to ~2,974 MPa' },
            method: {
              en: 'Muscle-architecture reconstruction paired with tooth-pressure indentation scaling (Gignac & Erickson 2017)',
            },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Bone-Puncturing Feeding Traces' },
            value: { en: 'Deep cortical bone punctures' },
            method: {
              en: 'Measured tooth-marked Triceratops pelvis indentations compared against mechanical bone-fracture thresholds (Erickson et al. 1996)',
            },
            evidenceLevel: 'observed',
          },
        ],
        claims: [
          {
            text: {
              en: 'Deeply fused nasal bones, thick incrassate teeth, and puncture traces on Triceratops pelvic bone document osteophagous feeding capable of fracturing dense cortical bone.',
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
        },
        summary: {
          en: 'Physical bite traces across Lancian river basins demonstrate both active predation on living herbivores and osteophagous scavenging on carcasses.',
        },
        coexistingTaxaNote: {
          en: 'In Hell Creek and correlative Maastrichtian strata, Tyrannosaurus rex coexisted across coastal floodplains and inland river valleys with Triceratops and Edmontosaurus. Rather than relying on speculative arena duels, trophic links rest on direct physical traces: a tyrannosaurid tooth crown embedded and healed inside a hadrosaurid caudal vertebra (DePalma et al. 2013, demonstrating survival of an active attack) alongside bone-fracturing bite traces on a Triceratops pelvis (Erickson et al. 1996) and basin-scale habitat overlap (Lyson & Longrich 2011). Both active predation and scavenging contributed to its ecological role.',
        },
        linkedSpeciesSlugs: ['triceratops-horridus', 'edmontosaurus-annectens'],
        claims: [
          {
            text: {
              en: 'A tyrannosaurid tooth crown embedded and overgrown by healed bone in a hadrosaurid tail vertebra provides direct evidence of active predation survived by the prey.',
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
        },
        summary: {
          en: 'Even among the best-known theropods, individual skeletons are incomplete; museum mounts and life restorations combine recovered fossil bone with careful anatomical inference.',
        },
        recoveredSummary: {
          en: 'Major Lancian skeletons such as USNM 555000, FMNH PR 2081, and MOR 1125 preserve substantial cranial elements, vertebrae, ribs, pelvic girdles, and hindlimb bones, anchoring body proportions across latest Maastrichtian units (~68–66 Ma).',
        },
        reconstructedSummary: {
          en: 'Missing distal phalanges, tail tips, and unpreserved bilateral elements in museum mounts are cast from companion individuals; full soft-tissue muscle volume, lips or oral mucosa, skin coloration, and adult integument distribution remain reconstructed inferences.',
        },
        specimenIds: ['usnm-555000', 'fmnh-pr-2081', 'mor-1125'],
        claims: [
          {
            text: {
              en: 'Multiple articulated and associated Lancian skeletons establish adult T. rex skeletal proportions, whereas missing bones in individual specimens are supplemented via comparative casts and soft tissues are inferred.',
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
    },
    overview: {
      en: 'Triceratops horridus dominated lower-to-middle Hell Creek and Lance lowland communities using complex shearing tooth batteries and heavily remodeled skulls whose ontogenetic changes fuel ongoing ceratopsian research.',
    },
    chapters: [
      {
        kind: 'adaptive_trait',
        id: 'five-tissue-shearing-battery',
        title: {
          en: 'Five-Tissue Self-Sharpening Shearing Battery',
        },
        summary: {
          en: 'Unlike simple reptilian peg teeth, Triceratops horridus evolved tightly packed dental batteries built from five distinct dental tissues that wore unevenly to keep slicing edges sharp.',
        },
        traitName: {
          en: 'Five-tissue self-sharpening shearing dental battery',
        },
        evolutionaryContext: {
          en: 'Histological sectioning demonstrates five biomechanically distinct tissues—enamel, orthodentine, vasodentine, cementum, and a specialized mantle/hard dentine layer—arranged so softer tissues erode faster than harder faces. This differential wear maintained steep vertical shearing planes capable of slicing tough fibrous late Cretaceous vegetation.',
        },
        claims: [
          {
            text: {
              en: 'Triceratops dental batteries comprise five histologically distinct dental tissues with measurable hardness differences across worn tooth surfaces.',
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
        },
        summary: {
          en: 'More than fifty stratigraphically sampled Hell Creek skulls reveal radical horn reorientation and frill remodeling during growth—and raise an unresolved debate over whether Torosaurus represents extreme adult Triceratops.',
        },
        stages: [
          {
            stageName: {
              en: 'Juvenile Cranial Stage',
            },
            estimatedSize: {
              en: 'Skull < 0.8 m; backward-curving brow horns and triangular epoccipitals',
            },
            notes: {
              en: 'Young individuals preserved in Hell Creek strata exhibit short, backward-curved supraorbital horn cores and pointed marginal epoccipital ossifications along an unexpanded solid frill.',
            },
            evidenceLevel: 'observed',
          },
          {
            stageName: {
              en: 'Adult T. horridus & Stratigraphic Evolution',
            },
            estimatedSize: {
              en: 'Skull ~1.8–2.4 m; forward-sweeping brow horns and flattened epoccipitals',
            },
            notes: {
              en: 'Through maturation, brow horns reoriented forward while epoccipitals flattened and fused into the frill margin (Horner & Goodwin 2006). Stratigraphic sampling places T. horridus at ~67–66.5 Ma in the lower-to-middle Hell Creek Formation within the broader ~68–66 Ma Lancian window, transitioning upward into T. prorsus (Scannella et al. 2014).',
            },
            evidenceLevel: 'observed',
          },
          {
            stageName: {
              en: 'Extreme Mature Morph vs. Torosaurus Debate',
            },
            estimatedSize: {
              en: 'Expanded fenestrated frill (>2.5 m total skull length)',
            },
            notes: {
              en: 'Scannella & Horner (2010) proposed that extreme adult Triceratops remodeled and thinned their parietosquamosal frills into fenestrated "Torosaurus" skulls, whereas Longrich & Field (2012) documented mature histology and cranial distinctions supporting Torosaurus as a separate genus.',
            },
            evidenceLevel: 'uncertain',
          },
        ],
        claims: [
          {
            text: {
              en: 'Hell Creek growth series directly document brow-horn reorientation from backward-curved juveniles to forward-curved adults, epoccipital flattening, and stratigraphic transition from lower T. horridus to upper T. prorsus.',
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
        },
        summary: {
          en: 'Comparative pathology across horned dinosaurs separates measurable bone-lesion patterns from behavioral and soft-tissue inferences.',
        },
        preservedElements: {
          en: 'Triceratops skulls preserve a statistically elevated incidence of healed periosteal lesions on the squamosal margin of the frill compared with the short-browed Centrosaurus (Farke et al. 2009).',
        },
        inferredElements: {
          en: 'The anatomical placement and higher lesion rate in long-browed Triceratops support intraspecific horn-locking combat between conspecifics as a primary cause of frill trauma, rather than predator defense alone.',
        },
        uncertainQuestions: {
          en: 'Exact keratin sheath length over bony horn cores, vascular skin coloration across the frill, and seasonal frequency of sparring encounters remain unresolved.',
        },
        claims: [
          {
            text: {
              en: 'Triceratops squamosal bones display significantly higher periosteal lesion rates than Centrosaurus, supporting intraspecific horn-locking behavior while soft-tissue frill display remains uncertain.',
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
        },
        summary: {
          en: 'Triceratops horridus shared coastal river plains with Edmontosaurus annectens while facing Tyrannosaurus rex predation and scavenging.',
        },
        coexistingTaxaNote: {
          en: 'Stratigraphic occurrence syntheses across latest Maastrichtian deposits show Triceratops was especially abundant across inland and coastal floodplain sediments alongside Edmontosaurus annectens (Lyson & Longrich 2011). Bite marks on a Triceratops pelvis confirm trophic interaction with Tyrannosaurus rex (Erickson et al. 1996), without implying ceratopsian cranial armor single-handedly drove tyrannosaurid bite evolution.',
        },
        linkedSpeciesSlugs: ['tyrannosaurus-rex', 'edmontosaurus-annectens'],
        claims: [
          {
            text: {
              en: 'Physical puncture traces on a Triceratops pelvis document Tyrannosaurus rex feeding on Triceratops.',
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
        },
        summary: {
          en: 'The preservation bias toward dense Triceratops skulls yields rich cranial growth series alongside comparatively rarer articulated skeletons.',
        },
        recoveredSummary: {
          en: 'Lower-to-middle Hell Creek, Lance, and Scollard formations preserve dozens of robust skulls, isolated brow horns, frill plates, and jaws, enabling detailed cranial ontogenetic and stratigraphic correlation.',
        },
        reconstructedSummary: {
          en: 'Mounted skeletons often supplement missing vertebrae, ribs, or limb bones from multiple individuals; keratinous horn-sheath extensions beyond bony cores and skin patterning are reconstructed inferences.',
        },
        specimenIds: ['usnm-2100'],
        claims: [
          {
            text: {
              en: 'Triceratops horridus is anchored by abundant cranial specimens (~67–66.5 Ma in the lower-to-middle Hell Creek Formation within the broader ~68–66 Ma Lancian window), whereas complete articulated postcranial skeletons are less common.',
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
    },
    overview: {
      en: 'Edmontosaurus annectens combined one of the most intricate plant-grinding dental systems in vertebrate history with rare soft-tissue skin impressions that document how carcass scavenging shaped fossilization.',
    },
    chapters: [
      {
        kind: 'biomechanics',
        id: 'six-tissue-grinding-mill',
        title: {
          en: 'Six-Tissue Grinding Dental Battery',
        },
        summary: {
          en: 'Hundreds of tightly interlocked teeth composed of six dental tissues formed a self-maintaining grinding mill for coarse Cretaceous plants.',
        },
        measurements: [
          {
            label: { en: 'Dental Tissue Complexity' },
            value: { en: '6 distinct mineralized tissues' },
            method: {
              en: 'Microstructural histology and 3D tribological wear mapping across Edmontosaurus tooth batteries (Erickson et al. 2012)',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Occlusal Grinding Function' },
            value: { en: 'Continuous complex wear basins' },
            method: {
              en: 'Differential erosion modeling showing tissue hardness gradients prevented flat tooth blunting during chewing (Erickson et al. 2012)',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Hadrosaurid dental batteries in Edmontosaurus incorporate six dental tissues whose differential wear continuously sculpted ridges and basins for grinding fibrous vegetation.',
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
        },
        summary: {
          en: 'Exceptional Edmontosaurus annectens specimens such as "Dakota" preserve vast sheets of scale impressions—not from instant oxygen-free burial, but because partial scavenging let the skin deflate and dry.',
        },
        body: {
          en: 'For decades, paleontologists assumed dinosaur skin-impression "mummies" required rapid, anoxic burial before scavengers could disturb the carcass. Biostratinomic study of the Hell Creek Edmontosaurus annectens specimen "Dakota" (NDGS 2000) revealed a different pathway: bite and tear marks across the forelimb and tail indicate carnivores scavenged internal soft tissues, puncturing the body cavity and allowing gases and fluids to escape. That partial scavenging deflated the skin envelope so it dried onto the skeleton and resisted decay long enough for river sediments to cast tuberculate scales, midline features, and keratinous ungual (hoof-like) sheaths on the limbs.',
        },
        claims: [
          {
            text: {
              en: 'Perimortem carnivore bite marks on the Edmontosaurus annectens "mummy" Dakota (NDGS 2000) demonstrate that partial scavenging vented decay gases and enabled skin deflation and desiccation prior to burial, preserving scale envelopes and keratinous ungual sheaths.',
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
        },
        summary: {
          en: 'Morphometric revision consolidated disparate latest Maastrichtian skulls into one growth series while keeping soft-tissue interpretations bounded by preserved impressions.',
        },
        items: [
          {
            label: { en: 'Adult Cranial Variation ("Anatotitan copei")' },
            metric: { en: 'Elongated, crestless flat snout' },
            detail: {
              en: 'Morphometric analysis across Lancian specimens showed long-skulled individuals formerly named Anatotitan copei represent mature adult Edmontosaurus annectens (Campione & Evans 2011).',
            },
            evidenceLevel: 'observed',
          },
          {
            label: { en: 'Integument & Behavioral Inferences' },
            metric: { en: 'Scale envelopes vs. unpreserved traits' },
            detail: {
              en: 'Skin impressions on NDGS 2000 ("Dakota") document regional scale patterns and keratinous ungual sheaths on the limbs (Drumheller et al. 2022), whereas skin color, internal organs, and group social structure remain inferred.',
            },
            evidenceLevel: 'inferred',
          },
        ],
        claims: [
          {
            text: {
              en: 'Morphometric growth analysis synonymized Anatotitan copei with mature Edmontosaurus annectens and restricted the species to latest Maastrichtian units.',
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
        },
        summary: {
          en: 'Edmontosaurus annectens grazed coastal delta plains alongside Triceratops and survived documented encounters with tyrannosaurid predators.',
        },
        coexistingTaxaNote: {
          en: 'Across the Hell Creek, Lance, Scollard, and Frenchman formations, Edmontosaurus annectens occupied lowland coastal floodplains alongside Triceratops horridus and Tyrannosaurus rex (Lyson & Longrich 2011). A hadrosaurid caudal vertebra preserving an embedded tyrannosaurid tooth crown sealed by healed bone remodeling (DePalma et al. 2013) records a non-fatal predatory bite in life.',
        },
        linkedSpeciesSlugs: ['tyrannosaurus-rex', 'triceratops-horridus'],
        claims: [
          {
            text: {
              en: 'A healed tyrannosaurid tooth embedded in a hadrosaurid tail vertebra documents active predation on lowland hadrosaurids during the latest Maastrichtian.',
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
        },
        summary: {
          en: 'Extensive Lancian bonebeds and rare skin-envelope casts record anatomy and scale distribution while leaving color and viscera unpreserved.',
        },
        recoveredSummary: {
          en: 'Articulated skeletons, monodominant Lancian bonebeds, and exceptional skin-impression envelopes preserving tuberculate scales, midline features, and keratinous ungual (hoof-like) sheaths on the limbs.',
        },
        reconstructedSummary: {
          en: 'Pigment chemistry, living skin coloration, internal organs, and unpreserved soft-tissue volume are absent from the fossil record and reconstructed via comparative inference.',
        },
        specimenIds: ['ndgs-2000', 'amnh-5060'],
        claims: [
          {
            text: {
              en: 'Lancian bonebeds and skin-impression specimens document skeletal variation and scale patterns directly, while coloration and internal anatomy remain inferred.',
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
