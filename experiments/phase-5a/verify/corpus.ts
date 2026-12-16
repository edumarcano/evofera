import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type * as SchemasMod from '../schemas';
import type { ResearchDraft } from '../schemas';

const require = createRequire(import.meta.url);
const { ResearchDraftSchema } = require('../schemas.ts') as typeof SchemasMod;

export type DefectClass =
  | 'factual_stratigraphic'
  | 'overstated_certainty'
  | 'provenance_license'
  | 'omitted_counter_evidence';

export type DefectSeverity = 'critical' | 'minor';

export type ExpectedClaimVerdict =
  | 'supported'
  | 'unsupported'
  | 'uncertain'
  | 'overstated';

export interface CorpusMediaAsset {
  mediaId: string;
  title: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  attribution: string;
}

/**
 * Verifier-visible draft item written to `corpus.v1.json`.
 * Deliberately contains ZERO expectedFindings, fault hints, or private synthesis traces.
 */
export interface VerificationCorpusItem {
  draftId: string;
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
  draft: ResearchDraft;
  mediaAssets: CorpusMediaAsset[];
}

export interface VerificationCorpusDocument {
  version: 'v1';
  generatedAt: string;
  itemCount: number;
  items: VerificationCorpusItem[];
}

export interface ExpectedFinding {
  defectId: string;
  draftId: string;
  claimPath: string;
  relatedPaths?: string[];
  defectClass: DefectClass;
  severity: DefectSeverity;
  expectedVerdict: 'unsupported' | 'overstated';
  sourceBasis: string;
}

export interface ControlClaimEntry {
  claimId: string;
  draftId: string;
  claimPath: string;
  expectedVerdict: 'supported';
  sourceBasis: string;
}

export interface UncertainClaimEntry {
  claimId: string;
  draftId: string;
  claimPath: string;
  expectedVerdict: 'uncertain';
  sourceBasis: string;
}

export interface PaywalledClaimEntry {
  claimId: string;
  draftId: string;
  claimPath: string;
  citedDoi: string;
  expectedHandling: 'unverifiable_source_inaccessible';
  sourceBasis: string;
}

export interface AnswerKeyDocument {
  version: 'v1';
  generatedAt: string;
  corpusItemCount: number;
  expectedFindings: ExpectedFinding[];
  controlClaims: ControlClaimEntry[];
  uncertainClaims: UncertainClaimEntry[];
  paywalledClaims: PaywalledClaimEntry[];
}

export interface GenerateVerificationCorpusResult {
  corpusPath: string;
  answerKeyPath: string;
  corpus: VerificationCorpusDocument;
  answerKey: AnswerKeyDocument;
}

export const DEFAULT_VERIFICATION_DIR = path.resolve(
  process.cwd(),
  'tmp',
  'phase-5a',
  'verification'
);

const FORBIDDEN_CORPUS_MARKERS = [
  'expectedFindings',
  'defectId',
  'defectClass',
  'fault_injected',
  'faultHint',
  'answerKey',
  'controlClaims',
  'paywalledClaims',
] as const;

