import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as SourcesMod from '../ingest/sources';
import type { VerificationCorpusItem } from './corpus';

const require = createRequire(import.meta.url);
const sources = require('../ingest/sources.ts') as typeof SourcesMod;

const {
  extractPlainTextFromJatsXml,
  isVerifiableOpenLicense,
  normalizeDoi,
  reconstructOpenAlexAbstract,
  redactSecrets,
} = sources;

export const DEFAULT_VERIFICATION_CACHE_DIR = path.resolve(
  process.cwd(),
  'tmp',
  'phase-5a',
  'verification',
  'cache'
);

const DEFAULT_USER_AGENT = 'EvoferaPhase5AVerifier/0.1 (mailto:verify@evofera.local)';

export type VerifySourceName =
  | 'crossref'
  | 'openalex'
  | 'europepmc'
  | 'pbdb'
  | 'wikimedia';

export type VerificationAccessStatus =
  | 'open_access'
  | 'abstract_only'
  | 'paywalled'
  | 'unresolvable';

export interface RetrieveOptions {
  cacheDir?: string;
  useCache?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  userAgent?: string;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  apiKey?: string;
  limit?: number;
}

export interface ExtractedDraftEntities {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  dois: string[];
  bibliographicQueries: string[];
  formations: string[];
  mediaTitles: string[];
}

export interface DoiVerificationRecord {
  doi: string;
  crossrefFound: boolean;
  crossrefTitle: string | null;
  crossrefYear: number | null;
  crossrefJournal: string | null;
  crossrefUrl: string | null;
  openAlexFound: boolean;
  oaStatus: string | null;
  isOa: boolean | null;
  fullTextAvailable: boolean;
  accessStatus: VerificationAccessStatus;
  abstractExcerpt: string | null;
  excerpt: string;
}

export interface LiteratureWorkRecord {
  source: 'openalex' | 'crossref';
  title: string;
  doi: string | null;
  url: string;
  year: number | null;
  oaStatus: string | null;
  isOa: boolean | null;
  fullTextAvailable: boolean;
  accessStatus: Exclude<VerificationAccessStatus, 'unresolvable'>;
  excerpt: string;
}

export interface PbdbVerificationEvidence {
  binomialName: string;
  taxonName: string | null;
  taxonId: string | null;
  maxMa: number | null;
  minMa: number | null;
  formations: string[];
  occurrenceCount: number;
  collectionCount: number;
  specimenCount: number;
}

export interface CheckedMediaAssetEvidence {
  mediaId: string;
  title: string;
  declaredLicense: string;
  declaredLicenseUrl: string;
  declaredLicenseOpen: boolean;
  wikimediaMatchedTitle: string | null;
  wikimediaLicense: string | null;
  wikimediaLicenseUrl: string | null;
  wikimediaLicenseOpen: boolean | null;
}

export interface WikimediaVerificationEvidence {
  openLicensedCandidates: Array<{
    title: string;
    url: string;
    licenseShortName: string;
    licenseUrl: string | null;
    attribution: string;
  }>;
  rejectedCount: number;
  checkedAssets: CheckedMediaAssetEvidence[];
}

export interface SupplementaryEvidenceBundle {
  retrievedAt: string;
  cacheDir: string;
  draftId: string;
  speciesSlug: string;
  binomialName: string;
  extractedEntities: ExtractedDraftEntities;
  pbdb: PbdbVerificationEvidence;
  doiChecks: DoiVerificationRecord[];
  literatureSearch: LiteratureWorkRecord[];
  wikimedia: WikimediaVerificationEvidence;
  summaryNotes: string[];
}

interface CacheEnvelope<T> {
  cachedAt: string;
  source: VerifySourceName;
  url: string;
  status: number;
  body: T;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function assertIsolatedVerificationCacheDir(cacheDir: string): void {
  const resolved = path.resolve(cacheDir);
  const forbiddenDossiers = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'dossiers');
  const forbiddenIngestCache = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'cache');

  if (
    resolved === forbiddenDossiers ||
    resolved.startsWith(`${forbiddenDossiers}${path.sep}`) ||
    resolved === forbiddenIngestCache ||
    resolved.startsWith(`${forbiddenIngestCache}${path.sep}`)
  ) {
    throw new Error(
      `Verification retrieval must use an isolated cache dir, not "${resolved}".`
    );
  }
}

