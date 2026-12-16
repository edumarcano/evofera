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
import { runProvenanceGate } from '../../../scripts/research/verify/provenance-gate';
import {
  assertIsolatedVerifyCacheDir,
  executeFollowUpRequests,
  retrieveVerificationEvidence,
} from '../../../scripts/research/verify/retrieve';
import { verifySpeciesDraft } from '../../../scripts/research/verify/verifier';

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
        evidenceBasis: 'Multiple articulated cranial and postcranial specimens.',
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
          evidenceBasis: 'Holotype specimen cataloged in PBDB.',
          citations: [
            {
              label: 'PBDB specimen 101',
              url: 'https://paleobiodb.org/classic/displaySpecimen?specimen_no=101',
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
          sourceUrl: 'https://paleobiodb.org/classic/displaySpecimen?specimen_no=101',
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
        url: 'https://paleobiodb.org/classic/displaySpecimen?specimen_no=101',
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
        attributionText: 'Museum Photographer (CC BY 4.0)',
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'verified',
        evidenceBasis: 'Photographed cataloged skull.',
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

    if (url.includes('paleobiodb.org/classic/displaySpecimen')) {
      return new Response(
        '<html><body><h1>PBDB Specimen 101 CM 9380 Hell Creek Formation Montana</h1></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } }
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
          evidenceBasis: 'Placeholder claiming observed.',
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
    expect(result.licenseErrors).toBeGreaterThanOrEqual(4);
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
        'https://paleobiodb.org/classic/displaySpecimen?specimen_no=101',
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

    const result = await verifySpeciesDraft(
      { draft, mediaAssets, runId: 'run-pass-1' },
      {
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
    expect(result.telemetry).toHaveLength(2);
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
});