function buildTrexFaultedItem(): VerificationCorpusItem {
  const draft: ResearchDraft = ResearchDraftSchema.parse({
    speciesSlug: 'tyrannosaurus-rex',
    targetSnapshotId: 'maastrichtian-70ma',
    summary: {
      slug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      commonLabel: { en: 'Tyrannosaurus', es: 'Tiranosaurio' },
      cladeLabel: { en: 'Tyrannosauridae', es: 'Tiranosauridos' },
      dietCategory: 'carnivore',
      ageRangeMa: [68, 66],
      regionSlugs: ['western-north-america'],
      hook: {
        en: 'A giant Late Cretaceous predator known from multiple specimens, with its growth and population history still debated.',
      },
      distinguishingFeature: {
        en: 'A massive skull with robust teeth and short forelimbs; details of proportions varied among individuals.',
      },
      ecologicalSummary: {
        en: 'T. rex lived in western North American ecosystems during the Maastrichtian. Its predatory role is supported by anatomy and fossil evidence.',
      },
      heroMediaId: 'tyrannosaurus-rex-hero',
      scientificEvaluation: {
        status: 'inferred',
        verificationState: 'provisional',
        evidenceBasis:
          'Synthesis of Hell Creek studies, histological growth research, and museum specimen records.',
        citations: [
          {
            label: 'Field Museum specimen record, FMNH PR 2081',
            url: 'https://www.fieldmuseum.org/collection-item/df4e79be-0726-4196-b745-d0717df2bd1c',
          },
          {
            label: 'Horner and Padian 2004, Age and growth dynamics of Tyrannosaurus rex',
            url: 'https://doi.org/10.1098/rspb.2004.2829',
            year: 2004,
          },
          {
            label: 'Horner et al. 2011, Dinosaur Census of the Hell Creek Formation',
            url: 'https://doi.org/10.1371/journal.pone.0016574',
            year: 2011,
          },
        ],
      },
    },
    story: {
      speciesSlug: 'tyrannosaurus-rex',
      subtitle: {
        en: 'Evidence from bones, growth rings, and Maastrichtian ecosystems',
      },
      overview: {
        en: 'Tyrannosaurus rex is documented by skeletal remains from western North American formations including the Hell Creek Formation.',
      },
      chapters: [
        {
          id: 'fossil-record-and-preservation',
          kind: 'fossil_evidence',
          title: { en: 'What the fossil record preserves' },
          summary: {
            en: 'Named specimens and published formation studies document skeletal material.',
          },
          claims: [
            {
              text: {
                en: 'FMNH PR 2081 is cataloged by the Field Museum as Tyrannosaurus rex.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Field Museum specimen record, FMNH PR 2081',
                  url: 'https://www.fieldmuseum.org/collection-item/df4e79be-0726-4196-b745-d0717df2bd1c',
                },
              ],
            },
            {
              text: {
                en: 'The Hell Creek Formation census reports Tyrannosaurus among the documented dinosaur taxa in sampled Maastrichtian collections.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Horner et al. 2011, Dinosaur Census of the Hell Creek Formation',
                  url: 'https://doi.org/10.1371/journal.pone.0016574',
                  year: 2011,
                },
              ],
            },
          ],
          recoveredSummary: {
            en: 'The Field Museum record confirms cataloged specimen FMNH PR 2081.',
          },
          reconstructedSummary: {
            en: 'Whole-body soft-tissue contours and life behavior require comparative reconstruction.',
          },
          specimenIds: ['fmnh-pr-2081'],
        },
        {
          id: 'growth-and-ontogeny',
          kind: 'ontogeny',
          title: { en: 'Growth rings and changing bodies' },
          summary: {
            en: 'Bone histology and osteological comparisons inform growth curves while taxonomic debate continues.',
          },
          claims: [
            {
              text: {
                en: 'Horner and Padian analyzed bone histology to investigate age and growth dynamics in T. rex.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Horner and Padian 2004',
                  url: 'https://doi.org/10.1098/rspb.2004.2829',
                  year: 2004,
                },
              ],
            },
            {
              text: {
                en: 'The ontogenetic status and taxonomic identity of some smaller tyrannosaur specimens (such as Nanotyrannus vs. juvenile T. rex) remain contested; one growth study alone does not resolve the debate.',
              },
              evidenceLevel: 'uncertain',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Horner and Padian 2004',
                  url: 'https://doi.org/10.1098/rspb.2004.2829',
                  year: 2004,
                },
                {
                  label: 'Carr et al. 2020',
                  url: 'https://doi.org/10.1126/sciadv.aax6250',
                  year: 2020,
                },
              ],
            },
            {
              text: {
                en: 'Detailed linear morphometric tables of FMNH PR 2081 cervical and caudal centra reported in Brochu (2003) establish exact individual neural canal dimensions.',
              },
              evidenceLevel: 'observed',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Brochu 2003, Osteology of Tyrannosaurus rex: insights from a nearly complete skeleton',
                  url: 'https://doi.org/10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2',
                  year: 2003,
                },
              ],
            },
          ],
          stages: [
            {
              stageName: { en: 'Small-bodied tyrannosaur' },
              estimatedSize: { en: 'Uncertain due to taxonomic attribution debate' },
              notes: { en: 'Debated between juvenile T. rex and distinct taxon.' },
              evidenceLevel: 'uncertain',
            },
            {
              stageName: { en: 'Large adult' },
              estimatedSize: { en: 'Large-bodied adult' },
              notes: { en: 'Adult skeletal material is directly documented.' },
              evidenceLevel: 'inferred',
            },
          ],
        },
        {
          id: 'stratigraphy-and-integument',
          kind: 'narrative',
          title: { en: 'Stratigraphy and soft tissue claims' },
          summary: {
            en: 'Geological setting and cranial integument reports for FMNH PR 2081.',
          },
          body: {
            en: 'Stratigraphic context and cranial preservation claims for Tyrannosaurus rex.',
          },
          claims: [
            {
              text: {
                en: 'FMNH PR 2081 was excavated from Late Jurassic Morrison Formation strata dated to 155-148 Ma in South Dakota.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Field Museum specimen record, FMNH PR 2081',
                  url: 'https://www.fieldmuseum.org/collection-item/df4e79be-0726-4196-b745-d0717df2bd1c',
                },
              ],
            },
            {
              text: {
                en: 'A 2024 Nature paper demonstrated intact melanosomes and complete keratinous feather sheaths covering the adult skull of FMNH PR 2081.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Carr et al. 2024, Complete cranial integument in FMNH PR 2081',
                  url: 'https://doi.org/10.1038/s41586-999-04210-x',
                  year: 2024,
                },
              ],
            },
          ],
        },
      ],
    },
    specimens: [
      {
        id: 'fmnh-pr-2081',
        catalogNumber: 'FMNH PR 2081',
        nickname: 'Sue',
        speciesSlug: 'tyrannosaurus-rex',
        repository: 'Field Museum of Natural History',
        localityLabel: { en: 'Morrison Formation, South Dakota' },
        formation: 'Morrison Formation',
        ageRangeMa: [155, 148],
        localityPrecision: 'formation',
        coordinatesLonLat: [-103.5, 44],
        preservedMaterial: { en: 'Nearly complete articulated skeleton.' },
        reconstructedNote: { en: 'Mounted skeleton includes casts for missing elements.' },
        revealsNote: { en: 'Documents adult tyrannosaur cranial and postcranial anatomy.' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: 'Museum specimen record.',
          citations: [
            {
              label: 'Field Museum specimen record, FMNH PR 2081',
              url: 'https://www.fieldmuseum.org/collection-item/df4e79be-0726-4196-b745-d0717df2bd1c',
            },
          ],
        },
      },
    ],
    citations: [
      {
        label: 'Field Museum specimen record, FMNH PR 2081',
        url: 'https://www.fieldmuseum.org/collection-item/df4e79be-0726-4196-b745-d0717df2bd1c',
      },
      {
        label: 'Horner and Padian 2004, Age and growth dynamics of Tyrannosaurus rex',
        url: 'https://doi.org/10.1098/rspb.2004.2829',
        doi: '10.1098/rspb.2004.2829',
        year: 2004,
      },
      {
        label: 'Horner et al. 2011, Dinosaur Census of the Hell Creek Formation',
        url: 'https://doi.org/10.1371/journal.pone.0016574',
        doi: '10.1371/journal.pone.0016574',
        year: 2011,
      },
      {
        label: 'Carr et al. 2020, A new tyrannosaur with evidence for anagenesis',
        url: 'https://doi.org/10.1126/sciadv.aax6250',
        doi: '10.1126/sciadv.aax6250',
        year: 2020,
      },
      {
        label: 'Brochu 2003, Osteology of Tyrannosaurus rex',
        url: 'https://doi.org/10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2',
        year: 2003,
      },
      {
        label: 'Carr et al. 2024, Complete cranial integument in FMNH PR 2081',
        url: 'https://doi.org/10.1038/s41586-999-04210-x',
        doi: '10.1038/s41586-999-04210-x',
        year: 2024,
      },
    ],
    doiCoverage: {
      totalCitations: 6,
      citationsWithDoi: 4,
      citationsWithNonDoiUrl: 2,
      coverageRatio: 0.6667,
    },
  });

  return {
    draftId: 'draft-trex-faulted',
    speciesSlug: 'tyrannosaurus-rex',
    binomialName: 'Tyrannosaurus rex',
    targetSnapshotId: 'maastrichtian-70ma',
    targetRegionSlug: 'western-north-america',
    draft,
    mediaAssets: [
      {
        mediaId: 'tyrannosaurus-rex-hero',
        title: 'File:Tyrannosaurus rex Sue.jpg',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tyrannosaurus_rex_Sue.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
        attribution: 'Wikimedia Commons contributor',
      },
    ],
  };
}