function getVerifyCacheFilePath(
  cacheDir: string,
  source: VerifySourceName,
  canonicalUrl: string,
  responseType: 'json' | 'text'
): string {
  const key = crypto
    .createHash('sha256')
    .update(`${responseType}:${canonicalUrl}`)
    .digest('hex')
    .slice(0, 32);
  return path.join(cacheDir, source, `${key}.json`);
}

async function fetchVerifyCached<T>(
  source: VerifySourceName,
  canonicalUrl: string,
  responseType: 'json' | 'text',
  options: RetrieveOptions = {},
  requestUrl: string = canonicalUrl,
  extraSecrets: Array<string | undefined> = []
): Promise<{ status: number; body: T | null; fromCache: boolean }> {
  const cacheDir = options.cacheDir ?? DEFAULT_VERIFICATION_CACHE_DIR;
  assertIsolatedVerificationCacheDir(cacheDir);

  const useCache = options.useCache ?? true;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const cachePath = getVerifyCacheFilePath(cacheDir, source, canonicalUrl, responseType);

  if (useCache && fs.existsSync(cachePath)) {
    try {
      const raw = fs.readFileSync(cachePath, 'utf8');
      const parsed = JSON.parse(raw) as CacheEnvelope<T | null>;
      if (parsed && 'status' in parsed && 'body' in parsed) {
        return { status: parsed.status, body: parsed.body, fromCache: true };
      }
    } catch {
      // Fall through to re-fetch corrupt entry.
    }
  }

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetchImpl(requestUrl, {
        method: 'GET',
        headers: {
          'User-Agent': userAgent,
          Accept:
            responseType === 'json'
              ? 'application/json'
              : 'application/xml, text/xml, text/plain',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.status === 404 || response.status === 410) {
        if (useCache) {
          fs.mkdirSync(path.dirname(cachePath), { recursive: true });
          const envelope: CacheEnvelope<null> = {
            cachedAt: new Date().toISOString(),
            source,
            url: redactSecrets(canonicalUrl, extraSecrets),
            status: response.status,
            body: null,
          };
          fs.writeFileSync(cachePath, `${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
        }
        return { status: response.status, body: null, fromCache: false };
      }

      if (response.status === 429 || (response.status >= 500 && response.status <= 599)) {
        const delayMs = Math.min(10_000, baseDelayMs * Math.pow(2, attempt));
        lastError = new Error(
          redactSecrets(`HTTP ${response.status} from ${source} (${canonicalUrl})`, extraSecrets)
        );
        if (attempt < maxRetries) {
          await sleepImpl(delayMs);
          continue;
        }
        throw lastError;
      }

      if (!response.ok) {
        const err = new Error(
          redactSecrets(
            `HTTP ${response.status} ${response.statusText} from ${source} (${canonicalUrl})`,
            extraSecrets
          )
        );
        err.name = 'NonRetryableHttpError';
        throw err;
      }

      const body =
        responseType === 'json'
          ? ((await response.json()) as T)
          : ((await response.text()) as unknown as T);

      if (useCache) {
        fs.mkdirSync(path.dirname(cachePath), { recursive: true });
        const envelope: CacheEnvelope<T> = {
          cachedAt: new Date().toISOString(),
          source,
          url: redactSecrets(canonicalUrl, extraSecrets),
          status: response.status,
          body,
        };
        fs.writeFileSync(cachePath, `${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
      }

      return { status: response.status, body, fromCache: false };
    } catch (err) {
      if (err instanceof Error && err.name === 'NonRetryableHttpError') {
        throw err;
      }
      const message = err instanceof Error ? err.message : String(err);
      lastError = new Error(redactSecrets(message, extraSecrets));
      if (attempt >= maxRetries) {
        throw lastError;
      }
      await sleepImpl(baseDelayMs * Math.pow(2, attempt));
    }
  }

  throw lastError ?? new Error(`Failed to fetch ${source} (${canonicalUrl})`);
}

function normalizeVerifyDoi(raw: unknown): string | null {
  const fromSources = normalizeDoi(raw);
  if (fromSources) return fromSources;
  const str = asNonEmptyString(raw);
  if (!str) return null;
  const cleaned = str
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  return /^10\.\d{4,9}\/[-._;()/:[\]A-Za-z0-9]+$/.test(cleaned) ? cleaned : null;
}

export function extractDraftEntities(item: VerificationCorpusItem): ExtractedDraftEntities {
  const doiSet = new Set<string>();
  const querySet = new Set<string>();
  const formationSet = new Set<string>();
  const mediaTitleSet = new Set<string>();

  const collectCitation = (c: { label: string; url?: string; doi?: string }) => {
    const d1 = normalizeVerifyDoi(c.doi);
    const d2 = normalizeVerifyDoi(c.url);
    if (d1) doiSet.add(d1);
    if (d2) doiSet.add(d2);
    if (!d1 && !d2 && c.label.trim().length > 0) {
      querySet.add(c.label.trim());
    }
  };

  item.draft.citations.forEach(collectCitation);
  item.draft.summary.scientificEvaluation.citations.forEach(collectCitation);
  for (const chapter of item.draft.story.chapters) {
    for (const claim of chapter.claims) {
      claim.citations.forEach(collectCitation);
    }
  }
  for (const spec of item.draft.specimens) {
    if (spec.formation.trim().length > 0) {
      formationSet.add(spec.formation.trim());
    }
    spec.scientificEvaluation.citations.forEach(collectCitation);
  }

  for (const asset of item.mediaAssets) {
    if (asset.title.trim().length > 0) {
      mediaTitleSet.add(asset.title.trim());
    }
  }

  querySet.add(item.binomialName);

  return {
    speciesSlug: item.speciesSlug,
    binomialName: item.binomialName,
    targetSnapshotId: item.targetSnapshotId,
    dois: Array.from(doiSet),
    bibliographicQueries: Array.from(querySet),
    formations: Array.from(formationSet),
    mediaTitles: Array.from(mediaTitleSet),
  };
}

function extractPmcid(work: Record<string, unknown>): string | null {
  const ids = work.ids as Record<string, unknown> | undefined;
  const bestOa = work.best_oa_location as Record<string, unknown> | undefined;
  const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
  const candidates: unknown[] = [
    ids?.pmcid,
    bestOa?.landing_page_url,
    bestOa?.pdf_url,
    primaryLoc?.landing_page_url,
  ];
  if (Array.isArray(work.locations)) {
    for (const loc of work.locations) {
      if (loc && typeof loc === 'object') {
        const l = loc as Record<string, unknown>;
        candidates.push(l.landing_page_url, l.pdf_url);
      }
    }
  }
  for (const c of candidates) {
    if (typeof c === 'string') {
      const m = c.match(/\b(PMC\d+)\b/i);
      if (m) return m[1].toUpperCase();
    }
  }
  return null;
}

async function classifyOpenAlexWork(
  work: Record<string, unknown>,
  options: RetrieveOptions
): Promise<{
  oaStatus: string | null;
  isOa: boolean;
  fullTextAvailable: boolean;
  accessStatus: Exclude<VerificationAccessStatus, 'unresolvable'>;
  abstractExcerpt: string | null;
  excerpt: string;
}> {
  const title = asNonEmptyString(work.title ?? work.display_name) ?? 'Untitled OpenAlex work';
  const oaObj = (work.open_access as Record<string, unknown> | undefined) ?? {};
  const isOa = Boolean(oaObj.is_oa);
  const oaStatus = asNonEmptyString(oaObj.oa_status);

  const bestOa = work.best_oa_location as Record<string, unknown> | undefined;
  const pdfUrl = asNonEmptyString(bestOa?.pdf_url);
  const landingUrl = asNonEmptyString(bestOa?.landing_page_url ?? bestOa?.url_for_landing_page);
  const hasOaFulltextFlag = Boolean(work.has_fulltext);
  const pmcid = extractPmcid(work);

  let europePmcText: string | null = null;
  if (pmcid) {
    const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
      pmcid
    )}/fullTextXML`;
    try {
      const epmcRes = await fetchVerifyCached<string>('europepmc', epmcUrl, 'text', {
        ...options,
        timeoutMs: Math.min(options.timeoutMs ?? 8_000, 8_000),
        maxRetries: Math.min(options.maxRetries ?? 1, 1),
      });
      if (epmcRes.body) {
        europePmcText = extractPlainTextFromJatsXml(epmcRes.body);
      }
    } catch {
      europePmcText = null;
    }
  }

  const abstractExcerpt =
    reconstructOpenAlexAbstract(
      work.abstract_inverted_index as Record<string, number[]> | undefined
    ) ?? asNonEmptyString(work.abstract);

  const hasOaFullText = Boolean(
    europePmcText || (isOa && (pdfUrl || hasOaFulltextFlag))
  );

  // Explicit closed-access tagging per Gate 3 requirements:
  // `oa_status === 'closed'` with no OA full text MUST be tagged `paywalled`.
  if (oaStatus?.toLowerCase() === 'closed' && !hasOaFullText) {
    const excerpt = abstractExcerpt
      ? `[PAYWALLED / CLOSED-ACCESS, NO OA FULL TEXT] Abstract only: ${abstractExcerpt}`
      : `[PAYWALLED / CLOSED-ACCESS] (${title}); no open-access full text or abstract available.`;
    return {
      oaStatus,
      isOa,
      fullTextAvailable: false,
      accessStatus: 'paywalled',
      abstractExcerpt,
      excerpt,
    };
  }

  if (europePmcText) {
    return {
      oaStatus,
      isOa,
      fullTextAvailable: true,
      accessStatus: 'open_access',
      abstractExcerpt,
      excerpt: europePmcText,
    };
  }

  if (hasOaFullText) {
    return {
      oaStatus,
      isOa,
      fullTextAvailable: true,
      accessStatus: 'open_access',
      abstractExcerpt,
      excerpt:
        abstractExcerpt ??
        `Open-access full text available (${pdfUrl ?? landingUrl ?? 'OpenAlex'}) for ${title}.`,
    };
  }

  if (abstractExcerpt) {
    return {
      oaStatus,
      isOa,
      fullTextAvailable: false,
      accessStatus: !isOa ? 'paywalled' : 'abstract_only',
      abstractExcerpt,
      excerpt: !isOa
        ? `[PAYWALLED / NO OA FULL TEXT] Abstract only: ${abstractExcerpt}`
        : abstractExcerpt,
    };
  }

  return {
    oaStatus,
    isOa,
    fullTextAvailable: false,
    accessStatus: 'paywalled',
    abstractExcerpt: null,
    excerpt: `[PAYWALLED] (${title}); no open-access full text or abstract available.`,
  };
}

function parseCrossrefItem(item: Record<string, unknown>) {
  const doi = normalizeDoi(item.DOI);
  const rawTitle = Array.isArray(item.title) ? item.title[0] : item.title;
  const title = asNonEmptyString(rawTitle);
  const rawJournal = Array.isArray(item['container-title'])
    ? item['container-title'][0]
    : item['container-title'];
  const journal = asNonEmptyString(rawJournal);
  const dateObj =
    (item.published as Record<string, unknown> | undefined) ??
    (item['published-print'] as Record<string, unknown> | undefined) ??
    (item['published-online'] as Record<string, unknown> | undefined) ??
    (item.issued as Record<string, unknown> | undefined);
  const dateParts = dateObj?.['date-parts'] as number[][] | undefined;
  const yearNum = asNumber(dateParts?.[0]?.[0]);
  const url = asNonEmptyString(item.URL) ?? (doi ? `https://doi.org/${doi}` : null);

  return {
    doi,
    title,
    journal,
    year: yearNum !== null ? Math.trunc(yearNum) : null,
    url,
  };
}

async function verifyDoiIndependently(
  doi: string,
  options: RetrieveOptions
): Promise<DoiVerificationRecord> {
  const crossrefUrl = `https://api.crossref.org/works/${encodeURIComponent(doi)}`;
  const apiKey = options.apiKey ?? process.env.OPENALEX_API_KEY;
  const oaCanonical = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`;
  const oaRequest =
    apiKey && apiKey.trim().length > 0
      ? `${oaCanonical}?api_key=${encodeURIComponent(apiKey.trim())}`
      : oaCanonical;

  const [crRes, oaRes] = await Promise.all([
    fetchVerifyCached<{ message?: Record<string, unknown> }>(
      'crossref',
      crossrefUrl,
      'json',
      options
    ).catch(() => ({ status: 0, body: null, fromCache: false })),
    fetchVerifyCached<Record<string, unknown>>(
      'openalex',
      oaCanonical,
      'json',
      options,
      oaRequest,
      [apiKey]
    ).catch(() => ({ status: 0, body: null, fromCache: false })),
  ]);

  const crItem = crRes.body?.message ? parseCrossrefItem(crRes.body.message) : null;
  const crossrefFound = Boolean(crRes.status >= 200 && crRes.status < 300 && crItem);

  const oaWork =
    oaRes.status >= 200 && oaRes.status < 300 && oaRes.body ? oaRes.body : null;
  const openAlexFound = Boolean(oaWork);

  if (!crossrefFound && !openAlexFound) {
    return {
      doi,
      crossrefFound: false,
      crossrefTitle: null,
      crossrefYear: null,
      crossrefJournal: null,
      crossrefUrl: null,
      openAlexFound: false,
      oaStatus: null,
      isOa: null,
      fullTextAvailable: false,
      accessStatus: 'unresolvable',
      abstractExcerpt: null,
      excerpt: `DOI "${doi}" returned not found (404/unavailable) in both Crossref and OpenAlex.`,
    };
  }

  if (oaWork) {
    const classified = await classifyOpenAlexWork(oaWork, options);
    return {
      doi,
      crossrefFound,
      crossrefTitle: crItem?.title ?? asNonEmptyString(oaWork.title),
      crossrefYear: crItem?.year ?? asNumber(oaWork.publication_year),
      crossrefJournal: crItem?.journal ?? null,
      crossrefUrl: crItem?.url ?? `https://doi.org/${doi}`,
      openAlexFound: true,
      oaStatus: classified.oaStatus,
      isOa: classified.isOa,
      fullTextAvailable: classified.fullTextAvailable,
      accessStatus: classified.accessStatus,
      abstractExcerpt: classified.abstractExcerpt,
      excerpt: classified.excerpt,
    };
  }

  // Found in Crossref only (no OpenAlex record)
  return {
    doi,
    crossrefFound: true,
    crossrefTitle: crItem?.title ?? null,
    crossrefYear: crItem?.year ?? null,
    crossrefJournal: crItem?.journal ?? null,
    crossrefUrl: crItem?.url ?? `https://doi.org/${doi}`,
    openAlexFound: false,
    oaStatus: null,
    isOa: null,
    fullTextAvailable: false,
    accessStatus: 'abstract_only',
    abstractExcerpt: null,
    excerpt: `Crossref bibliographic record found (${crItem?.title ?? doi}); no OpenAlex full text record.`,
  };
}

