import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MediaAssetRecord } from '../../../src/lib/schemas/science';
import type { DnsLookupFn } from '../../../scripts/research/ingest/primary-fetch';
import type {
  HeadlessRunner,
  HeadlessRunnerRequest,
  HeadlessRunnerResult,
} from '../../../scripts/research/runners/types';
import type { ResearchDraft } from '../../../scripts/research/schemas/draft';
import { ClaimTraceabilitySchema } from '../../../scripts/research/schemas/evidence';
import { verifyStrictJsonSchema } from '../../../scripts/research/schemas/strict';
import {
  DEFAULT_STAGE_TIMEOUTS_MS,
  resolvePipelineConfig,
} from '../../../scripts/research/config/defaults';
import { citationLookup } from '../../../scripts/research/verify/citations';
import { runProvenanceGate } from '../../../scripts/research/verify/provenance-gate';
import {
  assertIsolatedVerifyCacheDir,
  collectPbdbGroundedUrls,
  executeFollowUpRequests,
  retrieveVerificationEvidence,
} from '../../../scripts/research/verify/retrieve';
import {
  buildVerificationPrompt,
  verifySpeciesDraft,
  type VerifyRoundCheckpoint,
} from '../../../scripts/research/verify/verifier';

const tempDirs: string[] = [];
function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const publicDnsLookup: DnsLookupFn = async () => [
  { address: '93.184.216.34', family: 4 },
];

function buildSampleDraft(overrides: Partial<ResearchDraft> = {}): ResearchDraft {
  const base: ResearchDraft = {
    speciesSlug: 'tyrannosaurus-rex',
    targetSnapshotId: 'maastrichtian-70ma',
    summary: {
      slug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      commonLabel: { en: 'Tyrannosaurus rex' },
      cladeLabel: { en: 'Tyrannosauridae' },
      dietCategory: 'carnivore',
      ageRangeMa: [68, 66],
      regionSlugs: ['western-north-america'],
      hook: { en: 'Apex Maastrichtian theropod of Laramidia.' },
      distinguishingFeature: { en: 'Deep, massive skull with incrassate teeth.' },
      ecologicalSummary: { en: 'Top predator in Hell Creek floodplain ecosystems.' },
      heroMediaId: 'trex-hero',
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'verified',
        evidenceBasis: { en: 'Multiple articulated cranial and postcranial specimens.' },
        citations: [
          {
            label: 'Osborn 1905',
            url: 'https://doi.org/10.1038/trex-1905',
            year: 1905,
          },
        ],
      },
    },
    story: {
      speciesSlug: 'tyrannosaurus-rex',
      subtitle: { en: 'Evidence from the Hell Creek Formation' },
      overview: { en: 'Overview of cranial mechanics and ontogeny.' },
      chapters: [
        {
          id: 'bite-mechanics',
          kind: 'biomechanics',
          title: { en: 'Bite mechanics' },
          summary: { en: 'Modelled bite force estimates.' },
          claims: [
            {
              text: { en: 'Adult specimens had robust fused nasals.' },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Osborn 1905',
                  url: 'https://doi.org/10.1038/trex-1905',
                  year: 1905,
                },
              ],
            },
          ],
          measurements: [
            {
              label: { en: 'Estimated posterior bite force' },
              value: { en: '35,000–57,000 N' },
              method: { en: '3D muscular reconstruction' },
              evidenceLevel: 'model_reconstruction',
            },
          ],
        },
      ],
    },
    specimens: [
      {
        id: 'cm-9380',
        catalogNumber: 'CM 9380',
        speciesSlug: 'tyrannosaurus-rex',
        repository: 'Carnegie Museum of Natural History',
        localityLabel: { en: 'Hell Creek, Montana' },
        formation: 'Hell Creek Formation',
        ageRangeMa: [68, 66],
        localityPrecision: 'formation',
        coordinatesLonLat: [-106.5, 47.5],
        preservedMaterial: { en: 'Partial skull and postcrania.' },
        reconstructedNote: { en: 'Missing distal tail segments.' },
        revealsNote: { en: 'Diagnostic holotype anatomy.' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'verified',
          evidenceBasis: { en: 'Holotype specimen cataloged in PBDB.' },
          citations: [
            {
              label: 'PBDB specimen 101',
              url: 'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
              year: 2020,
            },
          ],
        },
      },
    ],
    specimenCoordinateProvenance: [
      {
        specimenId: 'cm-9380',
        coordinateProvenance: {
          basis: 'pbdb_verified',
          sourceUrl:
            'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
          note: 'PBDB specimen locality record.',
        },
      },
    ],
    citations: [
      {
        label: 'Osborn 1905',
        doi: '10.1038/trex-1905',
        url: 'https://doi.org/10.1038/trex-1905',
        year: 1905,
      },
      {
        label: 'PBDB specimen 101',
        url: 'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
        year: 2020,
      },
    ],
    doiCoverage: {
      totalCitations: 2,
      citationsWithDoi: 1,
      citationsWithNonDoiUrl: 1,
      coverageRatio: 0.5,
    },
  };

  return { ...base, ...overrides };
}

function buildValidMediaAssets(): MediaAssetRecord[] {
  return [
    {
      id: 'trex-hero',
      kind: 'fossil_photo',
      src: '/media/trex-skull.webp',
      alt: { en: 'Tyrannosaurus rex skull mount.' },
      isConceptIllustration: false,
      legalRights: {
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        creator: 'Museum Photographer',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Trex_skull.jpg',
        attributionRequired: true,
        attributionText: { en: 'Museum Photographer (CC BY 4.0)' },
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'verified',
        evidenceBasis: { en: 'Photographed cataloged skull.' },
        citations: [
          {
            label: 'Osborn 1905',
            url: 'https://doi.org/10.1038/trex-1905',
          },
        ],
      },
    },
  ];
}