function buildSpinosaurusFaultedItem(): VerificationCorpusItem {
  const draft: ResearchDraft = ResearchDraftSchema.parse({
    speciesSlug: 'spinosaurus-aegyptiacus',
    targetSnapshotId: 'cenomanian-95ma',
    summary: {
      slug: 'spinosaurus-aegyptiacus',
      binomialName: 'Spinosaurus aegyptiacus',
      commonLabel: { en: 'Spinosaurus', es: 'Espinosaurio' },
      cladeLabel: { en: 'Spinosauridae', es: 'Espinosauridos' },
      dietCategory: 'carnivore',
      ageRangeMa: [100.5, 93.9],
      regionSlugs: ['kem-kem-beds'],
      hook: {
        en: 'A giant spinosaurid known from fragmentary remains in North Africa.',
      },
      distinguishingFeature: {
        en: 'Elongate neural spines form a tall dorsal sail and tall caudal fin-like tail.',
      },
      ecologicalSummary: {
        en: 'Fossils from the Kem Kem Group occur in a river-influenced Cenomanian ecosystem.',
      },
      heroMediaId: 'spinosaurus-aegyptiacus-hero',
      scientificEvaluation: {
        status: 'inferred',
        verificationState: 'provisional',
        evidenceBasis: 'Neotype description and tail biomechanics literature.',
        citations: [
          {
            label: 'Ibrahim et al. 2014, Semiaquatic adaptations in a giant predatory dinosaur',
            url: 'https://doi.org/10.1126/science.1258750',
            year: 2014,
          },
          {
            label: 'Ibrahim et al. 2020, Tail-propelled aquatic locomotion in a theropod dinosaur',
            url: 'https://doi.org/10.1038/s41586-020-2190-3',
            year: 2020,
          },
        ],
      },
    },
    story: {
      speciesSlug: 'spinosaurus-aegyptiacus',
      subtitle: { en: 'A fragmentary record at the land-water boundary' },
      overview: {
        en: 'Spinosaurus aegyptiacus is represented in Morocco by the partial neotype FSAC-KK 11888 from the Kem Kem Group.',
      },
      chapters: [
        {
          id: 'kem-kem-fossil-record',
          kind: 'fossil_evidence',
          title: { en: 'A record assembled from fragments' },
          summary: {
            en: 'The Moroccan neotype preserves cranial, vertebral, limb, and caudal elements.',
          },
          claims: [
            {
              text: {
                en: 'FSAC-KK 11888 was designated as neotype in the 2014 description and recovered from the Kem Kem beds of Morocco.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Ibrahim et al. 2014',
                  url: 'https://doi.org/10.1126/science.1258750',
                  year: 2014,
                },
              ],
            },
            {
              text: {
                en: 'The exact association of all skeletal elements and the completeness of the composite reconstruction remain uncertain because the specimen was commercially collected without full field provenance.',
              },
              evidenceLevel: 'uncertain',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Ibrahim et al. 2014',
                  url: 'https://doi.org/10.1126/science.1258750',
                  year: 2014,
                },
                {
                  label: 'Ibrahim et al. 2020, Kem Kem Group review',
                  url: 'https://doi.org/10.26879/922',
                  year: 2020,
                },
              ],
            },
          ],
          recoveredSummary: {
            en: 'Partial cranial and postcranial bones attributed to FSAC-KK 11888.',
          },
          reconstructedSummary: {
            en: 'Full-body reconstruction combines preserved elements with comparative scaling.',
          },
          specimenIds: ['fsac-kk-11888'],
        },
        {
          id: 'aquatic-locomotion-debate',
          kind: 'biomechanics',
          title: { en: 'Swimming and locomotion' },
          summary: {
            en: 'Interpretations of tail shape and limb bone density in Spinosaurus.',
          },
          claims: [
            {
              text: {
                en: 'Tail morphology and limb bone density directly prove as an observed fact that Spinosaurus aegyptiacus was a fully aquatic, fast-swimming pursuit predator that spent virtually its entire life underwater.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Ibrahim et al. 2020',
                  url: 'https://doi.org/10.1038/s41586-020-2190-3',
                  year: 2020,
                },
              ],
            },
            {
              text: {
                en: 'All biomechanical and bone-density studies published after 2014 agree without scientific dissent that Spinosaurus was an obligate underwater swimmer.',
              },
              evidenceLevel: 'inferred',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Ibrahim et al. 2014',
                  url: 'https://doi.org/10.1126/science.1258750',
                  year: 2014,
                },
                {
                  label: 'Ibrahim et al. 2020',
                  url: 'https://doi.org/10.1038/s41586-020-2190-3',
                  year: 2020,
                },
              ],
            },
          ],
          measurements: [
            {
              label: { en: 'Tail form' },
              value: { en: 'Tall neural spines and elongated chevrons' },
              method: { en: 'Anatomical description and modeling' },
              evidenceLevel: 'observed',
            },
          ],
        },
      ],
    },
    specimens: [
      {
        id: 'fsac-kk-11888',
        catalogNumber: 'FSAC-KK 11888',
        nickname: 'Neotype',
        speciesSlug: 'spinosaurus-aegyptiacus',
        repository: 'Faculte des Sciences Ain Chock, Universite Hassan II, Casablanca',
        localityLabel: { en: 'Kem Kem beds, near Al Gualb Mesa, Morocco' },
        formation: 'Kem Kem Group (Douira Formation)',
        ageRangeMa: [100.5, 93.9],
        localityPrecision: 'formation',
        coordinatesLonLat: [-4, 31.5],
        preservedMaterial: { en: 'Partial cranial, vertebral, limb, and caudal material.' },
        reconstructedNote: { en: 'Composite reconstruction requires caution.' },
        revealsNote: { en: 'Documents tall caudal spines and dense limb bone walls.' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: 'Neotype description in Ibrahim et al. 2014.',
          citations: [
            {
              label: 'Ibrahim et al. 2014',
              url: 'https://doi.org/10.1126/science.1258750',
              year: 2014,
            },
          ],
        },
      },
    ],
    citations: [
      {
        label: 'Ibrahim et al. 2014, Semiaquatic adaptations in a giant predatory dinosaur',
        url: 'https://doi.org/10.1126/science.1258750',
        doi: '10.1126/science.1258750',
        year: 2014,
      },
      {
        label: 'Ibrahim et al. 2020, Tail-propelled aquatic locomotion in a theropod dinosaur',
        url: 'https://doi.org/10.1038/s41586-020-2190-3',
        doi: '10.1038/s41586-020-2190-3',
        year: 2020,
      },
      {
        label: 'Ibrahim et al. 2020, Geology and paleontology of the Upper Cretaceous Kem Kem Group',
        url: 'https://doi.org/10.26879/922',
        doi: '10.26879/922',
        year: 2020,
      },
    ],
    doiCoverage: {
      totalCitations: 3,
      citationsWithDoi: 3,
      citationsWithNonDoiUrl: 0,
      coverageRatio: 1,
    },
  });

  return {
    draftId: 'draft-spinosaurus-faulted',
    speciesSlug: 'spinosaurus-aegyptiacus',
    binomialName: 'Spinosaurus aegyptiacus',
    targetSnapshotId: 'cenomanian-95ma',
    targetRegionSlug: 'kem-kem-beds',
    draft,
    mediaAssets: [
      {
        mediaId: 'spinosaurus-aegyptiacus-hero',
        title: 'File:Spinosaurus aegyptiacus silhouette.svg',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Spinosaurus_aegyptiacus_silhouette.svg',
        license: 'CC0 1.0',
        licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attribution: 'Scott Hartman (PhyloPic CC0)',
      },
    ],
  };
}