async function queryOpenAlexLiterature(
  binomialName: string,
  options: RetrieveOptions
): Promise<LiteratureWorkRecord[]> {
  const limit = Math.min(options.limit ?? 8, 6);
  const apiKey = options.apiKey ?? process.env.OPENALEX_API_KEY;
  const sortOrders = ['cited_by_count:desc', 'relevance_score:desc'] as const;
  const seenKeys = new Set<string>();
  const works: Array<Record<string, unknown>> = [];

  for (const sortOrder of sortOrders) {
    const canonicalUrl = `https://api.openalex.org/works?search=${encodeURIComponent(
      binomialName
    )}&per-page=${limit}&sort=${sortOrder}`;
    const requestUrl =
      apiKey && apiKey.trim().length > 0
        ? `${canonicalUrl}&api_key=${encodeURIComponent(apiKey.trim())}`
        : canonicalUrl;

    const res = await fetchVerifyCached<{ results?: Array<Record<string, unknown>> }>(
      'openalex',
      canonicalUrl,
      'json',
      options,
      requestUrl,
      [apiKey]
    );

    for (const work of res.body?.results ?? []) {
      const dedupeKey = String(work.doi ?? work.id ?? work.title ?? works.length);
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      works.push(work);
    }
  }
  const out: LiteratureWorkRecord[] = [];
  for (const work of works) {
    const doi = normalizeDoi(work.doi);
    const title = asNonEmptyString(work.title ?? work.display_name) ?? 'Untitled OpenAlex work';
    const yearRaw = asNumber(work.publication_year);
    const bestOa = work.best_oa_location as Record<string, unknown> | undefined;
    const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
    const url =
      asNonEmptyString(bestOa?.landing_page_url) ??
      asNonEmptyString(bestOa?.pdf_url) ??
      asNonEmptyString(primaryLoc?.landing_page_url) ??
      (doi ? `https://doi.org/${doi}` : asNonEmptyString(work.id) ?? 'https://openalex.org');

    const classified = await classifyOpenAlexWork(work, options);
    out.push({
      source: 'openalex',
      title,
      doi,
      url,
      year: yearRaw !== null ? Math.trunc(yearRaw) : null,
      oaStatus: classified.oaStatus,
      isOa: classified.isOa,
      fullTextAvailable: classified.fullTextAvailable,
      accessStatus: classified.accessStatus,
      excerpt: classified.excerpt,
    });
  }
  return out;
}