function createFixtureFetch(options: { unresolvableDoi?: boolean } = {}): {
  fetchImpl: typeof fetch;
  requestedUrls: string[];
} {
  const requestedUrls: string[] = [];

  const fetchImpl = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    requestedUrls.push(url);

    if (url.includes('api.crossref.org/works/')) {
      if (options.unresolvableDoi) {
        return new Response('Not found', { status: 404 });
      }
      return new Response(
        JSON.stringify({
          message: {
            DOI: '10.1038/trex-1905',
            author: [{ family: 'Osborn' }],
            title: ['Tyrannosaurus and other Cretaceous carnivorous dinosaurs'],
            'container-title': ['Bulletin of the AMNH'],
            published: { 'date-parts': [[1905]] },
            URL: 'https://doi.org/10.1038/trex-1905',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('api.openalex.org/works/https://doi.org/')) {
      if (options.unresolvableDoi) {
        return new Response('Not found', { status: 404 });
      }
      return new Response(
        JSON.stringify({
          id: 'https://openalex.org/W100',
          title: 'Tyrannosaurus and other Cretaceous carnivorous dinosaurs',
          publication_year: 1905,
          open_access: { is_oa: false, oa_status: 'closed' },
          abstract_inverted_index: {
            Tyrannosaurus: [0],
            rex: [1],
            preserved: [2],
            nasals: [3],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('api.openalex.org/works?search=')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              id: 'https://openalex.org/W200',
              title: 'Ontogeny and phylogeny reassessment of Tyrannosaurus rex',
              doi: 'https://doi.org/10.1000/trex-ontogeny',
              publication_year: 2024,
              open_access: { is_oa: true, oa_status: 'gold' },
              best_oa_location: {
                landing_page_url: 'https://journal.example.org/trex-ontogeny',
              },
              abstract_inverted_index: {
                Tyrannosaurus: [0],
                rex: [1],
                dinosaur: [2],
                ontogeny: [3],
                phylogeny: [4],
                reassessment: [5],
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('ebi.ac.uk/europepmc/webservices/rest/search')) {
      return new Response(
        JSON.stringify({
          resultList: {
            result: [
              {
                title: 'Ontogeny and phylogeny reassessment of Tyrannosaurus rex',
                doi: '10.1000/trex-ontogeny',
                pubYear: '2024',
                authorList: { author: [{ lastName: 'Researcher' }] },
              },
              {
                id: 'EPMC-1',
                title: 'Critique of bite force reconstruction in Tyrannosaurus rex',
                doi: '10.1000/trex-bite-critique',
                pubYear: '2023',
                journalTitle: 'Journal of Vertebrate Paleontology',
                isOpenAccess: 'Y',
                abstractText:
                  'Tyrannosaurus rex theropod fossil bite force critique and reassessment.',
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/taxa/list.json')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              oid: 'txn:54833',
              nam: 'Tyrannosaurus rex',
              rnk: 'species',
              fea: 68,
              lea: 66,
              siz: 15,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/occs/list.json')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              oid: 'occ:501',
              cid: 'col:901',
              tna: 'Tyrannosaurus rex',
              sfm: 'Hell Creek',
              cc2: 'US',
              stp: 'Montana',
              eag: 68,
              lag: 66,
              lng: -106.5,
              lat: 47.5,
              pln: -90,
              pla: 50,
            },
            {
              oid: 'occ:502',
              cid: 'col:902',
              tna: 'Tyrannosaurus rex',
              sfm: 'Lance',
              cc2: 'US',
              stp: 'Wyoming',
              eag: 67.5,
              lag: 66,
              lng: -105.2,
              lat: 43.4,
              pln: -89,
              pla: 48,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/specs/list.json')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              oid: 'spm:101',
              cid: 'col:901',
              occ: 'occ:501',
              smi: 'CM 9380',
              sre: 'CMNH',
              sfm: 'Hell Creek Formation',
              cc2: 'US',
              stp: 'Montana',
              eag: 68,
              lag: 66,
              lng: -106.5,
              lat: 47.5,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/colls/list.json')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              oid: 'col:901',
              nam: 'Hell Creek Holotype',
              sfm: 'Hell Creek',
              cc2: 'US',
              stp: 'Montana',
              eag: 68,
              lag: 66,
              lng: -106.5,
              lat: 47.5,
              pln: -90,
              pla: 50,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/specs/single.json')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              oid: 'spm:101',
              cid: 'col:901',
              tna: 'Tyrannosaurus rex',
              oei: 'Maastrichtian',
              eag: 68,
              lag: 66,
              sfm: 'Hell Creek Formation',
              cc2: 'US',
              stp: 'Montana',
              lng: -106.5,
              lat: 47.5,
              ref: 'Osborn 1905',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('journal.example.org/followup')) {
      return new Response(
        `<html><body>${'Tyrannosaurus rex cranial morphology and Hell Creek stratigraphy. '.repeat(30)}</body></html>`,
        { status: 200, headers: { 'content-type': 'text/html' } }
      );
    }

    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  return { fetchImpl, requestedUrls };
}

describe('verify/retrieve.ts isolated cache & bounded follow-up', () => {
  it('rejects ingest cache and seed dossier paths and never reads .cache/research/ingest/', async () => {
    expect(() =>
      assertIsolatedVerifyCacheDir(path.resolve(process.cwd(), '.cache', 'research', 'ingest'))
    ).toThrow(/isolated/i);
    expect(() =>
      assertIsolatedVerifyCacheDir(path.resolve(process.cwd(), '.cache', 'research', 'dossiers'))
    ).toThrow(/isolated/i);
    expect(() =>
      assertIsolatedVerifyCacheDir(path.resolve(process.cwd(), 'seed-dossier.json'))
    ).toThrow(/seed dossier/i);

    const rootDir = makeTempDir('verify-iso-');
    const ingestCacheDir = path.join(rootDir, '.cache', 'research', 'ingest');
    const verifyCacheDir = path.join(rootDir, 'verify-cache');
    fs.mkdirSync(ingestCacheDir, { recursive: true });
    fs.writeFileSync(path.join(ingestCacheDir, 'poison.json'), '{"bad":true}', 'utf8');

    const existsSpy = vi.spyOn(fs, 'existsSync');
    const readSpy = vi.spyOn(fs, 'readFileSync');

    const { fetchImpl, requestedUrls } = createFixtureFetch();
    const evidence = await retrieveVerificationEvidence(buildSampleDraft(), {
      cacheDir: verifyCacheDir,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      baseDelayMs: 1,
    });

    const touchedIngest = [...existsSpy.mock.calls, ...readSpy.mock.calls].some((call) =>
      String(call[0]).includes('ingest') || String(call[0]).includes('seed-dossier')
    );
    expect(touchedIngest).toBe(false);
    existsSpy.mockRestore();
    readSpy.mockRestore();

    const sharedDoi = evidence.counterEvidence.filter((item) => item.doi === '10.1000/trex-ontogeny');
    expect(sharedDoi).toHaveLength(1);
    expect(sharedDoi[0]?.citationLabel).toBe('Researcher, 2024');
    expect(evidence.sourcesManifest.sources.length).toBeGreaterThan(0);
    expect(evidence.sourcesManifestDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(evidence.counterEvidenceQuery).toBe(
      '"Tyrannosaurus rex" AND (debate OR reassessment OR phylogeny OR critique OR ontogeny)'
    );
    expect(
      requestedUrls.some((u) =>
        decodeURIComponent(u).includes(
          '"Tyrannosaurus rex" AND (debate OR reassessment OR phylogeny OR critique OR ontogeny)'
        )
      )
    ).toBe(true);
    expect(evidence.evidenceBlocks.every((b) => b.startsWith('<untrusted_evidence'))).toBe(true);
    expect(fs.existsSync(path.join(verifyCacheDir, 'pbdb'))).toBe(true);
  });

  it('caps executeFollowUpRequests at <= 3 requests and maxFollowUpRounds = 1', async () => {
    const verifyCacheDir = makeTempDir('verify-followup-');
    const { fetchImpl } = createFixtureFetch();

    const requests = [
      { kind: 'fetch_url' as const, target: 'https://journal.example.org/followup-1', reason: 'r1' },
      { kind: 'fetch_url' as const, target: 'https://journal.example.org/followup-2', reason: 'r2' },
      { kind: 'fetch_url' as const, target: 'https://journal.example.org/followup-3', reason: 'r3' },
      { kind: 'fetch_url' as const, target: 'https://journal.example.org/followup-4', reason: 'r4' },
      { kind: 'fetch_url' as const, target: 'https://journal.example.org/followup-5', reason: 'r5' },
    ];

    const round1 = await executeFollowUpRequests(requests, {
      cacheDir: verifyCacheDir,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      maxRequests: 10, // must still clamp to 3
      round: 1,
    });

    expect(round1.executedCount).toBe(3);
    expect(round1.truncatedCount).toBe(2);
    expect(round1.roundCapReached).toBe(false);
    expect(round1.evidenceBlocks).toHaveLength(3);

    const round2 = await executeFollowUpRequests(requests.slice(0, 2), {
      cacheDir: verifyCacheDir,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      round: 2,
      roundsExecutedSoFar: 1,
    });

    expect(round2.executedCount).toBe(0);
    expect(round2.roundCapReached).toBe(true);
    expect(round2.evidenceBlocks).toHaveLength(0);

    const ssrfBlocked = await executeFollowUpRequests(
      [{ kind: 'fetch_url', target: 'http://127.0.0.1/internal', reason: 'ssrf-test' }],
      {
        cacheDir: verifyCacheDir,
        fetchImpl,
        lookupImpl: publicDnsLookup,
        round: 1,
      }
    );
    expect(ssrfBlocked.executedCount).toBe(1);
    expect(ssrfBlocked.outcomes[0].ok).toBe(false);
    expect(ssrfBlocked.outcomes[0].errorReason).toMatch(/ssrf|blocked/i);
  });
});

describe('verify/provenance-gate.ts deterministic checks', () => {
  it('rejects malformed DOIs, CC BY-NC/BY-ND/All Rights Reserved media, placeholder+observed, dangling heroMediaId, and ungrounded specimen coordinates', () => {
    const draft = buildSampleDraft();
    // 1. Corrupt DOI with space
    draft.citations[0] = {
      label: 'Bad DOI',
      doi: '10.1038/bad doi with space' as string,
      year: 2020,
    };

    // 2. Guessed coordinates inside plausible Hell Creek box, but ungrounded sourceUrl
    draft.specimenCoordinateProvenance = [
      {
        specimenId: 'cm-9380',
        coordinateProvenance: {
          basis: 'source_reported',
          sourceUrl: 'https://guessed.example.org/not-inspected',
          note: 'Guessed coordinate inside Hell Creek bounds.',
        },
      },
    ];

    // 3. Cross-reference mismatch on specimen speciesSlug and missing heroMediaId
    draft.specimens[0].speciesSlug = 'other-species';
    draft.summary.heroMediaId = 'missing-hero-id';

    const baseAsset = buildValidMediaAssets()[0];
    const badMedia: MediaAssetRecord[] = [
      {
        ...baseAsset,
        id: 'asset-nc',
        legalRights: {
          ...baseAsset.legalRights,
          license: 'CC BY-NC 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
        },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'placeholder',
          evidenceBasis: { en: 'Placeholder claiming observed.' },
          citations: [{ label: 'Source', url: 'https://doi.org/10.1038/trex-1905' }],
        },
      },
      {
        ...baseAsset,
        id: 'asset-nd',
        legalRights: {
          ...baseAsset.legalRights,
          license: 'CC BY-ND 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by-nd/4.0/',
        },
      },
      {
        ...baseAsset,
        id: 'asset-arr',
        legalRights: {
          ...baseAsset.legalRights,
          license: 'All Rights Reserved',
          licenseUrl: 'https://example.org/rights',
        },
      },
    ];

    const result = runProvenanceGate(draft, {
      mediaAssets: badMedia,
      groundedSourceUrls: ['https://paleobiodb.org/classic/displaySpecimen?specimen_no=101'],
    });

    expect(result.passed).toBe(false);
    expect(result.ungroundedCitations).toBeGreaterThanOrEqual(1);
    expect(result.licenseErrors).toBe(3);
    expect(result.coordinateErrors).toBe(1);
    expect(result.crossReferenceErrors).toBeGreaterThanOrEqual(2);
    expect(result.blockingIssues.some((msg) => msg.includes('Malformed DOI'))).toBe(true);
    expect(result.blockingIssues.some((msg) => msg.includes('CC BY-NC 4.0'))).toBe(true);
    expect(result.blockingIssues.some((msg) => msg.includes('CC BY-ND 4.0'))).toBe(true);
    expect(result.blockingIssues.some((msg) => msg.includes('All Rights Reserved'))).toBe(true);
    expect(result.blockingIssues.some((msg) => msg.includes('placeholder'))).toBe(true);
    expect(result.blockingIssues.some((msg) => msg.includes('missing-hero-id'))).toBe(true);
    expect(result.blockingIssues.some((msg) => msg.includes('coordinateProvenance.sourceUrl'))).toBe(true);
  });

  it('passes when citations, open media, grounded coordinates, and cross-references are valid', () => {
    const draft = buildSampleDraft();
    const mediaAssets = buildValidMediaAssets();
    const result = runProvenanceGate(draft, {
      mediaAssets,
      groundedSourceUrls: [
        'https://doi.org/10.1038/trex-1905',
        'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
      ],
    });

    expect(result.passed).toBe(true);
    expect(result.ungroundedCitations).toBe(0);
    expect(result.coordinateErrors).toBe(0);
    expect(result.licenseErrors).toBe(0);
    expect(result.expectedClaimPaths).toEqual([
      'summary.scientificEvaluation',
      'story.chapters[0].claims[0]',
      'story.chapters[0].measurements[0]',
      'specimens[0]',
      'mediaAssets[0]',
    ]);
    expect(result.expectedClaimCount).toBe(5);
  });
});

describe('verify/verifier.ts end-to-end verification & follow-up', () => {
  function buildAllExpectedChecks(sourceId: string) {
    return [
      {
        claimPath: 'summary.scientificEvaluation',
        verificationStatus: 'verified_supported' as const,
        currentEvidenceLevel: 'observed' as const,
        recommendedEvidenceLevel: 'observed' as const,
        inspectedSourceIds: [sourceId],
        notes: 'Supported by PBDB and counter-evidence literature.',
      },
      {
        claimPath: 'story.chapters[0].claims[0]',
        verificationStatus: 'verified_supported' as const,
        currentEvidenceLevel: 'observed' as const,
        recommendedEvidenceLevel: 'observed' as const,
        inspectedSourceIds: [sourceId],
        notes: 'Fused nasals observed in holotype and follow-up text.',
      },
      {
        claimPath: 'story.chapters[0].measurements[0]',
        verificationStatus: 'verified_supported' as const,
        currentEvidenceLevel: 'model_reconstruction' as const,
        recommendedEvidenceLevel: 'model_reconstruction' as const,
        inspectedSourceIds: [sourceId],
        notes: 'Model reconstruction range aligns with bite force critique.',
      },
      {
        claimPath: 'specimens[0]',
        verificationStatus: 'verified_supported' as const,
        currentEvidenceLevel: 'observed' as const,
        recommendedEvidenceLevel: 'observed' as const,
        inspectedSourceIds: [sourceId],
        notes: 'CM 9380 confirmed in PBDB.',
      },
      {
        claimPath: 'mediaAssets[0]',
        verificationStatus: 'verified_supported' as const,
        currentEvidenceLevel: 'observed' as const,
        recommendedEvidenceLevel: 'observed' as const,
        inspectedSourceIds: [sourceId],
        notes: 'CC BY 4.0 open license confirmed.',
      },
    ];
  }

  it('executes 1 follow-up round and promotes to pass_with_caveats when eligible', async () => {
    const verifyCacheDir = makeTempDir('verify-e2e-pass-');
    const { fetchImpl } = createFixtureFetch();
    const draft = buildSampleDraft();
    const mediaAssets = buildValidMediaAssets();

    const capturedRequests: HeadlessRunnerRequest[] = [];
    let callCount = 0;

    const stubRunner: HeadlessRunner = {
      provider: 'codex',
      async healthCheck() {
        return { ok: true, detail: 'stubbed' };
      },
      async invoke(req): Promise<HeadlessRunnerResult> {
        capturedRequests.push(req);
        callCount += 1;
        expect(req.model).toBe('gpt-6.3-astra');
        expect(req.reasoningEffort).toBe('medium');
        expect(req.outputSchema).toBeDefined();
        expect(verifyStrictJsonSchema(req.outputSchema!).valid).toBe(true);
        expect(req.prompt).toContain('<untrusted_evidence');

        if (callCount === 1) {
          return {
            ok: true,
            failureKind: 'none',
            exitCode: 0,
            durationMs: 120,
            rawStdout: '',
            rawStderr: '',
            parsedOutput: {
              speciesSlug: 'tyrannosaurus-rex',
              targetSnapshotId: 'maastrichtian-70ma',
              verdict: 'needs_revision',
              snapshotCompatible: true,
              geoCompatible: true,
              sourceAccess: [
                {
                  sourceId: 'counter-oa-ontogeny-and-phylogeny-reassessment-of-tyrannosaurus-r',
                  url: 'https://journal.example.org/trex-ontogeny',
                  accessStatus: 'abstract_only',
                  retrievedContentLevel: 'abstract',
                  inspected: true,
                  note: 'Requesting follow-up primary URL.',
                },
              ],
              inspectedSourceIds: ['counter-oa-ontogeny-and-phylogeny-reassessment-of-tyrannosaurus-r'],
              claimChecks: buildAllExpectedChecks(
                'counter-oa-ontogeny-and-phylogeny-reassessment-of-tyrannosaurus-r'
              ),
              followUpRequests: [
                {
                  kind: 'fetch_url',
                  target: 'https://journal.example.org/followup-cranial',
                  reason: 'Confirm Hell Creek cranial suture detail.',
                },
              ],
              blockingIssues: [],
              recommendations: [],
            },
            inputTokens: 1000,
            outputTokens: 300,
            cachedTokens: 0,
            totalTokens: 1300,
            quotaSignal: { remainingPct: 99, rateLimited: false },
            measurementSource: 'measured',
            configUnchanged: true,
            ownerInterventionRequired: false,
          };
        }

        // Second round after follow-up
        expect(req.prompt).toContain('FOLLOW-UP RETRIEVAL OUTCOMES');
        return {
          ok: true,
          failureKind: 'none',
          exitCode: 0,
          durationMs: 110,
          rawStdout: '',
          rawStderr: '',
          parsedOutput: {
            speciesSlug: 'tyrannosaurus-rex',
            targetSnapshotId: 'maastrichtian-70ma',
            verdict: 'pass_with_caveats',
            snapshotCompatible: true,
            geoCompatible: true,
            sourceAccess: [
              {
                sourceId: 'followup-https-journal-example-org-followup-cranial',
                url: 'https://journal.example.org/followup-cranial',
                accessStatus: 'open_access',
                retrievedContentLevel: 'full_text',
                inspected: true,
                note: 'Follow-up full text inspected.',
              },
            ],
            inspectedSourceIds: ['followup-https-journal-example-org-followup-cranial'],
            claimChecks: buildAllExpectedChecks(
              'followup-https-journal-example-org-followup-cranial'
            ),
            followUpRequests: null,
            blockingIssues: [],
            recommendations: ['Note paywalled Osborn 1905 primary full text.'],
          },
          inputTokens: 1200,
          outputTokens: 320,
          cachedTokens: 0,
          totalTokens: 1520,
          quotaSignal: { remainingPct: 98, rateLimited: false },
          measurementSource: 'measured',
          configUnchanged: true,
          ownerInterventionRequired: false,
        };
      },
    };

    const checkpoints: VerifyRoundCheckpoint[] = [];
    const result = await verifySpeciesDraft(
      { draft, mediaAssets, runId: 'run-pass-1' },
      {
        onCheckpoint: (cp) => checkpoints.push(cp),
        runner: stubRunner,
        retrieveOptions: {
          cacheDir: verifyCacheDir,
          fetchImpl,
          lookupImpl: publicDnsLookup,
          baseDelayMs: 1,
        },
      }
    );

    expect(result.ok).toBe(true);
    expect(callCount).toBe(2);
    expect(result.followUpRoundsExecuted).toBe(1);
    expect(result.followUpRequestsExecuted).toBe(1);
    expect(result.verdict).toBe('pass_with_caveats');
    expect(result.promotionEligible).toBe(true);
    expect(result.verifiedSourceDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(result.claimTraceability).toBeDefined();
    expect(ClaimTraceabilitySchema.safeParse(result.claimTraceability).success).toBe(true);
    expect(result.claimTraceability!.claims).toHaveLength(5);
    expect(result.evidence?.doiChecks[0]?.citationLabel).toBe('Osborn, 1905');
    expect(result.telemetry).toHaveLength(2);

    expect(checkpoints).toHaveLength(3);
    const checkpoint = JSON.parse(JSON.stringify(checkpoints[2])) as VerifyRoundCheckpoint;
    const resumed = await verifySpeciesDraft({ draft, mediaAssets }, { runner: stubRunner, checkpoint });
    expect(resumed.report).toEqual(result.report);
    expect(resumed.evidence).toEqual(result.evidence);
    expect(resumed.telemetry).toEqual([]);
    expect(callCount).toBe(2);

    for (const change of [
      { draft: { ...draft, summary: { ...draft.summary, hook: { en: 'Changed hook' } } } },
      { mediaAssets: [] },
      { revisionCount: 1 },
      { modelOverrides: { model: 'another-model' } },
      { evidence: result.evidence },
      { checkpoint: { ...checkpoint, report: { ...checkpoint.report, verdict: 'fail' as const } } },
    ]) {
      const stale = await verifySpeciesDraft(
        { draft, mediaAssets, ...change },
        {
          runner: stubRunner, checkpoint, ...change,
          retrieveOptions: { cacheDir: verifyCacheDir, fetchImpl, lookupImpl: publicDnsLookup },
          budgetCheck: () => ({ allowed: false, status: 'blocked_budget_exhausted', code: 'CALL_CAP_REACHED', reason: 'test' }),
        }
      );
      expect(stale.ok).toBe(false);
      expect(stale.error).toBe('test');
    }
  });

  it('blocks with fail when evaluateCaveatsEligibility fails (unresolvable DOI despite optimistic model verdict)', async () => {
    const verifyCacheDir = makeTempDir('verify-e2e-fail-');
    const { fetchImpl } = createFixtureFetch({ unresolvableDoi: true });
    const draft = buildSampleDraft();
    const mediaAssets = buildValidMediaAssets();

    const optimisticStubRunner: HeadlessRunner = {
      provider: 'codex',
      async healthCheck() {
        return { ok: true, detail: 'stubbed' };
      },
      async invoke(): Promise<HeadlessRunnerResult> {
        return {
          ok: true,
          failureKind: 'none',
          exitCode: 0,
          durationMs: 90,
          rawStdout: '',
          rawStderr: '',
          parsedOutput: {
            speciesSlug: 'tyrannosaurus-rex',
            targetSnapshotId: 'maastrichtian-70ma',
            verdict: 'pass_with_caveats', // Optimistic model verdict!
            snapshotCompatible: true,
            geoCompatible: true,
            sourceAccess: [
              {
                sourceId: 'counter-epmc-critique-of-bite-force-reconstruction-in-tyrannosauru',
                url: 'https://doi.org/10.1000/trex-bite-critique',
                accessStatus: 'abstract_only',
                retrievedContentLevel: 'abstract',
                inspected: true,
                note: null,
              },
            ],
            inspectedSourceIds: [
              'counter-epmc-critique-of-bite-force-reconstruction-in-tyrannosauru',
            ],
            claimChecks: buildAllExpectedChecks(
              'counter-epmc-critique-of-bite-force-reconstruction-in-tyrannosauru'
            ),
            followUpRequests: null,
            blockingIssues: [],
            recommendations: [],
          },
          inputTokens: 900,
          outputTokens: 250,
          cachedTokens: 0,
          totalTokens: 1150,
          quotaSignal: { remainingPct: 99, rateLimited: false },
          measurementSource: 'measured',
          configUnchanged: true,
          ownerInterventionRequired: false,
        };
      },
    };

    const result = await verifySpeciesDraft(
      { draft, mediaAssets, runId: 'run-fail-1' },
      {
        runner: optimisticStubRunner,
        retrieveOptions: {
          cacheDir: verifyCacheDir,
          fetchImpl,
          lookupImpl: publicDnsLookup,
          baseDelayMs: 1,
        },
      }
    );

    expect(result.ok).toBe(true);
    expect(result.modelVerdict).toBe('pass_with_caveats');
    expect(result.verdict).toBe('fail');
    expect(result.promotionEligible).toBe(false);
    expect(result.eligibility?.eligible).toBe(false);
    expect(result.provenanceSummary.ungroundedCitations).toBeGreaterThan(0);
  });

  it('enforces budgetCheck mid-stage before round-1, priorFollowUpRoundsUsed, onCallTelemetry, and full summary traceability', async () => {
    const verifyCacheDir = makeTempDir('verify-e2e-budget-');
    const { fetchImpl } = createFixtureFetch();
    const draft = buildSampleDraft();
    const mediaAssets = buildValidMediaAssets();
    const observedTelemetry: Array<{ runId: string; schemaValid: boolean }> = [];

    let round0Calls = 0;
    const round0WithFollowUpRunner: HeadlessRunner = {
      provider: 'codex',
      async healthCheck() {
        return { ok: true, detail: 'stubbed' };
      },
      async invoke(req): Promise<HeadlessRunnerResult> {
        round0Calls += 1;
        expect(req.prompt).toContain('accessible retrieved evidence establishing the uncertainty or debate');
        expect(req.prompt).toContain('regardless of hedged wording');
        return {
          ok: true,
          failureKind: 'none',
          exitCode: 0,
          durationMs: 50,
          rawStdout: '',
          rawStderr: '',
          parsedOutput: {
            speciesSlug: 'tyrannosaurus-rex',
            targetSnapshotId: 'maastrichtian-70ma',
            verdict: 'pass_with_caveats',
            snapshotCompatible: true,
            geoCompatible: true,
            sourceAccess: [],
            inspectedSourceIds: ['pbdb-independent'],
            claimChecks: buildAllExpectedChecks('pbdb-independent'),
            followUpRequests: [
              {
                kind: 'fetch_url',
                target: 'https://journal.example.org/followup-cranial',
                reason: 'Check cranial morphology.',
              },
            ],
            blockingIssues: [],
            recommendations: [],
          },
          inputTokens: 500,
          outputTokens: 150,
          cachedTokens: 0,
          totalTokens: 650,
          quotaSignal: { remainingPct: 90, rateLimited: false },
          measurementSource: 'measured',
          configUnchanged: true,
          ownerInterventionRequired: false,
        };
      },
    };

    // 1. budgetCheck allows round-0, then blocks mid-stage before round-1
    let budgetCalls = 0;
    const checkpoints: VerifyRoundCheckpoint[] = [];
    const midStageBlocked = await verifySpeciesDraft(
      { draft, mediaAssets, runId: 'run-budget-mid' },
      {
        runner: round0WithFollowUpRunner,
        onCheckpoint: (cp) => checkpoints.push(cp),
        retrieveOptions: {
          cacheDir: verifyCacheDir,
          fetchImpl,
          lookupImpl: publicDnsLookup,
          baseDelayMs: 1,
        },
        budgetCheck: () => {
          budgetCalls += 1;
          if (budgetCalls === 1) return { allowed: true };
          return {
            allowed: false,
            status: 'blocked_budget_exhausted',
            code: 'CALL_CAP_REACHED',
            reason: 'Call budget cap reached before round-1.',
          };
        },
        onCallTelemetry: (record) => {
          observedTelemetry.push({ runId: record.runId, schemaValid: record.schemaValid });
        },
      }
    );

    expect(midStageBlocked.ok).toBe(false);
    expect(midStageBlocked.failureKind).toBe('budget_exhausted');
    expect(midStageBlocked.error).toContain('before round-1');
    expect(midStageBlocked.followUpRoundsExecuted).toBe(0);
    expect(round0Calls).toBe(1);
    expect(observedTelemetry).toHaveLength(1);

    expect(checkpoints[0]?.phase).toBe('awaiting_retrieval');
    const resumed = await verifySpeciesDraft(
      { draft, mediaAssets, runId: 'run-budget-resume' },
      {
        runner: round0WithFollowUpRunner,
        checkpoint: checkpoints[0],
        retrieveOptions: { cacheDir: verifyCacheDir, fetchImpl, lookupImpl: publicDnsLookup },
      }
    );
    expect(resumed.ok).toBe(true);
    expect(resumed.followUpRoundsExecuted).toBe(1);
    expect(round0Calls).toBe(2);

    // 2. priorFollowUpRoundsUsed: 1 disables follow-up even when runner emits followUpRequests
    const priorUsedRes = await verifySpeciesDraft(
      { draft, mediaAssets, runId: 'run-prior-used' },
      {
        runner: round0WithFollowUpRunner,
        priorFollowUpRoundsUsed: 1,
        retrieveOptions: {
          cacheDir: verifyCacheDir,
          fetchImpl,
          lookupImpl: publicDnsLookup,
          baseDelayMs: 1,
        },
      }
    );

    expect(priorUsedRes.ok).toBe(true);
    expect(priorUsedRes.followUpRoundsExecuted).toBe(0);
    const summaryClaim = priorUsedRes.claimTraceability?.claims.find(
      (c) => c.claimPath === 'summary.scientificEvaluation'
    );
    expect(summaryClaim?.claimTextEn).toContain('dietCategory: carnivore');
    expect(summaryClaim?.claimTextEn).toContain('Top predator in Hell Creek floodplain ecosystems.');
  });
});

describe('Phase 5B Packet 5C verify retrieval & provenance gate regressions', () => {
  it('parses PBDB data1.2 JSON into structured full_text and rejects legacy paleobiodb.org/classic/ URLs', async () => {
    const verifyCacheDir = makeTempDir('verify-pbdb-json-');
    const draft = buildSampleDraft();
    // Replace specimen citation with both a data1.2 JSON URL and a legacy classic URL
    draft.citations = [
      {
        label: 'PBDB data1.2 spec',
        url: 'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
        year: 2020,
      },
      {
        label: 'PBDB legacy classic',
        url: 'https://paleobiodb.org/classic/displaySpecimen?specimen_no=101',
        year: 2020,
      },
    ];
    draft.summary.scientificEvaluation.citations = [draft.citations[0]];
    draft.story.chapters[0].claims[0].citations = [draft.citations[0]];
    draft.specimens[0].scientificEvaluation.citations = [draft.citations[0]];
    draft.specimenCoordinateProvenance = [
      {
        specimenId: 'cm-9380',
        coordinateProvenance: {
          basis: 'pbdb_verified',
          sourceUrl:
            'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
          note: 'PBDB data1.2 record',
        },
      },
    ];

    const fetchImpl: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('paleobiodb.org/data1.2/specs/single.json')) {
        return new Response(
          JSON.stringify({
            records: [
              {
                oid: 'spm:101',
                cid: 'col:901',
                tna: 'Tyrannosaurus rex',
                oei: 'Maastrichtian',
                eag: 68,
                lag: 66,
                sfm: 'Hell Creek Formation',
                cc2: 'US',
                stp: 'Montana',
                lng: -106.5,
                lat: 47.5,
                ref: 'Osborn 1905',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('paleobiodb.org/classic/')) {
        throw new Error('Should not even fetch deprecated classic URL');
      }
      if (url.includes('api.openalex.org') || url.includes('ebi.ac.uk')) {
        return new Response(JSON.stringify({ results: [], resultList: { result: [] } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.includes('paleobiodb.org/data1.2/')) {
        return new Response(JSON.stringify({ records: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('', { status: 404 });
    };

    const bundle = await retrieveVerificationEvidence(draft, {
      cacheDir: verifyCacheDir,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      baseDelayMs: 1,
    });

    const data12Check = bundle.primaryUrlChecks.find((p) =>
      p.url.includes('data1.2/specs/single.json')
    );
    expect(data12Check?.resolved).toBe(true);
    expect(data12Check?.retrievedContentLevel).toBe('full_text');
    expect(data12Check?.accessStatus).toBe('open_access');
    expect(data12Check?.excerpt).toContain('PBDB Data1.2 JSON');
    expect(data12Check?.excerpt).toContain('Tyrannosaurus rex');
    expect(data12Check?.excerpt).toContain('Hell Creek Formation');

    const classicCheck = bundle.primaryUrlChecks.find((p) =>
      p.url.includes('paleobiodb.org/classic/')
    );
    expect(classicCheck?.resolved).toBe(false);
    expect(classicCheck?.errorReason).toContain('Deprecated legacy paleobiodb.org/classic/');
  });

  it('applies selectRelevantPassages up to 2800 chars for full_text in resolveDoiEntry and searchCounterEvidence', async () => {
    const verifyCacheDir = makeTempDir('verify-passages-');
    const draft = buildSampleDraft();
    draft.citations = [
      {
        label: 'OA Fulltext Paper',
        doi: '10.1000/oa-fulltext',
        url: 'https://doi.org/10.1000/oa-fulltext',
        year: 2022,
      },
    ];
    draft.summary.scientificEvaluation.citations = [draft.citations[0]];
    draft.story.chapters[0].claims[0].citations = [draft.citations[0]];
    draft.specimens[0].scientificEvaluation.citations = [draft.citations[0]];
    draft.specimenCoordinateProvenance = [];
    draft.specimens[0].localityPrecision = 'unmapped';
    draft.specimens[0].coordinatesLonLat = undefined;

    const filler = 'Background geological strata and sedimentology discussion. '.repeat(45);
    const targetPassage =
      'Tyrannosaurus rex skull dentition and bite force biomechanics demonstrate specialized feeding ecology in Hell Creek Formation.';
    const longJatsXml = `<article><front><article-meta><title-group><article-title>Cranial study</article-title></title-group></article-meta></front><body><p>${filler}</p><p>${targetPassage}</p><p>${filler}</p></body></article>`;

    const fetchImpl: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('api.crossref.org')) {
        return new Response(
          JSON.stringify({
            message: {
              title: ['Cranial study'],
              URL: 'https://journal.example.org/oa-fulltext',
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('api.openalex.org/works/https://doi.org/')) {
        return new Response(
          JSON.stringify({
            id: 'https://openalex.org/W900',
            title: 'Cranial study',
            publication_year: 2022,
            ids: { pmcid: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC999999' },
            open_access: { is_oa: true, oa_status: 'gold' },
            best_oa_location: { landing_page_url: 'https://journal.example.org/oa-fulltext' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('PMC999999/fullTextXML')) {
        return new Response(longJatsXml, {
          status: 200,
          headers: { 'content-type': 'application/xml' },
        });
      }
      if (url.includes('api.openalex.org/works?search=')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 'https://openalex.org/W901',
                title: 'Reassessment of Tyrannosaurus rex feeding biomechanics',
                doi: 'https://doi.org/10.1000/counter-fulltext',
                publication_year: 2023,
                ids: { pmcid: 'PMC888888' },
                open_access: { is_oa: true, oa_status: 'gold' },
                best_oa_location: { landing_page_url: 'https://journal.example.org/counter' },
                abstract_inverted_index: { Tyrannosaurus: [0], rex: [1], biomechanics: [2] },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('PMC888888/fullTextXML')) {
        return new Response(longJatsXml, {
          status: 200,
          headers: { 'content-type': 'application/xml' },
        });
      }
      if (url.includes('ebi.ac.uk/europepmc/webservices/rest/search')) {
        return new Response(JSON.stringify({ resultList: { result: [] } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ records: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const bundle = await retrieveVerificationEvidence(draft, {
      cacheDir: verifyCacheDir,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      baseDelayMs: 1,
    });

    expect(bundle.doiChecks[0]?.retrievedContentLevel).toBe('full_text');
    expect(bundle.doiChecks[0]?.excerpt).toContain('bite force biomechanics');
    expect(bundle.doiChecks[0]?.excerpt.length).toBeGreaterThan(1600);
    expect(bundle.doiChecks[0]?.excerpt.length).toBeLessThanOrEqual(2800);

    expect(bundle.counterEvidence[0]?.retrievedContentLevel).toBe('full_text');
    expect(bundle.counterEvidence[0]?.excerpt).toContain('bite force biomechanics');
    expect(bundle.counterEvidence[0]?.excerpt.length).toBeGreaterThan(1600);
  });

  it('executeFollowUpRequests deduplicates DOIs, strips PBDB annotations, checks 3 hits, enriches OA JATS/HTML, and logs provider errors', async () => {
    const verifyCacheDir = makeTempDir('verify-followup-up-');
    const capturedQueries: string[] = [];

    const fetchImpl: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('api.openalex.org/works?search=')) {
        const parsed = new URL(url);
        capturedQueries.push(parsed.searchParams.get('search') ?? '');
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 'W1',
                title: 'First hit (already checked DOI)',
                doi: 'https://doi.org/10.1000/already-checked',
                open_access: { is_oa: true },
              },
              {
                id: 'W2',
                title: 'Second hit with JATS',
                doi: 'https://doi.org/10.1000/new-jats',
                ids: { pmcid: 'PMC777777' },
                open_access: { is_oa: true },
                best_oa_location: { landing_page_url: 'https://journal.example.org/new-jats' },
              },
              {
                id: 'W3',
                title: 'Third hit with OA URL',
                doi: 'https://doi.org/10.1000/new-oa-3',
                open_access: { is_oa: true },
                best_oa_location: {
                  landing_page_url: 'https://journal.example.org/new-oa-3',
                  pdf_url: 'https://journal.example.org/new-oa-3.html',
                },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('PMC777777/fullTextXML')) {
        return new Response(
          `<article><body><p>${'Tyrannosaurus rex CM 9380 holotype cranial anatomy and dentition. '.repeat(20)}</p></body></article>`,
          { status: 200, headers: { 'content-type': 'application/xml' } }
        );
      }
      if (url.includes('journal.example.org/new-oa-3.html')) {
        return new Response(
          `<html><body><p>${'Tyrannosaurus rex third hit full text osteology. '.repeat(45)}</p></body></html>`,
          { status: 200, headers: { 'content-type': 'text/html' } }
        );
      }
      if (url.includes('ebi.ac.uk/europepmc/webservices/rest/search')) {
        return new Response('Upstream error', { status: 500, statusText: 'Internal Server Error' });
      }
      return new Response('', { status: 404 });
    };

    const res = await executeFollowUpRequests(
      [
        {
          kind: 'check_doi',
          target: '10.1000/already-checked',
          reason: 'Duplicate DOI should be skipped before slot allocation.',
        },
        {
          kind: 'verify_specimen',
          target: 'CM 9380 / PBDB spm:101',
          reason: 'Verify holotype specimen.',
        },
      ],
      {
        cacheDir: verifyCacheDir,
        fetchImpl,
        lookupImpl: publicDnsLookup,
        baseDelayMs: 1,
        maxRetries: 0,
        binomialName: 'Tyrannosaurus rex',
        existingDois: ['10.1000/already-checked'],
      }
    );

    expect(res.executedCount).toBe(1);
    expect(capturedQueries[0]).toBe('Tyrannosaurus rex CM 9380');
    expect(capturedQueries[0]).not.toContain('"');
    expect(capturedQueries[0]).not.toContain('PBDB');
    // 3rd hit processed (not sliced at 2), duplicate DOI skipped
    expect(res.sources.some((s) => s.doi === '10.1000/new-jats')).toBe(true);
    expect(res.sources.some((s) => s.doi === '10.1000/new-oa-3')).toBe(true);
    expect(res.sources.some((s) => s.doi === '10.1000/already-checked')).toBe(false);
    expect(res.sources.find((s) => s.doi === '10.1000/new-jats')?.retrievedContentLevel).toBe('full_text');
    expect(res.sources.find((s) => s.doi === '10.1000/new-oa-3')?.retrievedContentLevel).toBe('full_text');
    // EuropePMC error recorded in notes instead of silent suppression
    expect(res.notes.some((n) => n.includes('Europe PMC'))).toBe(true);
    expect(res.notes.some((n) => n.includes('Skipped duplicate'))).toBe(true);
  });

  it('enforces media taxonomicScope rules and distinguishes transient access failures from fabricated provenance', () => {
    const draft = buildSampleDraft();
    draft.summary.silhouetteMediaId = 'genus-sil';
    const mediaAssets: MediaAssetRecord[] = [
      ...buildValidMediaAssets(),
      {
        id: 'genus-sil',
        kind: 'silhouette',
        src: 'https://upload.wikimedia.org/wikipedia/commons/sil.svg',
        alt: { en: 'Representative Tyrannosaurus genus silhouette.' },
        caption: { en: 'Genus-level representative silhouette.' },
        isConceptIllustration: false,
        legalRights: {
          license: 'CC0 1.0',
          licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
          creator: 'PhyloPic contributor',
          attributionRequired: false,
          attributionText: { en: 'PhyloPic contributor' },
          derivativesPermitted: true,
          sourceUrl: 'https://phylopic.org/1',
        },
        scientificEvaluation: {
          status: 'inferred',
          verificationState: 'verified',
          evidenceBasis: { en: 'Representative genus-level silhouette.' },
          citations: [{ label: 'PhyloPic', url: 'https://phylopic.org/1' }],
        },
      },
    ];

    const grounded = [
      'https://doi.org/10.1038/trex-1905',
      'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
    ];

    // 1. Valid genus-level silhouette passes when status !== observed and scope disclosed
    const okSil = runProvenanceGate(draft, {
      mediaAssets,
      mediaCandidates: [
        { id: 'trex-hero', taxonomicScope: 'species' },
        { id: 'genus-sil', taxonomicScope: 'genus' },
      ],
      groundedSourceUrls: grounded,
    });
    expect(okSil.passed).toBe(true);

    // 2. Reject genus-level heroMediaId and genus-level observed asset
    const badHero = runProvenanceGate(draft, {
      mediaAssets: mediaAssets.map((a) =>
        a.id === 'genus-sil'
          ? { ...a, scientificEvaluation: { ...a.scientificEvaluation, status: 'observed' } }
          : a
      ),
      mediaCandidates: [
        { id: 'trex-hero', taxonomicScope: 'genus' },
        { id: 'genus-sil', taxonomicScope: 'genus' },
      ],
      groundedSourceUrls: grounded,
    });
    expect(badHero.passed).toBe(false);
    expect(badHero.crossReferenceErrors).toBeGreaterThanOrEqual(2);
    expect(badHero.licenseErrors).toBe(0);
    expect(badHero.blockingIssues.some(issue => issue.includes('Genus-level media asset'))).toBe(true);

    // 3. Distinguish transient HTTP 429/503/timeout from 404/invalid URLs
    const transientGate = runProvenanceGate(draft, {
      mediaAssets,
      groundedSourceUrls: grounded,
      evidence: {
        speciesSlug: 'tyrannosaurus-rex',
        binomialName: 'Tyrannosaurus rex',
        targetSnapshotId: 'maastrichtian-70ma',
        cacheDir: '/tmp/verify',
        retrievedAt: new Date().toISOString(),
        counterEvidenceQuery: 'q',
        pbdb: null,
        doiChecks: [],
        primaryUrlChecks: [
          {
            url: 'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
            finalUrl:
              'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
            resolved: false,
            status: 503,
            oaStatus: 'unknown',
            accessStatus: 'metadata_only',
            retrievedContentLevel: 'metadata_only',
            pdfExtractionStatus: 'not_applicable',
            contentSha256: null,
            extractedCharCount: 0,
            excerpt: '',
            sourceId: 'pbdb-spec',
            errorReason: 'HTTP 503 Service Unavailable',
          },
        ],
        counterEvidence: [],
        groundedSourceUrls: grounded,
        sourcesManifest: {
          schemaVersion: 1,
          speciesSlug: 'tyrannosaurus-rex',
          generatedAt: new Date().toISOString(),
          sources: [],
        },
        sourcesManifestDigest: '0'.repeat(64),
        evidenceBlocks: [],
        notes: [],
      },
    });
    expect(transientGate.passed).toBe(false);
    expect(transientGate.transientAccessErrors).toBe(1);
    expect(transientGate.ungroundedCitations).toBe(0);
    expect(transientGate.transientAccessFailures[0]).toContain('transient_access_failure');
  });

  it('collectPbdbGroundedUrls emits PBDB data1.2 single.json URLs and zero /classic/ URLs', () => {
    const urls = collectPbdbGroundedUrls({
      speciesSlug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      targetSnapshotId: 'maastrichtian-70ma',
      taxonId: '54833',
      specimenLeads: [
        {
          specimenId: '101',
          catalogNumber: 'CM 9380',
          sourceUrl: 'https://paleobiodb.org/data1.2/specs/single.json?id=101',
        },
      ],
      occurrenceLeads: [
        {
          occurrenceId: '202',
          collectionId: '303',
          locality: 'Hell Creek',
        },
      ],
      collections: [
        {
          collectionId: '404',
          name: 'Hell Creek Coll',
        },
      ],
      notes: [],
    } as unknown as Parameters<typeof collectPbdbGroundedUrls>[0]);

    expect(urls).toContain(
      'https://paleobiodb.org/data1.2/occs/single.json?id=202&show=coords,loc,strat,ages,ref'
    );
    expect(urls).toContain(
      'https://paleobiodb.org/data1.2/colls/single.json?id=303&show=loc,paleoloc,strat,ages,ref'
    );
    expect(urls).toContain(
      'https://paleobiodb.org/data1.2/colls/single.json?id=404&show=loc,paleoloc,strat,ages,ref'
    );
    expect(urls.every((u) => !u.includes('/classic/'))).toBe(true);
  });
});

describe('Phase 5B Packet 6A: media classification gate, citation attribution gate, and verify round checkpoints', () => {
  it('blocks legacy Wikimedia reconstructions stored as observed fossil photos', () => {
    const gate = runProvenanceGate(buildSampleDraft(), {
      mediaAssets: [{
        ...buildValidMediaAssets()[0]!,
        alt: { en: 'File:Ankylosaurus_magniventris_reconstruction.png' },
      }],
      resolvedDois: ['10.1038/trex-1905'],
    });
    expect(gate.blockingIssues.some(issue => issue.includes('reconstruction metadata'))).toBe(true);
  });

  it('rejects observed status on paleoart, silhouette, and skeletal_diagram media assets', () => {
    const draft = buildSampleDraft();
    const baseMedia = buildValidMediaAssets()[0]!;

    for (const kind of ['paleoart', 'silhouette', 'skeletal_diagram'] as const) {
      const gate = runProvenanceGate(draft, {
        mediaAssets: [
          {
            ...baseMedia,
            kind,
            isConceptIllustration: kind === 'paleoart',
            scientificEvaluation: {
              ...baseMedia.scientificEvaluation,
              status: 'observed',
              verificationState: 'provisional',
            },
          },
        ],
        resolvedDois: ['10.1038/trex-1905'],
        groundedSourceUrls: [
          'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
        ],
      });
      expect(gate.passed).toBe(false);
      expect(gate.licenseErrors).toBe(0);
      expect(
        gate.blockingIssues.some((issue) => issue.includes(`kind="${kind}"`))
      ).toBe(true);
    }
  });

  it('does not attribute shared URL aliases or generic searches to a single work', () => {
    const url = 'https://journal.example.org/volume';
    const smith = { doi: '10.1000/smith', url, authors: ['Smith'], year: 2021 };
    const brown = { doi: '10.1000/brown', url: url + '/', authors: ['Brown'], year: 2022 };
    const incomplete = { ...brown, authors: undefined };
    expect(citationLookup(undefined, [smith, incomplete])({ url })).toBeUndefined();
    expect(citationLookup(undefined, [incomplete, smith])({ url })).toBeUndefined();
    const lookup = citationLookup(undefined, [smith, brown, smith]);
    expect(lookup({ url })).toBeUndefined();
    expect(lookup(brown)).toEqual({ label: 'Brown, 2022', year: 2022 });
    const search = 'https://europepmc.org/search?query=osteology';
    expect(citationLookup(undefined, [{ ...smith, url: search }])({ url: search })).toBeUndefined();
  });

  it('preserves structured Europe PMC follow-up attribution for revision and verification', async () => {
    const result = await executeFollowUpRequests(
      [{ kind: 'search_source', target: 'osteology', reason: 'Find primary evidence.' }],
      {
        cacheDir: makeTempDir('evofera-verify-epmc-'),
        maxRetries: 0,
        fetchImpl: async (input) => String(input).includes('europepmc')
          ? Response.json({ resultList: { result: [{
              title: 'Osteology', pubYear: '2022', doi: '10.1000/brown',
              authorList: { author: [{ lastName: 'Brown' }] },
            }] } })
          : Response.json({ results: [] }),
      }
    );
    expect(result.sources[0]).toMatchObject({
      authors: ['Brown'], year: 2022, citationLabel: 'Brown, 2022',
    });
    expect(result.evidenceBlocks[0]).toContain('Brown, 2022');
  });

  it('rejects citation attribution mismatch against authoritative evidence authors/year', () => {
    const draft = buildSampleDraft({
      citations: [
        {
          label: 'Arbour et al., 2018',
          url: 'https://doi.org/10.7717/peerj.5016',
          doi: '10.7717/peerj.5016',
          year: 2018,
        },
      ],
    });
    draft.summary.scientificEvaluation.citations = [
      {
        label: 'Arbour et al., 2018',
        url: 'https://doi.org/10.7717/peerj.5016',
      },
    ];
    draft.story.chapters[0]!.claims[0]!.citations = [
      {
        label: 'Arbour et al., 2018',
        url: 'https://doi.org/10.7717/peerj.5016',
      },
    ];
    draft.specimens[0]!.scientificEvaluation.citations = [
      {
        label: 'Arbour et al., 2018',
        url: 'https://doi.org/10.7717/peerj.5016',
      },
    ];

    const gate = runProvenanceGate(draft, {
      mediaAssets: buildValidMediaAssets(),
      groundedSourceUrls: [
        'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
      ],
      evidence: {
        speciesSlug: 'tyrannosaurus-rex',
        binomialName: 'Tyrannosaurus rex',
        targetSnapshotId: 'maastrichtian-70ma',
        cacheDir: makeTempDir('evofera-verify-attr-'),
        retrievedAt: new Date().toISOString(),
        counterEvidenceQuery: '"Tyrannosaurus rex"',
        pbdb: null,
        doiChecks: [
          {
            doi: '10.7717/peerj.5016',
            validFormat: true,
            crossrefFound: true,
            openalexFound: true,
            title: 'Ankylosaurid cranial osteology',
            year: 2018,
            journal: 'PeerJ',
            authors: ['Wiersma', 'Irmis'],
            citationLabel: 'Wiersma and Irmis, 2018',
            resolvedUrl: 'https://peerj.com/articles/5016/',
            oaStatus: 'open',
            accessStatus: 'open_access',
            retrievedContentLevel: 'full_text',
            pdfExtractionStatus: 'not_applicable',
            contentSha256: 'a'.repeat(64),
            extractedCharCount: 1200,
            excerpt: 'Detailed description.',
            sourceId: 'doi-10-7717-peerj-5016',
          },
        ],
        primaryUrlChecks: [],
        counterEvidence: [],
        groundedSourceUrls: [
          'https://doi.org/10.7717/peerj.5016',
          'https://peerj.com/articles/5016/',
        ],
        sourcesManifest: {
          schemaVersion: 1,
          speciesSlug: 'tyrannosaurus-rex',
          generatedAt: new Date().toISOString(),
          sources: [
            {
              id: 'doi-10-7717-peerj-5016',
              title: 'Ankylosaurid cranial osteology',
              url: 'https://peerj.com/articles/5016/',
              doi: '10.7717/peerj.5016',
              year: 2018,
              authors: ['Wiersma', 'Irmis'],
              citationLabel: 'Wiersma and Irmis, 2018',
              oaStatus: 'open',
              accessStatus: 'open_access',
              retrievedContentLevel: 'full_text',
              pdfExtractionStatus: 'not_applicable',
              contentSha256: 'a'.repeat(64),
              extractedCharCount: 1200,
              cacheRelativePath: null,
              retrievedAt: new Date().toISOString(),
            },
          ],
        },
        sourcesManifestDigest: 'b'.repeat(64),
        evidenceBlocks: [],
        notes: [],
      },
    });

    expect(gate.passed).toBe(false);
    expect(gate.ungroundedCitations).toBeGreaterThanOrEqual(1);
    expect(
      gate.blockingIssues.some((issue) => issue.includes('Wiersma and Irmis, 2018'))
    ).toBe(true);
  });

  it('rejects map_layer media assets claiming observed status', () => {
    const draft = buildSampleDraft();
    const mapAsset: MediaAssetRecord = {
      ...buildValidMediaAssets()[0]!,
      id: 'trex-hero',
      kind: 'map_layer',
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'provisional',
        evidenceBasis: { en: 'Range map incorrectly marked observed.' },
        citations: [
          {
            label: 'Osborn 1905',
            url: 'https://doi.org/10.1038/trex-1905',
          },
        ],
      },
    };

    const gate = runProvenanceGate(draft, {
      mediaAssets: [mapAsset],
      groundedSourceUrls: [
        'https://doi.org/10.1038/trex-1905',
        'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
      ],
    });

    expect(gate.passed).toBe(false);
    expect(
      gate.blockingIssues.some(
        (issue) => issue.includes('map_layer') && issue.includes('observed')
      )
    ).toBe(true);
  });

  it('accepts full bibliographic APA citation labels matching authoritative author/year while still rejecting mismatches', () => {
    const cases: Array<{
      label: string;
      doi: string;
      authors: string[];
      year: number;
      expectedPass: boolean;
    }> = [
      {
        label:
          'Carr, T. D. (2020). A high-resolution growth series of Tyrannosaurus rex obtained from multiple lines of evidence. PeerJ, 8, e9192.',
        doi: '10.7717/peerj.9192',
        authors: ['Carr'],
        year: 2020,
        expectedPass: true,
      },
      {
        label:
          'Bates, K. T., & Falkingham, P. L. (2012). Estimating maximum bite performance in Tyrannosaurus rex using multi-body dynamics. Biology Letters, 8(4), 660–664.',
        doi: '10.1098/rsbl.2012.0056',
        authors: ['Bates', 'Falkingham'],
        year: 2012,
        expectedPass: true,
      },
      {
        label:
          'Erickson, G. M., Van Kirk, S. D., Su, J., Levenston, M. E., Caler, W. E., & Carter, D. R. (1996). Bite-force estimation for Tyrannosaurus rex from tooth-marked bones. Nature, 382, 706–708.',
        doi: '10.1038/382706a0',
        authors: ['Erickson', 'Van Kirk', 'Su'],
        year: 1996,
        expectedPass: true,
      },
      {
        label:
          'Erickson, G. M., et al. (1996). Bite-force estimation for Tyrannosaurus rex from tooth-marked bones. Nature, 382, 706–708.',
        doi: '10.1038/382706a0',
        authors: ['Erickson', 'Van Kirk', 'Su'],
        year: 1996,
        expectedPass: true,
      },
      {
        label:
          'DePalma, R. A., Burnham, D. A., Martin, L. D., Rothschild, B. M., & Larson, P. L. (2013). Physical evidence of predatory behavior in Tyrannosaurus rex. PNAS, 110(31), 12560–12564.',
        doi: '10.1073/pnas.1216534110',
        authors: ['DePalma', 'Burnham', 'Martin'],
        year: 2013,
        expectedPass: true,
      },
      {
        label:
          'Brochu, C. A. (2003). Osteology of Tyrannosaurus rex. Journal of Vertebrate Paleontology, 22(sup4), 1–138.',
        doi: '10.1080/02724634.2003.10010947',
        authors: ['Brochu'],
        year: 2003,
        expectedPass: true,
      },
      {
        label: 'Smith, T. D. (2020). Wrong first author. PeerJ, 8, e9192.',
        doi: '10.7717/peerj.9192',
        authors: ['Carr'],
        year: 2020,
        expectedPass: false,
      },
      {
        label: 'Carr, T. D. (2021). Wrong year. PeerJ, 8, e9192.',
        doi: '10.7717/peerj.9192',
        authors: ['Carr'],
        year: 2020,
        expectedPass: false,
      },
      {
        label: 'Bates, K. T., & Smith, P. L. (2012). Wrong second author. Biology Letters.',
        doi: '10.1098/rsbl.2012.0056',
        authors: ['Bates', 'Falkingham'],
        year: 2012,
        expectedPass: false,
      },
      {
        label: 'Carr, T. D., & Smith, A. (2020). Extra author on single-author paper. PeerJ.',
        doi: '10.7717/peerj.9192',
        authors: ['Carr'],
        year: 2020,
        expectedPass: false,
      },
      {
        label: 'Erickson, G. M., & Van Kirk, S. D. (1996). Missing third author. Nature.',
        doi: '10.1038/382706a0',
        authors: ['Erickson', 'Van Kirk', 'Su'],
        year: 1996,
        expectedPass: false,
      },
      {
        label: "D'Anastasio et al., 2022",
        doi: '10.1038/s41598-022-08033-2',
        authors: ['D’Anastasio', 'Cilli', 'Bacchia'],
        year: 2022,
        expectedPass: true,
      },
      {
        label:
          'Maiorino et al., 2013. Is Torosaurus Triceratops? Geometric Morphometric Evidence of Late Maastrichtian Ceratopsid Dinosaurs.',
        doi: '10.1371/journal.pone.0081608',
        authors: ['Maiorino', 'Farke', 'Kotsakis'],
        year: 2013,
        expectedPass: true,
      },
      {
        label:
          'Maiorino et al., 2014. Wrong year without parentheses.',
        doi: '10.1371/journal.pone.0081608',
        authors: ['Maiorino', 'Farke', 'Kotsakis'],
        year: 2013,
        expectedPass: false,
      },
      {
        label:
          'Smith et al., 2013. Wrong author without parentheses.',
        doi: '10.1371/journal.pone.0081608',
        authors: ['Maiorino', 'Farke', 'Kotsakis'],
        year: 2013,
        expectedPass: false,
      },
    ];

    for (const c of cases) {
      const url = `https://doi.org/${c.doi}`;
      const draft = buildSampleDraft({
        citations: [{ label: c.label, url, doi: c.doi, year: c.year }],
      });
      draft.summary.scientificEvaluation.citations = [{ label: c.label, url }];
      draft.story.chapters[0]!.claims[0]!.citations = [{ label: c.label, url }];
      draft.specimens[0]!.scientificEvaluation.citations = [{ label: c.label, url }];

      const gate = runProvenanceGate(draft, {
        mediaAssets: buildValidMediaAssets(),
        groundedSourceUrls: [
          'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
        ],
        evidence: {
          speciesSlug: 'tyrannosaurus-rex',
          binomialName: 'Tyrannosaurus rex',
          targetSnapshotId: 'maastrichtian-70ma',
          cacheDir: makeTempDir('evofera-verify-apa-'),
          retrievedAt: new Date().toISOString(),
          counterEvidenceQuery: '"Tyrannosaurus rex"',
          pbdb: null,
          doiChecks: [
            {
              doi: c.doi,
              validFormat: true,
              crossrefFound: true,
              openalexFound: true,
              title: 'Authoritative Source',
              year: c.year,
              journal: 'Journal',
              authors: c.authors,
              resolvedUrl: url,
              oaStatus: 'open',
              accessStatus: 'open_access',
              retrievedContentLevel: 'abstract',
              pdfExtractionStatus: 'not_applicable',
              contentSha256: 'a'.repeat(64),
              extractedCharCount: 500,
              excerpt: 'Excerpt.',
              sourceId: 'src-test',
            },
          ],
          primaryUrlChecks: [],
          counterEvidence: [],
          groundedSourceUrls: [url],
          sourcesManifest: {
            schemaVersion: 1,
            speciesSlug: 'tyrannosaurus-rex',
            generatedAt: new Date().toISOString(),
            sources: [],
          },
          sourcesManifestDigest: 'b'.repeat(64),
          evidenceBlocks: [],
          notes: [],
        },
      });

      expect(gate.ungroundedCitations === 0, `${c.label} (expected pass=${c.expectedPass})`).toBe(
        c.expectedPass
      );
    }
  });

  it('uses a 420s default verify stage timeout and honors EVOFERA_VERIFY_TIMEOUT_MS', () => {
    expect(DEFAULT_STAGE_TIMEOUTS_MS.verify).toBe(420_000);
    expect(
      resolvePipelineConfig({ env: { EVOFERA_VERIFY_TIMEOUT_MS: '540000' } }).stageTimeoutsMs
        .verify
    ).toBe(540_000);
    expect(
      resolvePipelineConfig({ env: { EVOFERA_VERIFY_TIMEOUT_MS: '0' } }).stageTimeoutsMs.verify
    ).toBe(420_000);
  });

  it('includes Evofera discrete 5 Ma slice-pairing policy in buildVerificationPrompt', () => {
    const draft = buildSampleDraft();
    const prompt = buildVerificationPrompt(draft, {
      speciesSlug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      targetSnapshotId: 'maastrichtian-70ma',
      cacheDir: makeTempDir('evofera-verify-slice-'),
      retrievedAt: new Date().toISOString(),
      counterEvidenceQuery: '"Tyrannosaurus rex"',
      pbdb: null,
      doiChecks: [],
      primaryUrlChecks: [],
      counterEvidence: [],
      groundedSourceUrls: [],
      sourcesManifest: {
        schemaVersion: 1,
        speciesSlug: 'tyrannosaurus-rex',
        generatedAt: new Date().toISOString(),
        sources: [],
      },
      sourcesManifestDigest: 'b'.repeat(64),
      evidenceBlocks: [],
      notes: [],
    });

    expect(prompt).toContain('Snapshot-pairing policy');
    expect(prompt).toContain('[68, 66]');
    expect(prompt).toContain('plateModelAgeMa=70');
  });

  it('allows HTTP 403 landing URLs only when backed by a resolved DOI or ingested authoritative dossier source', () => {
    const baseGrounded = [
      'https://doi.org/10.1038/trex-1905',
      'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
    ];
    const baseEvidence = (
      primaryUrl: string,
      finalUrl: string,
      doiChecks: Array<{
        doi: string;
        validFormat: boolean;
        crossrefFound: boolean;
        openalexFound: boolean;
        title: string | null;
        year: number | null;
        journal: string | null;
        resolvedUrl: string | null;
        oaStatus: 'open' | 'closed' | 'unknown';
        accessStatus: 'open_access' | 'abstract_only' | 'metadata_only' | 'paywalled' | 'unresolvable';
        retrievedContentLevel: 'full_text' | 'abstract' | 'metadata_only';
        pdfExtractionStatus: 'not_applicable' | 'extracted_full_text' | 'partially_extracted' | 'fetch_blocked_or_paywalled';
        contentSha256: string | null;
        extractedCharCount: number;
        excerpt: string;
        sourceId: string;
      }> = []
    ) => ({
      speciesSlug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      targetSnapshotId: 'maastrichtian-70ma',
      cacheDir: '/tmp/verify',
      retrievedAt: new Date().toISOString(),
      counterEvidenceQuery: 'q',
      pbdb: null,
      doiChecks,
      primaryUrlChecks: [
        {
          url: primaryUrl,
          finalUrl,
          resolved: false,
          status: 403,
          oaStatus: 'closed' as const,
          accessStatus: 'paywalled' as const,
          retrievedContentLevel: 'metadata_only' as const,
          pdfExtractionStatus: 'fetch_blocked_or_paywalled' as const,
          contentSha256: null,
          extractedCharCount: 0,
          excerpt: 'HTTP 403 Forbidden',
          sourceId: 'blocked-src',
          errorReason: 'HTTP 403 Forbidden',
        },
      ],
      counterEvidence: [],
      groundedSourceUrls: baseGrounded,
      sourcesManifest: {
        schemaVersion: 1 as const,
        speciesSlug: 'tyrannosaurus-rex',
        generatedAt: new Date().toISOString(),
        sources: [],
      },
      sourcesManifestDigest: '0'.repeat(64),
      evidenceBlocks: [],
      notes: [],
    });

    // 1. Resolved DOI overrides 403 on landing page URL
    const draftDoi = buildSampleDraft();
    draftDoi.citations = [
      {
        label: 'Test Author, 2024',
        url: 'https://europepmc.org/article/PMC/PMC123456',
        doi: '10.1000/test-doi',
        year: 2024,
      },
    ];
    const doiResult = runProvenanceGate(draftDoi, {
      groundedSourceUrls: baseGrounded,
      evidence: baseEvidence(
        'https://europepmc.org/article/PMC/PMC123456',
        'https://europepmc.org/article/PMC/PMC123456',
        [
          {
            doi: '10.1000/test-doi',
            validFormat: true,
            crossrefFound: true,
            openalexFound: false,
            title: 'Test paper',
            year: 2024,
            journal: 'Test J',
            resolvedUrl: 'https://doi.org/10.1000/test-doi',
            oaStatus: 'open',
            accessStatus: 'open_access',
            retrievedContentLevel: 'full_text',
            pdfExtractionStatus: 'not_applicable',
            contentSha256: null,
            extractedCharCount: 1000,
            excerpt: 'text',
            sourceId: 'doi-src',
          },
        ]
      ),
    });
    expect(doiResult.passed).toBe(true);
    expect(doiResult.notes?.some((n) => n.includes('[access_blocked_doi_resolved]'))).toBe(true);

    // 2. DOI-less https:// handle backed by ingested OpenAlex abstract source (http://) passes
    const draftDossier = buildSampleDraft();
    draftDossier.citations = [
      {
        label: 'Fanti, 2009',
        url: 'https://hdl.handle.net/11585/85718',
        year: 2009,
      },
    ];
    const dossierResult = runProvenanceGate(draftDossier, {
      groundedSourceUrls: baseGrounded,
      evidence: baseEvidence(
        'https://hdl.handle.net/11585/85718',
        'https://cris.unibo.it/handle/11585/85718'
      ),
      dossierSources: [
        {
          url: 'http://hdl.handle.net/11585/85718',
          provider: 'openalex',
          retrievedContentLevel: 'abstract',
          extractedCharCount: 1581,
        },
      ],
    });
    expect(dossierResult.passed).toBe(true);
    expect(dossierResult.notes?.some((n) => n.includes('[access_blocked_dossier_backed]'))).toBe(
      true
    );

    // 3. Unbacked 403 URL with neither resolved DOI nor dossier backing still hard-fails
    const unbackedResult = runProvenanceGate(draftDossier, {
      groundedSourceUrls: baseGrounded,
      evidence: baseEvidence(
        'https://hdl.handle.net/11585/85718',
        'https://cris.unibo.it/handle/11585/85718'
      ),
      dossierSources: [],
    });
    expect(unbackedResult.passed).toBe(false);
    expect(unbackedResult.ungroundedCitations).toBe(1);
  });

  it('rejects bot-gated mirror hosts (researchgate.net / academia.edu) without a resolved DOI and treats Commons credit wording as non-blocking in verifier prompt', () => {
    const baseGrounded = [
      'https://doi.org/10.1038/trex-1905',
      'https://paleobiodb.org/data1.2/specs/single.json?id=101&show=coords,loc,strat,ages,ref,attr',
    ];
    const rgDraft = buildSampleDraft();
    rgDraft.citations = [
      {
        label: 'Inabinett, 2018',
        url: 'https://www.researchgate.net/publication/324230291_Dryosaurus_altus',
        year: 2018,
      },
    ];
    const blocked = runProvenanceGate(rgDraft, { groundedSourceUrls: baseGrounded });
    expect(blocked.passed).toBe(false);
    expect(blocked.ungroundedCitations).toBe(1);
    expect(blocked.blockingIssues.some((i) => i.includes('bot-gated mirror host'))).toBe(true);

    const rgWithDoi = buildSampleDraft();
    rgWithDoi.citations = [
      {
        label: 'Inabinett, 2018',
        url: 'https://www.researchgate.net/publication/324230291_Dryosaurus_altus',
        doi: '10.1000/dryosaurus-2018',
        year: 2018,
      },
    ];
    const allowedWithDoi = runProvenanceGate(rgWithDoi, {
      groundedSourceUrls: baseGrounded,
      resolvedDois: ['10.1000/dryosaurus-2018'],
    });
    expect(allowedWithDoi.passed).toBe(true);

    const prompt = buildVerificationPrompt(buildSampleDraft(), {
      speciesSlug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      targetSnapshotId: 'maastrichtian-70ma',
      cacheDir: '/tmp/verify',
      retrievedAt: new Date().toISOString(),
      counterEvidenceQuery: 'test',
      pbdb: null,
      doiChecks: [],
      primaryUrlChecks: [],
      counterEvidence: [],
      groundedSourceUrls: baseGrounded,
      evidenceBlocks: [],
      notes: [],
      sourcesManifest: {
        schemaVersion: 1,
        speciesSlug: 'tyrannosaurus-rex',
        generatedAt: new Date().toISOString(),
        sources: [],
      },
      sourcesManifestDigest: 'a'.repeat(64),
    });
    expect(prompt).toContain('non-blocking caveat');
    expect(prompt).toContain('npm run research:artwork');
    expect(prompt).toContain('disallowed licenses');
  });
});