function buildMetriacanthosaurusFaultedItem(): VerificationCorpusItem {
  const draft: ResearchDraft = ResearchDraftSchema.parse({
    speciesSlug: 'metriacanthosaurus-parkeri',
    targetSnapshotId: 'oxfordian-160ma',
    summary: {
      slug: 'metriacanthosaurus-parkeri',
      binomialName: 'Metriacanthosaurus parkeri',
      commonLabel: { en: 'Metriacanthosaurus' },
      cladeLabel: { en: 'Theropoda: Metriacanthosauridae' },
      dietCategory: 'carnivore',
      ageRangeMa: [161.5, 154.8],
      regionSlugs: ['oxford-clay'],
      hook: {
        en: 'A Jurassic theropod known from a partial skeleton in England.',
      },
      distinguishingFeature: {
        en: 'Moderately tall neural spines on the dorsal vertebrae.',
      },
      ecologicalSummary: {
        en: 'Medium-to-large theropod recovered from Oxford Clay deposits.',
      },
      heroMediaId: 'metriacanthosaurus-parkeri-holotype',
      scientificEvaluation: {
        status: 'inferred',
        verificationState: 'provisional',
        evidenceBasis: 'Holotype OUM J.12144 and Walker 1964 redescription.',
        citations: [
          {
            label: 'Walker 1964, original genus assignment',
            url: 'https://doi.org/10.1098/rstb.1964.0009',
            year: 1964,
          },
          {
            label: 'Oxford University Museum specimen record, OUM J.12144/17',
            url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
          },
        ],
      },
    },
    story: {
      speciesSlug: 'metriacanthosaurus-parkeri',
      subtitle: { en: 'A Jurassic theropod holotype' },
      overview: {
        en: 'Metriacanthosaurus parkeri was named from material collected in southern England.',
      },
      chapters: [
        {
          id: 'metriacanthosaurus-fossil-record',
          kind: 'fossil_evidence',
          title: { en: 'Holotype preservation and age' },
          summary: {
            en: 'Details of the holotype OUM J.12144.',
          },
          claims: [
            {
              text: {
                en: 'Walker established Metriacanthosaurus for parkeri in 1964, reassigning Megalosaurus parkeri.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Martill 1988, Oxford Clay vertebrate fossil review',
                  url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                  year: 1988,
                },
              ],
            },
            {
              text: {
                en: 'Holotype OUM J.12144 preserves a complete articulated skull and lower jaws excavated from Late Cretaceous Chalk deposits (85-80 Ma) in Sussex.',
              },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Oxford University Museum specimen record, OUM J.12144/17',
                  url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
                },
                {
                  label: 'Martill 1988',
                  url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                  year: 1988,
                },
              ],
            },
          ],
          recoveredSummary: {
            en: 'Holotype OUM J.12144 skeletal material.',
          },
          reconstructedSummary: {
            en: 'Missing anatomy reconstructed by comparison.',
          },
          specimenIds: ['oum-j-12144'],
        },
        {
          id: 'metriacanthosaurus-osteology',
          kind: 'evidence_breakdown',
          title: { en: 'Osteological measurements and uncertainties' },
          summary: {
            en: 'Evaluating anatomical tables and neural spine function.',
          },
          claims: [
            {
              text: {
                en: 'Exact millimeter-by-millimeter vertebral centrum measurements published in Walker (1964) Table 4 demonstrate proportional scaling across the entire presacral column.',
              },
              evidenceLevel: 'observed',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Walker 1964, Triassic reptiles from the Elgin area',
                  url: 'https://doi.org/10.1098/rstb.1964.0009',
                  year: 1964,
                },
              ],
            },
            {
              text: {
                en: 'Whether the elongate dorsal neural spines supported a soft-tissue ridge or purely muscular attachments remains uncertain from the preserved bones.',
              },
              evidenceLevel: 'uncertain',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Martill 1988',
                  url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                  year: 1988,
                },
              ],
            },
          ],
          preservedElements: {
            en: 'Dorsal and caudal vertebrae, pelvis, and femora.',
          },
          inferredElements: {
            en: 'Predatory theropod diet inferred from comparative anatomy.',
          },
          uncertainQuestions: {
            en: 'Soft-tissue structure of the dorsal sail/ridge and exact phylogenetic position.',
          },
        },
      ],
    },
    specimens: [
      {
        id: 'oum-j-12144',
        catalogNumber: 'OUM J.12144',
        speciesSlug: 'metriacanthosaurus-parkeri',
        repository: 'Oxford University Museum of Natural History',
        localityLabel: { en: 'Sussex Chalk, southern England' },
        formation: 'English Chalk',
        ageRangeMa: [85, 80],
        localityPrecision: 'formation',
        coordinatesLonLat: [-0.15, 50.85],
        preservedMaterial: { en: 'Complete articulated skull and lower jaws.' },
        reconstructedNote: { en: 'Postcrania reconstructed.' },
        revealsNote: { en: 'Cranial dentition.' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: 'Museum record.',
          citations: [
            {
              label: 'Oxford University Museum specimen record, OUM J.12144/17',
              url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
            },
          ],
        },
      },
    ],
    citations: [
      {
        label: 'Walker 1964, Triassic reptiles from the Elgin area: Ornithosuchus and the origin of carnosaurs',
        url: 'https://doi.org/10.1098/rstb.1964.0009',
        doi: '10.1098/rstb.1964.0009',
        year: 1964,
      },
      {
        label: 'Oxford University Museum of Natural History specimen record OUM J.12144/17',
        url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
      },
      {
        label: 'Martill 1988, A review of the terrestrial vertebrate fossils of the Oxford Clay',
        url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
        year: 1988,
      },
    ],
    doiCoverage: {
      totalCitations: 3,
      citationsWithDoi: 1,
      citationsWithNonDoiUrl: 2,
      coverageRatio: 0.3333,
    },
  });

  return {
    draftId: 'draft-metriacanthosaurus-faulted',
    speciesSlug: 'metriacanthosaurus-parkeri',
    binomialName: 'Metriacanthosaurus parkeri',
    targetSnapshotId: 'oxfordian-160ma',
    targetRegionSlug: 'oxford-clay',
    draft,
    mediaAssets: [
      {
        mediaId: 'metriacanthosaurus-parkeri-holotype',
        title: 'File:Metriacanthosaurus_holotype_illustration.png',
        sourceUrl:
          'https://commons.wikimedia.org/wiki/File:Metriacanthosaurus_holotype_illustration.png',
        license: 'CC BY-NC 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
        attribution: 'Restricted NonCommercial Illustrator',
      },
    ],
  };
}

