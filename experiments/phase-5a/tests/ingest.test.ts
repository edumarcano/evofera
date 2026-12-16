import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSeedDossier } from '../ingest/dossier';
import {
  fetchOpenAlexWorks,
  searchPhylopicImages,
  searchWikimediaCommons,
} from '../ingest/sources';
import { SeedDossierSchema } from '../schemas';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  vi.unstubAllGlobals();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      ...headers,
    },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'application/xml' },
  });
}

describe('Phase 5A Packet 2A ingest sources & dossier', () => {
  it('uses disk cache on repeat calls and redacts OPENALEX_API_KEY from cache and errors', async () => {
    const cacheDir = makeTempDir('evofera-ingest-cache-');
    const secretKey = 'super-secret-openalex-key-999';
    const seenUrls: string[] = [];

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      seenUrls.push(url);
      return jsonResponse({
        results: [
          {
            id: 'https://openalex.org/W100',
            title: 'Carnotaurus sastrei cranial anatomy',
            doi: 'https://doi.org/10.1000/carno.1',
            publication_year: 2021,
            open_access: { is_oa: false, oa_status: 'closed' },
            abstract_inverted_index: { Cranial: [0], anatomy: [1], study: [2] },
          },
        ],
      });
    };

    const first = await fetchOpenAlexWorks('Carnotaurus sastrei', {
      cacheDir,
      apiKey: secretKey,
      fetchImpl: mockFetch,
    });
    expect(first).toHaveLength(1);
    expect(seenUrls).toHaveLength(1);
    expect(seenUrls[0]).toContain(`api_key=${secretKey}`);

    // Second call should hit disk cache without calling fetch
    const second = await fetchOpenAlexWorks('Carnotaurus sastrei', {
      cacheDir,
      apiKey: secretKey,
      fetchImpl: mockFetch,
    });
    expect(second).toHaveLength(1);
    expect(seenUrls).toHaveLength(1);

    // Verify secret is absent from cache filenames and contents
    const openalexCacheDir = path.join(cacheDir, 'openalex');
    const files = fs.readdirSync(openalexCacheDir);
    expect(files).toHaveLength(1);
    expect(files[0]).not.toContain(secretKey);
    const cachedRaw = fs.readFileSync(path.join(openalexCacheDir, files[0]), 'utf8');
    expect(cachedRaw).not.toContain(secretKey);

    // Verify secret is redacted from thrown errors on HTTP failure
    const failingFetch: typeof fetch = async () => jsonResponse({ error: 'forbidden' }, 403);
    await expect(
      fetchOpenAlexWorks('Triceratops horridus', {
        cacheDir,
        useCache: false,
        apiKey: secretKey,
        fetchImpl: failingFetch,
      })
    ).rejects.toSatisfy((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      return msg.includes('HTTP 403') && !msg.includes(secretKey);
    });
  });

  it('retries with exponential backoff on 429 and 5xx responses', async () => {
    const cacheDir = makeTempDir('evofera-ingest-retry-');
    const delays: number[] = [];
    let attempt = 0;

    const mockFetch: typeof fetch = async () => {
      attempt += 1;
      if (attempt === 1) return jsonResponse({ error: 'rate limited' }, 429);
      if (attempt === 2) return jsonResponse({ error: 'upstream error' }, 503);
      return jsonResponse({
        results: [
          {
            id: 'https://openalex.org/W200',
            title: 'Retry succeeded work',
            doi: '10.1000/retry.2',
            publication_year: 2022,
            open_access: { is_oa: false, oa_status: 'closed' },
            abstract_inverted_index: { Valid: [0], abstract: [1] },
          },
        ],
      });
    };

    const works = await fetchOpenAlexWorks('Baryonyx walkeri', {
      cacheDir,
      baseDelayMs: 10,
      maxRetries: 3,
      fetchImpl: mockFetch,
      sleepImpl: async (ms) => {
        delays.push(ms);
      },
    });

    expect(attempt).toBe(3);
    expect(delays).toEqual([10, 20]);
    expect(works[0].title).toBe('Retry succeeded work');
  });

  it('evaluates Europe PMC OA XML full text vs abstract-only vs paywalled fallback', async () => {
    const cacheDir = makeTempDir('evofera-ingest-oa-');

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('api.openalex.org/works')) {
        return jsonResponse({
          results: [
            {
              id: 'https://openalex.org/W1',
              title: 'OA Europe PMC Paper',
              doi: 'https://doi.org/10.1000/oa.1',
              publication_year: 2020,
              ids: { pmcid: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1234567/' },
              open_access: { is_oa: true, oa_status: 'gold' },
              best_oa_location: {
                pdf_url: 'https://europepmc.org/articles/PMC1234567?pdf=render',
                landing_page_url: 'https://europepmc.org/articles/PMC1234567',
                license: 'cc-by',
              },
            },
            {
              id: 'https://openalex.org/W2',
              title: 'Abstract Only Paper',
              doi: 'https://doi.org/10.1000/abs.2',
              publication_year: 2018,
              open_access: { is_oa: false, oa_status: 'closed' },
              abstract_inverted_index: {
                Osteology: [0],
                of: [1],
                the: [2],
                holotype: [3],
                'specimen.': [4],
              },
            },
            {
              id: 'https://openalex.org/W3',
              title: 'Paywalled Paper',
              doi: 'https://doi.org/10.1000/pay.3',
              publication_year: 2015,
              open_access: { is_oa: false, oa_status: 'closed' },
            },
          ],
        });
      }
      if (url.includes('europepmc/webservices/rest/PMC1234567/fullTextXML')) {
        return textResponse(
          '<article><body><sec><title>Results</title><p>The holotype preserves <italic>diagnostic</italic> neural spines.</p></sec></body></article>'
        );
      }
      return jsonResponse({}, 404);
    };

    const works = await fetchOpenAlexWorks('Spinosaurus aegyptiacus', {
      cacheDir,
      fetchImpl: mockFetch,
    });

    expect(works).toHaveLength(3);

    expect(works[0].accessStatus).toBe('open_access');
    expect(works[0].fullTextAvailable).toBe(true);
    expect(works[0].fullTextSource).toBe('europepmc_xml');
    expect(works[0].excerpt).toContain('The holotype preserves diagnostic neural spines.');
    expect(works[0].excerpt).not.toContain('<italic>');

    expect(works[1].accessStatus).toBe('abstract_only');
    expect(works[1].fullTextAvailable).toBe(false);
    expect(works[1].excerpt).toBe('Osteology of the holotype specimen.');

    expect(works[2].accessStatus).toBe('paywalled');
    expect(works[2].fullTextAvailable).toBe(false);
    expect(works[2].excerpt).toContain('Paywalled work');
  });

  it('strictly filters Wikimedia Commons and PhyloPic licenses and returns [] when none qualify', async () => {
    const cacheDir = makeTempDir('evofera-ingest-media-');

    const mixedMediaFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('commons.wikimedia.org') && url.includes('list=search')) {
        return jsonResponse({
          query: {
            search: [
              { title: 'File:Valid_CC_BY_SA.jpg' },
              { title: 'File:Invalid_NC.jpg' },
              { title: 'File:Invalid_AllRights.jpg' },
            ],
          },
        });
      }
      if (url.includes('commons.wikimedia.org') && url.includes('prop=imageinfo')) {
        return jsonResponse({
          query: {
            pages: {
              '1': {
                title: 'File:Valid_CC_BY_SA.jpg',
                imageinfo: [
                  {
                    url: 'https://upload.wikimedia.org/valid.jpg',
                    descriptionurl: 'https://commons.wikimedia.org/wiki/File:Valid_CC_BY_SA.jpg',
                    extmetadata: {
                      LicenseShortName: { value: 'CC BY-SA 4.0' },
                      LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0' },
                      Artist: { value: '<a href="https://example.com">Jane Paleo</a>' },
                    },
                  },
                ],
              },
              '2': {
                title: 'File:Invalid_NC.jpg',
                imageinfo: [
                  {
                    url: 'https://upload.wikimedia.org/nc.jpg',
                    extmetadata: {
                      LicenseShortName: { value: 'CC BY-NC 4.0' },
                      LicenseUrl: { value: 'https://creativecommons.org/licenses/by-nc/4.0/' },
                    },
                  },
                ],
              },
              '3': {
                title: 'File:Invalid_AllRights.jpg',
                imageinfo: [
                  {
                    url: 'https://upload.wikimedia.org/copyright.jpg',
                    extmetadata: {
                      LicenseShortName: { value: 'All rights reserved' },
                    },
                  },
                ],
              },
            },
          },
        });
      }
      if (url.includes('api.phylopic.org/images')) {
        return jsonResponse({
          _embedded: {
            items: [
              {
                uuid: 'valid-cc0',
                title: 'Valid Silhouette',
                attribution: 'Scott Hartman',
                _links: {
                  license: { href: 'https://creativecommons.org/publicdomain/zero/1.0/' },
                  rasterFiles: [{ href: 'https://images.phylopic.org/valid.png' }],
                },
              },
              {
                uuid: 'invalid-nc',
                title: 'NonCommercial Silhouette',
                _links: {
                  license: { href: 'https://creativecommons.org/licenses/by-nc/3.0/' },
                  rasterFiles: [{ href: 'https://images.phylopic.org/nc.png' }],
                },
              },
            ],
          },
        });
      }
      return jsonResponse({}, 404);
    };

    const wiki = await searchWikimediaCommons('Carnotaurus sastrei', {
      cacheDir,
      fetchImpl: mixedMediaFetch,
    });
    expect(wiki.candidates).toHaveLength(1);
    expect(wiki.rejectedCount).toBe(2);
    expect(wiki.candidates[0].attribution).toBe('Jane Paleo');
    expect(wiki.candidates[0].licenseShortName).toBe('CC BY-SA 4.0');

    const phylo = await searchPhylopicImages('Carnotaurus sastrei', {
      cacheDir,
      fetchImpl: mixedMediaFetch,
    });
    expect(phylo.candidates).toHaveLength(1);
    expect(phylo.rejectedCount).toBe(1);
    expect(phylo.candidates[0].licenseShortName).toBe('CC0 1.0');
  });

  it('builds and writes a SeedDossierSchema-valid dossier with honest empty mediaCandidates and persistent non-DOI URLs', async () => {
    const tmpRoot = makeTempDir('evofera-ingest-dossier-');
    const cacheDir = path.join(tmpRoot, 'cache');
    const dossiersDir = path.join(tmpRoot, 'dossiers');

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes('paleobiodb.org/data1.2/taxa/list.json')) {
        return jsonResponse({
          records: [{ oid: 'txn:38513', nam: 'Carnotaurus sastrei', rnk: 3, att: 'Bonaparte 1985', siz: 1 }],
        });
      }
      if (url.includes('paleobiodb.org/data1.2/occs/list.json')) {
        return jsonResponse({
          records: [
            { oid: 'occ:1', cid: 'col:10', eag: 72.1, lag: 66.0, sfm: 'La Colonia Formation' },
            { oid: 'occ:2', cid: 'col:11', eag: 71.5, lag: 69.0, sfm: 'La Colonia Formation' },
          ],
        });
      }
      if (url.includes('api.openalex.org/works')) {
        return jsonResponse({
          results: [
            {
              id: 'https://openalex.org/W11',
              title: 'La Colonia theropod osteology',
              doi: 'https://doi.org/10.1000/lacolonia.1',
              publication_year: 2023,
              ids: { pmcid: 'PMC5551234' },
              open_access: { is_oa: true, oa_status: 'gold' },
              best_oa_location: {
                landing_page_url: 'https://europepmc.org/articles/PMC5551234',
                pdf_url: 'https://europepmc.org/articles/PMC5551234?pdf=render',
              },
            },
            {
              id: 'https://openalex.org/W12',
              title: 'Historical Patagonian monograph',
              publication_year: 1985,
              open_access: { is_oa: false, oa_status: 'closed' },
              primary_location: {
                landing_page_url: 'https://www.biodiversitylibrary.org/page/123456',
              },
              abstract_inverted_index: { Holotype: [0], skeleton: [1], 'description.': [2] },
            },
          ],
        });
      }
      if (url.includes('europepmc/webservices/rest/PMC5551234/fullTextXML')) {
        return textResponse('<article><body><p>Detailed osteological description of Carnotaurus.</p></body></article>');
      }
      if (url.includes('api.crossref.org/works')) {
        return jsonResponse({
          message: {
            items: [
              {
                DOI: '10.1000/lacolonia.1',
                title: ['La Colonia theropod osteology'],
                published: { 'date-parts': [[2023]] },
                'container-title': ['Journal of Vertebrate Paleontology'],
                URL: 'https://doi.org/10.1000/lacolonia.1',
              },
              {
                DOI: '10.1000/paywalled.99',
                title: ['Restricted taphonomy note'],
                published: { 'date-parts': [[2019]] },
                'container-title': ['Cretaceous Research'],
              },
            ],
          },
        });
      }
      if (url.includes('commons.wikimedia.org') && url.includes('list=search')) {
        return jsonResponse({ query: { search: [{ title: 'File:All_Rights.jpg' }] } });
      }
      if (url.includes('commons.wikimedia.org') && url.includes('prop=imageinfo')) {
        return jsonResponse({
          query: {
            pages: {
              '99': {
                title: 'File:All_Rights.jpg',
                imageinfo: [
                  {
                    url: 'https://upload.wikimedia.org/restricted.jpg',
                    extmetadata: { LicenseShortName: { value: 'Copyrighted' } },
                  },
                ],
              },
            },
          },
        });
      }
      if (url.includes('api.phylopic.org/images')) {
        return jsonResponse({ _embedded: { items: [] } });
      }
      return jsonResponse({}, 404);
    };

    const result = await buildSeedDossier(
      {
        speciesSlug: 'carnotaurus-sastrei',
        binomialName: 'Carnotaurus sastrei',
        targetSnapshotId: 'maastrichtian-70ma',
        targetRegionSlug: 'patagonia',
      },
      {
        cacheDir,
        dossiersDir,
        fetchImpl: mockFetch,
        additionalSources: [
          {
            title: 'MACN-CH 894 Museum Specimen ARK',
            url: 'https://n2t.net/ark:/65665/3abc-123',
            year: 1985,
            accessStatus: 'open_access',
            excerpt: 'Museum catalog record for holotype MACN-CH 894.',
          },
        ],
      }
    );

    expect(SeedDossierSchema.safeParse(result.dossier).success).toBe(true);
    expect(result.dossier.ageRangeMa).toEqual([72.1, 66]);
    expect(result.dossier.formations).toEqual(['La Colonia Formation']);
    expect(result.dossier.sources).toHaveLength(4);

    // Persistent non-DOI URLs (BHL & ARK) are preserved without DOI
    const bhlSource = result.dossier.sources.find((s) =>
      s.url.includes('biodiversitylibrary.org')
    );
    expect(bhlSource).toBeDefined();
    expect(bhlSource?.doi).toBeUndefined();

    const arkSource = result.dossier.sources.find((s) => s.url.includes('n2t.net/ark:/'));
    expect(arkSource).toBeDefined();
    expect(arkSource?.doi).toBeUndefined();

    expect(result.diagnostics.provenance).toBe('unverified_api_seed');
    expect(result.diagnostics.fullTextAvailableCount).toBe(2);
    expect(result.diagnostics.abstractOnlyCount).toBe(2);
    expect(result.diagnostics.paywalledCount).toBe(0);
    // 2 of 4 sources have DOIs
    expect(result.diagnostics.doiCoverageRate).toBe(0.5);
    // Honest empty array when no open-licensed media qualifies
    expect(result.diagnostics.mediaCandidates).toEqual([]);
    expect(result.diagnostics.rejectedMediaCount).toBe(1);

    // Frozen file written and schema-valid
    expect(result.dossierPath).toBe(path.join(dossiersDir, 'carnotaurus-sastrei.seed.json'));
    expect(fs.existsSync(result.dossierPath)).toBe(true);
    const parsedDisk = JSON.parse(fs.readFileSync(result.dossierPath, 'utf8'));
    expect(SeedDossierSchema.safeParse(parsedDisk).success).toBe(true);
  });
});