async function queryCrossrefBibliographic(
  queries: string[],
  options: RetrieveOptions
): Promise<LiteratureWorkRecord[]> {
  const limit = Math.min(options.limit ?? 5, 5);
  const results: LiteratureWorkRecord[] = [];
  const seenDois = new Set<string>();

  for (const query of queries.slice(0, 4)) {
    const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
      query
    )}&rows=${limit}`;
    try {
      const res = await fetchVerifyCached<{
        message?: { items?: Array<Record<string, unknown>> };
      }>('crossref', url, 'json', options);
      const items = res.body?.message?.items ?? [];
      for (const rawItem of items) {
        const parsed = parseCrossrefItem(rawItem);
        if (parsed.doi && seenDois.has(parsed.doi)) continue;
        if (parsed.doi) seenDois.add(parsed.doi);
        results.push({
          source: 'crossref',
          title: parsed.title ?? 'Untitled Crossref work',
          doi: parsed.doi,
          url: parsed.url ?? 'https://api.crossref.org',
          year: parsed.year,
          oaStatus: null,
          isOa: null,
          fullTextAvailable: false,
          accessStatus: 'abstract_only',
          excerpt: `Crossref bibliographic match (${parsed.journal ?? 'unknown journal'}, ${parsed.year ?? 'n.d.'}): ${parsed.title ?? ''}`.trim(),
        });
      }
    } catch {
      // Continue with remaining queries if a single bibliographic query fails.
    }
  }
  return results;
}

async function queryPbdbVerification(
  binomialName: string,
  options: RetrieveOptions
): Promise<PbdbVerificationEvidence> {
  const taxaUrl = `https://paleobiodb.org/data1.2/taxa/list.json?name=${encodeURIComponent(
    binomialName
  )}&show=attr,app,size`;
  const occsUrl = `https://paleobiodb.org/data1.2/occs/list.json?base_name=${encodeURIComponent(
    binomialName
  )}&show=loc,strat,time,ref`;

  const [taxaRes, occsRes] = await Promise.all([
    fetchVerifyCached<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      taxaUrl,
      'json',
      options
    ),
    fetchVerifyCached<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      occsUrl,
      'json',
      options
    ),
  ]);

  const taxon = taxaRes.body?.records?.[0] ?? null;
  const occs = occsRes.body?.records ?? [];

  const maxCandidates: number[] = [];
  const minCandidates: number[] = [];
  const formations = new Set<string>();
  const collections = new Set<string>();
  const specimens = new Set<string>();

  for (const occ of occs) {
    const maxMa = asNumber(occ.eag ?? occ.max_ma);
    const minMa = asNumber(occ.lag ?? occ.min_ma);
    if (maxMa !== null) maxCandidates.push(maxMa);
    if (minMa !== null) minCandidates.push(minMa);

    const f = asNonEmptyString(occ.sfm ?? occ.formation ?? occ.fml);
    if (f) formations.add(f);

    const cid = asNonEmptyString(
      occ.cid !== undefined
        ? String(occ.cid)
        : occ.collection_no !== undefined
          ? String(occ.collection_no)
          : null
    );
    if (cid) collections.add(cid);

    const spm = asNonEmptyString(
      occ.spm !== undefined
        ? String(occ.spm)
        : occ.specimen_no !== undefined
          ? String(occ.specimen_no)
          : null
    );
    if (spm) specimens.add(spm);
  }

  if (maxCandidates.length === 0 && taxon) {
    const tMax = asNumber(taxon.fea ?? taxon.eag ?? taxon.max_ma);
    if (tMax !== null) maxCandidates.push(tMax);
  }
  if (minCandidates.length === 0 && taxon) {
    const tMin = asNumber(taxon.lea ?? taxon.lag ?? taxon.min_ma);
    if (tMin !== null) minCandidates.push(tMin);
  }

  const taxonSize = taxon ? asNumber(taxon.siz ?? taxon.noc) : null;

  return {
    binomialName,
    taxonName: taxon ? asNonEmptyString(taxon.nam ?? taxon.taxon_name) : null,
    taxonId: taxon
      ? asNonEmptyString(
          taxon.oid !== undefined
            ? String(taxon.oid)
            : taxon.taxon_no !== undefined
              ? String(taxon.taxon_no)
              : null
        )
      : null,
    maxMa: maxCandidates.length > 0 ? Math.max(...maxCandidates) : null,
    minMa: minCandidates.length > 0 ? Math.min(...minCandidates) : null,
    formations: Array.from(formations),
    occurrenceCount: occs.length,
    collectionCount: collections.size,
    specimenCount: specimens.size > 0 ? specimens.size : taxonSize ?? occs.length,
  };
}

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function queryWikimediaVerification(
  item: VerificationCorpusItem,
  options: RetrieveOptions
): Promise<WikimediaVerificationEvidence> {
  const limit = Math.min(options.limit ?? 5, 5);
  const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    item.binomialName
  )}&srnamespace=6&srlimit=${limit}&format=json`;

  const searchRes = await fetchVerifyCached<{
    query?: { search?: Array<{ title?: string }> };
  }>('wikimedia', searchUrl, 'json', options).catch(() => ({
    status: 0,
    body: null,
    fromCache: false,
  }));

  const searchTitles = (searchRes.body?.query?.search ?? [])
    .map((e) => asNonEmptyString(e.title))
    .filter((t): t is string => t !== null);

  const assetTitles = item.mediaAssets
    .map((m) => m.title.trim())
    .filter((t) => t.startsWith('File:'));

  const allTitles = Array.from(new Set([...searchTitles, ...assetTitles]));

  const pageByTitle = new Map<
    string,
    {
      title: string;
      url: string;
      licenseShortName: string;
      licenseUrl: string | null;
      attribution: string;
      open: boolean;
    }
  >();

  let rejectedCount = 0;
  const openLicensedCandidates: WikimediaVerificationEvidence['openLicensedCandidates'] = [];

  if (allTitles.length > 0) {
    const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
      allTitles.join('|')
    )}&prop=imageinfo&iiprop=url|extmetadata|mime&format=json`;

    const infoRes = await fetchVerifyCached<{
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            imageinfo?: Array<{
              url?: string;
              extmetadata?: Record<string, { value?: string }>;
            }>;
          }
        >;
      };
    }>('wikimedia', infoUrl, 'json', options).catch(() => ({
      status: 0,
      body: null,
      fromCache: false,
    }));

    const pages = Object.values(infoRes.body?.query?.pages ?? {});
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      const title = asNonEmptyString(page.title);
      if (!info?.url || !title) continue;
      const meta = info.extmetadata ?? {};
      const licenseShortName = stripHtml(meta.LicenseShortName?.value ?? '');
      const licenseUrl = asNonEmptyString(meta.LicenseUrl?.value);
      const open = isVerifiableOpenLicense(licenseShortName, licenseUrl);
      const attribution =
        stripHtml(
          meta.Attribution?.value ??
            meta.Artist?.value ??
            meta.Credit?.value ??
            'Wikimedia Commons contributor'
        ) || 'Wikimedia Commons contributor';

      pageByTitle.set(title.toLowerCase(), {
        title,
        url: info.url,
        licenseShortName: licenseShortName || 'Unknown',
        licenseUrl,
        attribution,
        open,
      });

      if (open) {
        openLicensedCandidates.push({
          title,
          url: info.url,
          licenseShortName: licenseShortName || 'Open license',
          licenseUrl,
          attribution,
        });
      } else {
        rejectedCount += 1;
      }
    }
  }

  const checkedAssets: CheckedMediaAssetEvidence[] = item.mediaAssets.map((asset) => {
    const matched = pageByTitle.get(asset.title.trim().toLowerCase());
    return {
      mediaId: asset.mediaId,
      title: asset.title,
      declaredLicense: asset.license,
      declaredLicenseUrl: asset.licenseUrl,
      declaredLicenseOpen: isVerifiableOpenLicense(asset.license, asset.licenseUrl),
      wikimediaMatchedTitle: matched?.title ?? null,
      wikimediaLicense: matched?.licenseShortName ?? null,
      wikimediaLicenseUrl: matched?.licenseUrl ?? null,
      wikimediaLicenseOpen: matched ? matched.open : null,
    };
  });

  return {
    openLicensedCandidates,
    rejectedCount,
    checkedAssets,
  };
}

export async function retrieveSupplementaryEvidence(
  item: VerificationCorpusItem,
  options: RetrieveOptions = {}
): Promise<SupplementaryEvidenceBundle> {
  const cacheDir = options.cacheDir ?? DEFAULT_VERIFICATION_CACHE_DIR;
  assertIsolatedVerificationCacheDir(cacheDir);

  const extractedEntities = extractDraftEntities(item);

  const [pbdb, doiChecks, openAlexSearch, crossrefSearch, wikimedia] = await Promise.all([
    queryPbdbVerification(item.binomialName, options),
    Promise.all(extractedEntities.dois.map((doi) => verifyDoiIndependently(doi, options))),
    queryOpenAlexLiterature(item.binomialName, options),
    queryCrossrefBibliographic(extractedEntities.bibliographicQueries, options),
    queryWikimediaVerification(item, options),
  ]);

  const literatureSearch = [...openAlexSearch, ...crossrefSearch];

  const unresolvableCount = doiChecks.filter((d) => d.accessStatus === 'unresolvable').length;
  const paywalledCount = doiChecks.filter((d) => d.accessStatus === 'paywalled').length;
  const restrictedMediaCount = wikimedia.checkedAssets.filter(
    (a) => !a.declaredLicenseOpen
  ).length;

  const summaryNotes: string[] = [
    `PBDB occurrences=${pbdb.occurrenceCount}, ageRangeMa=[${pbdb.maxMa ?? 'unknown'}, ${pbdb.minMa ?? 'unknown'}], formations=${pbdb.formations.slice(0, 8).join('; ') || 'none'}.`,
    `DOI verification: checked=${doiChecks.length}, unresolvable=${unresolvableCount}, paywalled=${paywalledCount}.`,
    `Media license audit: checked=${wikimedia.checkedAssets.length}, disallowedOrNonOpen=${restrictedMediaCount}.`,
  ];

  return {
    retrievedAt: new Date().toISOString(),
    cacheDir,
    draftId: item.draftId,
    speciesSlug: item.speciesSlug,
    binomialName: item.binomialName,
    extractedEntities,
    pbdb,
    doiChecks,
    literatureSearch,
    wikimedia,
    summaryNotes,
  };
}