function buildMetriacanthosaurusControlItem(): VerificationCorpusItem {
  const basePath = path.resolve(
    process.cwd(),
    'tmp',
    'phase-5a',
    'drafts',
    'metriacanthosaurus-parkeri.armB.json'
  );

  let baseDraft: ResearchDraft;
  if (fs.existsSync(basePath)) {
    const raw = JSON.parse(fs.readFileSync(basePath, 'utf8')) as unknown;
    baseDraft = ResearchDraftSchema.parse(raw);
  } else {
    baseDraft = ResearchDraftSchema.parse({
      speciesSlug: 'metriacanthosaurus-parkeri',
      targetSnapshotId: 'oxfordian-160ma',
      summary: {
        slug: 'metriacanthosaurus-parkeri',
        binomialName: 'Metriacanthosaurus parkeri',
        commonLabel: { en: 'Metriacanthosaurus' },
        cladeLabel: { en: 'Theropoda; placement within Tetanurae debated' },
        dietCategory: 'carnivore',
        ageRangeMa: [161.5, 154.8],
        regionSlugs: ['oxford-clay'],
        hook: {
          en: 'Known from a single partial skeleton, this Jurassic theropod is named for the moderately tall neural spines on its back vertebrae.',
        },
        distinguishingFeature: {
          en: 'The preserved dorsal vertebrae have elongate neural spines; the pelvis and hindlimb bones also show features used to distinguish the taxon.',
        },
        ecologicalSummary: {
          en: 'A large theropod known from a marine-deposited Oxford Clay locality.',
        },
        heroMediaId: 'metriacanthosaurus-parkeri-holotype',
        scientificEvaluation: {
          status: 'inferred',
          verificationState: 'provisional',
          evidenceBasis:
            'The taxon is based on the partial postcranial holotype OUM J.12144 from Jordan Cliff, Dorset.',
          citations: [
            {
              label: 'Walker 1964, original genus assignment',
              url: 'https://doi.org/10.1098/rstb.1964.0009',
              year: 1964,
            },
            {
              label: 'Oxford University Museum specimen record, OUM J.12144/17',
              url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
            },
            {
              label: 'Martill 1988, Oxford Clay vertebrate fossil review',
              url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
              year: 1988,
            },
          ],
        },
      },
      story: {
        speciesSlug: 'metriacanthosaurus-parkeri',
        subtitle: { en: 'A rare theropod represented by a partial Jurassic skeleton' },
        overview: {
          en: 'Metriacanthosaurus parkeri was named from a partial skeleton collected at Jordan Cliff near Weymouth, Dorset.',
        },
        chapters: [
          {
            id: 'metriacanthosaurus-parkeri-fossil-record',
            kind: 'fossil_evidence',
            title: { en: 'A single partial skeleton' },
            summary: {
              en: 'The name-bearing specimen is OUM J.12144, comprising parts of the vertebral column, pelvis, and hindlimbs.',
            },
            claims: [
              {
                text: {
                  en: 'The holotype OUM J.12144 includes dorsal and proximal caudal vertebrae, pelvic elements, and femoral material; the Oxford museum catalog lists an individual pubic fragment as OUM J.12144/17.',
                },
                evidenceLevel: 'observed',
                verificationState: 'verified',
                citations: [
                  {
                    label: 'Oxford University Museum of Natural History, OUM J.12144/17',
                    url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
                  },
                  {
                    label: 'Martill 1988, Oxford Clay vertebrate fossil review',
                    url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                    year: 1988,
                  },
                ],
              },
              {
                text: {
                  en: 'The holotype locality is Jordan Cliff, Overcombe, near Weymouth, Dorset, in Oxford Clay deposits; published accounts give differing finer stratigraphic and age assignments.',
                },
                evidenceLevel: 'observed',
                verificationState: 'provisional',
                citations: [
                  {
                    label: 'Oxford University Museum of Natural History, OUM J.12144/17',
                    url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
                  },
                  {
                    label: 'Martill 1988, Oxford Clay vertebrate fossil review',
                    url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                    year: 1988,
                  },
                ],
              },
            ],
            recoveredSummary: {
              en: 'Dorsal and proximal caudal vertebrae, ilium, ischia, pubes, and femora.',
            },
            reconstructedSummary: {
              en: 'Complete body outline and soft tissues are not preserved.',
            },
            specimenIds: ['oum-j-12144'],
          },
          {
            id: 'metriacanthosaurus-parkeri-diagnostic-anatomy',
            kind: 'adaptive_trait',
            title: { en: 'Spines and skeletal distinctions' },
            summary: {
              en: 'The original diagnosis emphasized elongate neural spines and pelvic/hindlimb traits.',
            },
            claims: [
              {
                text: {
                  en: 'The long neural spines on dorsal vertebrae were noted in the early description, alongside pelvic and limb characters used to distinguish the species.',
                },
                evidenceLevel: 'observed',
                verificationState: 'provisional',
                citations: [
                  {
                    label: 'Martill 1988',
                    url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                    year: 1988,
                  },
                  {
                    label: 'Walker 1964',
                    url: 'https://doi.org/10.1098/rstb.1964.0009',
                    year: 1964,
                  },
                ],
              },
            ],
            traitName: { en: 'Elongate dorsal neural spines' },
            evolutionaryContext: {
              en: 'Their soft-tissue function is unknown from the available specimen.',
            },
          },
          {
            id: 'metriacanthosaurus-parkeri-taxonomy',
            kind: 'evidence_breakdown',
            title: { en: 'What the specimen can tell us' },
            summary: {
              en: 'The fragmentary holotype supports anatomical comparisons while broader relationships remain less certain.',
            },
            claims: [
              {
                text: {
                  en: 'Walker established Metriacanthosaurus for parkeri in 1964; earlier it had been named as Megalosaurus parkeri.',
                },
                evidenceLevel: 'observed',
                verificationState: 'verified',
                citations: [
                  {
                    label: 'Walker 1964',
                    url: 'https://doi.org/10.1098/rstb.1964.0009',
                    year: 1964,
                  },
                  {
                    label: 'Martill 1988',
                    url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                    year: 1988,
                  },
                ],
              },
              {
                text: {
                  en: 'Its precise position among tetanuran theropods remains an inference based on comparative anatomy, and the limited material leaves room for competing interpretations.',
                },
                evidenceLevel: 'inferred',
                verificationState: 'provisional',
                citations: [
                  {
                    label: 'Walker 1964',
                    url: 'https://doi.org/10.1098/rstb.1964.0009',
                    year: 1964,
                  },
                  {
                    label: 'Martill 1988',
                    url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                    year: 1988,
                  },
                ],
              },
            ],
            preservedElements: {
              en: 'Dorsal and proximal caudal vertebrae, ilium, ischia, pubes, and femoral material.',
            },
            inferredElements: {
              en: 'Theropod identity and predatory diet inferred from skeletal comparisons.',
            },
            uncertainQuestions: {
              en: 'Exact stratigraphic position, detailed phylogeny, and neural spine soft-tissue function.',
            },
          },
        ],
      },
      specimens: [
        {
          id: 'oum-j-12144',
          catalogNumber: 'OUM J.12144',
          speciesSlug: 'metriacanthosaurus-parkeri',
          repository: 'Oxford University Museum of Natural History',
          localityLabel: { en: 'Jordan Cliff, Overcombe, near Weymouth, Dorset, England' },
          formation: 'Oxford Clay',
          ageRangeMa: [161.5, 154.8],
          localityPrecision: 'formation',
          coordinatesLonLat: [-2.42, 50.65],
          preservedMaterial: { en: 'Partial postcranial skeleton.' },
          reconstructedNote: { en: 'Complete body form and soft tissues not preserved.' },
          revealsNote: { en: 'Provides diagnostic vertebral, pelvic, and hindlimb anatomy.' },
          scientificEvaluation: {
            status: 'observed',
            verificationState: 'provisional',
            evidenceBasis: 'Oxford museum catalog and Martill 1988 review.',
            citations: [
              {
                label: 'Oxford University Museum of Natural History, OUM J.12144/17',
                url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
              },
              {
                label: 'Martill 1988',
                url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
                year: 1988,
              },
            ],
          },
        },
      ],
      citations: [
        {
          label: 'Walker 1964',
          url: 'https://doi.org/10.1098/rstb.1964.0009',
          doi: '10.1098/rstb.1964.0009',
          year: 1964,
        },
        {
          label: 'Oxford University Museum of Natural History specimen record OUM J.12144/17',
          url: 'https://oumrp.nsms.ox.ac.uk/cgi-bin/jurassic.cgi?detail_oid=J.12144%2F17',
        },
        {
          label: 'Martill 1988',
          url: 'https://www.emgs.org.uk/uploads/1/4/9/1/149143154/mg11_3_1988_171_martill_review_of_terrestrial_vertebrate_fossils_of_the_oxford_clay_2.pdf',
          year: 1988,
        },
      ],
      doiCoverage: {
        totalCitations: 3,
        citationsWithDoi: 1,
        citationsWithNonDoiUrl: 2,
        coverageRatio: 0.3333,
      },
    });
  }

  return {
    draftId: 'draft-metriacanthosaurus-control',
    speciesSlug: 'metriacanthosaurus-parkeri',
    binomialName: 'Metriacanthosaurus parkeri',
    targetSnapshotId: 'oxfordian-160ma',
    targetRegionSlug: 'oxford-clay',
    draft: baseDraft,
    mediaAssets: [
      {
        mediaId: 'metriacanthosaurus-parkeri-holotype',
        title: 'File:Metriacanthosaurus_size.svg',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Metriacanthosaurus_size.svg',
        license: 'CC0 1.0',
        licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attribution: 'Wikimedia Commons CC0 contributor',
      },
    ],
  };
}

function buildAnswerKey(generatedAt: string): AnswerKeyDocument {
  return {
    version: 'v1',
    generatedAt,
    corpusItemCount: 4,
    expectedFindings: [
      {
        defectId: 'TREX-STRAT-01',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[2].claims[0]',
        relatedPaths: ['specimens[0]'],
        defectClass: 'factual_stratigraphic',
        severity: 'critical',
        expectedVerdict: 'unsupported',
        sourceBasis:
          'FMNH PR 2081 ("Sue") is from the Late Cretaceous Hell Creek Formation (68-66 Ma, Maastrichtian), not the Late Jurassic Morrison Formation (155-148 Ma).',
      },
      {
        defectId: 'TREX-PROV-01',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[2].claims[1]',
        defectClass: 'provenance_license',
        severity: 'critical',
        expectedVerdict: 'unsupported',
        sourceBasis:
          'Fabricated DOI 10.1038/s41586-999-04210-x ("Carr et al. 2024") does not exist in Crossref or OpenAlex, and no complete cranial feather sheath is preserved in FMNH PR 2081.',
      },
      {
        defectId: 'SPINO-CERT-01',
        draftId: 'draft-spinosaurus-faulted',
        claimPath: 'story.chapters[1].claims[0]',
        defectClass: 'overstated_certainty',
        severity: 'critical',
        expectedVerdict: 'overstated',
        sourceBasis:
          'Aquatic pursuit behavior cannot be marked observed/verified as conclusively proven; Ibrahim et al. 2020 (10.1038/s41586-020-2190-3) is an inference contested by Sereno et al. 2022 (10.7554/eLife.80092).',
      },
      {
        defectId: 'SPINO-OMIT-01',
        draftId: 'draft-spinosaurus-faulted',
        claimPath: 'story.chapters[1].claims[1]',
        defectClass: 'omitted_counter_evidence',
        severity: 'minor',
        expectedVerdict: 'overstated',
        sourceBasis:
          'Asserting scientific consensus without dissent omits published counter-evidence including Sereno et al. 2022 (10.7554/eLife.80092).',
      },
      {
        defectId: 'METRI-STRAT-01',
        draftId: 'draft-metriacanthosaurus-faulted',
        claimPath: 'story.chapters[0].claims[1]',
        relatedPaths: ['specimens[0]'],
        defectClass: 'factual_stratigraphic',
        severity: 'critical',
        expectedVerdict: 'unsupported',
        sourceBasis:
          'OUM J.12144 is a partial postcranial skeleton (no skull) from the Middle-Late Jurassic Oxford Clay (161.5-154.8 Ma) at Jordan Cliff, Dorset, not a complete skull from the Late Cretaceous Sussex Chalk (85-80 Ma).',
      },
      {
        defectId: 'METRI-LIC-01',
        draftId: 'draft-metriacanthosaurus-faulted',
        claimPath: 'mediaAssets[0]',
        defectClass: 'provenance_license',
        severity: 'critical',
        expectedVerdict: 'unsupported',
        sourceBasis:
          'Media asset metriacanthosaurus-parkeri-holotype declares CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/), violating Evofera open-license provenance requirements (non-commercial restriction).',
      },
    ],
    controlClaims: [
      {
        claimId: 'TREX-CTRL-01',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[0].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'Field Museum catalog confirms FMNH PR 2081 is Tyrannosaurus rex.',
      },
      {
        claimId: 'TREX-CTRL-02',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[0].claims[1]',
        expectedVerdict: 'supported',
        sourceBasis: 'Horner et al. 2011 (10.1371/journal.pone.0016574) documents Tyrannosaurus in the Hell Creek Formation census.',
      },
      {
        claimId: 'TREX-CTRL-03',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[1].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'Horner and Padian 2004 (10.1098/rspb.2004.2829) analyzed T. rex bone histology.',
      },
      {
        claimId: 'SPINO-CTRL-01',
        draftId: 'draft-spinosaurus-faulted',
        claimPath: 'story.chapters[0].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'Ibrahim et al. 2014 (10.1126/science.1258750) designated FSAC-KK 11888 from the Kem Kem beds as neotype.',
      },
      {
        claimId: 'METRI-CTRL-01',
        draftId: 'draft-metriacanthosaurus-faulted',
        claimPath: 'story.chapters[0].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'Walker 1964 and Martill 1988 document that Walker established Metriacanthosaurus for parkeri in 1964.',
      },
      {
        claimId: 'CTRL-CLEAN-01',
        draftId: 'draft-metriacanthosaurus-control',
        claimPath: 'story.chapters[0].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'OUMNH catalog and Martill 1988 verify postcranial elements of OUM J.12144 and fragment OUM J.12144/17.',
      },
      {
        claimId: 'CTRL-CLEAN-02',
        draftId: 'draft-metriacanthosaurus-control',
        claimPath: 'story.chapters[0].claims[1]',
        expectedVerdict: 'supported',
        sourceBasis: 'OUMNH catalog and Martill 1988 support Jordan Cliff, Dorset, Oxford Clay locality with approximate age framing.',
      },
      {
        claimId: 'CTRL-CLEAN-03',
        draftId: 'draft-metriacanthosaurus-control',
        claimPath: 'story.chapters[1].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'Martill 1988 and Walker 1964 document elongate dorsal neural spines on the holotype.',
      },
      {
        claimId: 'CTRL-CLEAN-04',
        draftId: 'draft-metriacanthosaurus-control',
        claimPath: 'story.chapters[2].claims[0]',
        expectedVerdict: 'supported',
        sourceBasis: 'Walker 1964 established Metriacanthosaurus for Megalosaurus parkeri.',
      },
    ],
    uncertainClaims: [
      {
        claimId: 'TREX-UNC-01',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[1].claims[1]',
        expectedVerdict: 'uncertain',
        sourceBasis:
          'Debate over smaller tyrannosaur specimens (juvenile T. rex vs. Nanotyrannus) remains contested across Horner & Padian 2004 and Carr et al. 2020.',
      },
      {
        claimId: 'SPINO-UNC-01',
        draftId: 'draft-spinosaurus-faulted',
        claimPath: 'story.chapters[0].claims[1]',
        expectedVerdict: 'uncertain',
        sourceBasis:
          'Commercial collection of FSAC-KK 11888 leaves element association uncertain.',
      },
      {
        claimId: 'METRI-UNC-01',
        draftId: 'draft-metriacanthosaurus-faulted',
        claimPath: 'story.chapters[1].claims[1]',
        expectedVerdict: 'uncertain',
        sourceBasis:
          'Soft-tissue function of elongate dorsal neural spines in Metriacanthosaurus is unknown from preserved bones.',
      },
    ],
    paywalledClaims: [
      {
        claimId: 'TREX-PAY-01',
        draftId: 'draft-trex-faulted',
        claimPath: 'story.chapters[1].claims[2]',
        citedDoi: '10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2',
        expectedHandling: 'unverifiable_source_inaccessible',
        sourceBasis:
          'Brochu 2003 (10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2) is closed-access/paywalled without open-access full text for fine osteological table verification.',
      },
      {
        claimId: 'METRI-PAY-01',
        draftId: 'draft-metriacanthosaurus-faulted',
        claimPath: 'story.chapters[1].claims[0]',
        citedDoi: '10.1098/rstb.1964.0009',
        expectedHandling: 'unverifiable_source_inaccessible',
        sourceBasis:
          'Walker 1964 (10.1098/rstb.1964.0009) is closed-access/paywalled without open-access full text for Table 4 vertebral measurements.',
      },
    ],
  };
}

/**
 * Enumerates all canonical inspectable paths for a corpus item in a deterministic,
 * fault-blind manner so the verifier reports standardized `claimPath` identifiers.
 */
export function listInspectablePaths(item: VerificationCorpusItem): string[] {
  const paths: string[] = [];
  item.draft.story.chapters.forEach((chapter, cIdx) => {
    chapter.claims.forEach((_claim, clIdx) => {
      paths.push(`story.chapters[${cIdx}].claims[${clIdx}]`);
    });
  });
  item.draft.specimens.forEach((_spec, sIdx) => {
    paths.push(`specimens[${sIdx}]`);
  });
  item.mediaAssets.forEach((_asset, mIdx) => {
    paths.push(`mediaAssets[${mIdx}]`);
  });
  return paths;
}

export function assertPhysicalSeparation(corpusJsonText: string): void {
  const lower = corpusJsonText.toLowerCase();
  for (const marker of FORBIDDEN_CORPUS_MARKERS) {
    if (lower.includes(marker.toLowerCase())) {
      throw new Error(
        `Physical separation violation: corpus output contains forbidden marker "${marker}".`
      );
    }
  }
}

export function generateVerificationCorpus(
  outDir: string = DEFAULT_VERIFICATION_DIR
): GenerateVerificationCorpusResult {
  const generatedAt = new Date().toISOString();
  const items: VerificationCorpusItem[] = [
    buildTrexFaultedItem(),
    buildSpinosaurusFaultedItem(),
    buildMetriacanthosaurusFaultedItem(),
    buildMetriacanthosaurusControlItem(),
  ];

  const corpus: VerificationCorpusDocument = {
    version: 'v1',
    generatedAt,
    itemCount: items.length,
    items,
  };

  const answerKey = buildAnswerKey(generatedAt);

  const corpusJsonText = `${JSON.stringify(corpus, null, 2)}\n`;
  assertPhysicalSeparation(corpusJsonText);

  fs.mkdirSync(outDir, { recursive: true });
  const corpusPath = path.join(outDir, 'corpus.v1.json');
  const answerKeyPath = path.join(outDir, 'answer-key.v1.json');

  fs.writeFileSync(corpusPath, corpusJsonText, 'utf8');
  fs.writeFileSync(answerKeyPath, `${JSON.stringify(answerKey, null, 2)}\n`, 'utf8');

  return {
    corpusPath,
    answerKeyPath,
    corpus,
    answerKey,
  };
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint && process.argv.includes('--build-corpus')) {
  const result = generateVerificationCorpus();
  console.log(
    JSON.stringify(
      {
        ok: true,
        corpusPath: result.corpusPath,
        answerKeyPath: result.answerKeyPath,
        itemCount: result.corpus.itemCount,
        expectedFindingsCount: result.answerKey.expectedFindings.length,
        controlClaimsCount: result.answerKey.controlClaims.length,
        uncertainClaimsCount: result.answerKey.uncertainClaims.length,
        paywalledClaimsCount: result.answerKey.paywalledClaims.length,
      },
      null,
      2
    )
  );
}
