import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_USER_AGENT = 'EvoferaPhase5A/0.1 (mailto:research@evofera.local)';
export const DEFAULT_CACHE_DIR = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'cache');

export type IngestSourceName =
  | 'pbdb'
  | 'openalex'
  | 'europepmc'
  | 'crossref'
  | 'wikimedia'
  | 'phylopic';

export interface SourceFetchOptions {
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

export interface PbdbTaxonSummary {
  binomialName: string;
  taxonName: string | null;
  taxonId: string | null;
  rank: string | null;
  attribution: string | null;
  maxMa: number | null;
  minMa: number | null;
  formations: string[];
  occurrenceCount: number;
  collectionCount: number;
  specimenCount: number;
}

export interface OpenAlexOaLocation {
  pdfUrl: string | null;
  landingPageUrl: string | null;
  version: string | null;
  license: string | null;
}

export interface OpenAlexWorkSummary {
  id: string;
  title: string;
  doi: string | null;
  url: string;
  publicationYear: number | null;
  isOa: boolean;
  oaStatus: string | null;
  pmcid: string | null;
  bestOaLocation: OpenAlexOaLocation | null;
  fullTextAvailable: boolean;
  fullTextSource: 'europepmc_xml' | 'openalex_pdf' | 'openalex_fulltext' | 'none';
  accessStatus: 'open_access' | 'abstract_only' | 'paywalled';
  excerpt: string;
}

export interface CrossrefWorkSummary {
  doi: string | null;
  title: string;
  year: number | null;
  journal: string | null;
  url: string;
}

export interface MediaCandidate {
  source: 'wikimedia' | 'phylopic';
  title: string;
  url: string;
  descriptionUrl?: string;
  licenseShortName: string;
  licenseUrl: string | null;
  attribution: string;
}

export interface MediaSearchResult {
  candidates: MediaCandidate[];
  rejectedCount: number;
}

interface CacheEnvelope<T> {
  cachedAt: string;
  source: IngestSourceName;
  url: string;
  status: number;
  body: T;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function redactSecrets(input: string, extraSecrets: Array<string | undefined> = []): string {
  let out = input.replace(/([?&]api_key=)[^&\s"']+/gi, '$1[REDACTED]');
  for (const secret of extraSecrets) {
    if (secret && secret.trim().length > 0) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  return out;
}

export function computeCacheKey(canonicalUrl: string, responseType: 'json' | 'text'): string {
  return crypto.createHash('sha256').update(`${responseType}:${canonicalUrl}`).digest('hex').slice(0, 32);
}

export function getCacheFilePath(
  cacheDir: string,
  source: IngestSourceName,
  canonicalUrl: string,
  responseType: 'json' | 'text'
): string {
  const key = computeCacheKey(canonicalUrl, responseType);
  return path.join(cacheDir, source, `${key}.json`);
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 30_000);
  }
  const dateMs = Date.parse(headerValue);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, Math.min(dateMs - Date.now(), 30_000));
  }
  return null;
}

async function fetchWithCacheAndRetry<T>(
  source: IngestSourceName,
  canonicalUrl: string,
  responseType: 'json' | 'text',
  options: SourceFetchOptions = {},
  requestUrl: string = canonicalUrl,
  extraSecrets: Array<string | undefined> = []
): Promise<{ body: T; fromCache: boolean; cachePath: string }> {
  const cacheDir = options.cacheDir ?? DEFAULT_CACHE_DIR;
  const useCache = options.useCache ?? true;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const cachePath = getCacheFilePath(cacheDir, source, canonicalUrl, responseType);

  if (useCache && fs.existsSync(cachePath)) {
    try {
      const raw = fs.readFileSync(cachePath, 'utf8');
      const parsed = JSON.parse(raw) as CacheEnvelope<T>;
      if (parsed && 'body' in parsed) {
        return { body: parsed.body, fromCache: true, cachePath };
      }
    } catch {
      // Corrupt cache entry; fall through to re-fetch.
    }
  }

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetchImpl(requestUrl, {
        method: 'GET',
        headers: {
          'User-Agent': userAgent,
          Accept: responseType === 'json' ? 'application/json' : 'application/xml, text/xml, text/plain',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.status === 429 || (response.status >= 500 && response.status <= 599)) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
        const delayMs = Math.min(10_000, retryAfterMs ?? baseDelayMs * Math.pow(2, attempt));
        lastError = new Error(
          redactSecrets(
            `HTTP ${response.status} from ${source} (${canonicalUrl})`,
            extraSecrets
          )
        );
        if (attempt < maxRetries) {
          await sleepImpl(delayMs);
          continue;
        }
        throw lastError;
      }

      if (!response.ok) {
        const nonRetryable = new Error(
          redactSecrets(
            `HTTP ${response.status} ${response.statusText} from ${source} (${canonicalUrl})`,
            extraSecrets
          )
        );
        nonRetryable.name = 'NonRetryableHttpError';
        throw nonRetryable;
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

      return { body, fromCache: false, cachePath };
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

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

export function normalizeDoi(raw: unknown): string | null {
  const str = asNonEmptyString(raw);
  if (!str) return null;
  const cleaned = str
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  return /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/.test(cleaned) ? cleaned : null;
}

export async function fetchPbdbData(
  binomialName: string,
  options: SourceFetchOptions = {}
): Promise<PbdbTaxonSummary> {
  const taxaUrl = `https://paleobiodb.org/data1.2/taxa/list.json?name=${encodeURIComponent(
    binomialName
  )}&show=attr,app,size`;
  const occsUrl = `https://paleobiodb.org/data1.2/occs/list.json?base_name=${encodeURIComponent(
    binomialName
  )}&show=loc,strat,time,ref`;

  const [taxaRes, occsRes] = await Promise.all([
    fetchWithCacheAndRetry<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      taxaUrl,
      'json',
      options
    ),
    fetchWithCacheAndRetry<{ records?: Array<Record<string, unknown>> }>(
      'pbdb',
      occsUrl,
      'json',
      options
    ),
  ]);

  const taxon = taxaRes.body.records?.[0] ?? null;
  const occs = occsRes.body.records ?? [];

  const maxCandidates: number[] = [];
  const minCandidates: number[] = [];
  const formationsSet = new Set<string>();
  const collectionsSet = new Set<string>();
  const specimensSet = new Set<string>();

  for (const occ of occs) {
    const maxMa = asNumber(occ.eag ?? occ.max_ma);
    const minMa = asNumber(occ.lag ?? occ.min_ma);
    if (maxMa !== null) maxCandidates.push(maxMa);
    if (minMa !== null) minCandidates.push(minMa);

    const formation = asNonEmptyString(occ.sfm ?? occ.formation ?? occ.fml);
    if (formation) formationsSet.add(formation);

    const cid = asNonEmptyString(occ.cid !== undefined ? String(occ.cid) : occ.collection_no !== undefined ? String(occ.collection_no) : null);
    if (cid) collectionsSet.add(cid);

    const spm = asNonEmptyString(occ.spm !== undefined ? String(occ.spm) : occ.specimen_no !== undefined ? String(occ.specimen_no) : null);
    if (spm) specimensSet.add(spm);
  }

  if (maxCandidates.length === 0 && taxon) {
    const tMax = asNumber(taxon.fea ?? taxon.eag ?? taxon.max_ma);
    if (tMax !== null) maxCandidates.push(tMax);
  }
  if (minCandidates.length === 0 && taxon) {
    const tMin = asNumber(taxon.lea ?? taxon.lag ?? taxon.min_ma);
    if (tMin !== null) minCandidates.push(tMin);
  }

  const maxMa = maxCandidates.length > 0 ? Math.max(...maxCandidates) : null;
  const minMa = minCandidates.length > 0 ? Math.min(...minCandidates) : null;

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
    rank: taxon ? asNonEmptyString(taxon.rnk ?? taxon.taxon_rank) : null,
    attribution: taxon ? asNonEmptyString(taxon.att ?? taxon.attribution) : null,
    maxMa,
    minMa,
    formations: Array.from(formationsSet),
    occurrenceCount: occs.length,
    collectionCount: collectionsSet.size,
    specimenCount: specimensSet.size > 0 ? specimensSet.size : taxonSize ?? occs.length,
  };
}

export function reconstructOpenAlexAbstract(
  invertedIndex: Record<string, number[]> | null | undefined,
  maxChars = 1200
): string | null {
  if (!invertedIndex || typeof invertedIndex !== 'object') return null;
  const tokens: Array<{ pos: number; word: string }> = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (typeof pos === 'number' && Number.isFinite(pos)) {
        tokens.push({ pos, word });
      }
    }
  }
  if (tokens.length === 0) return null;
  tokens.sort((a, b) => a.pos - b.pos);
  const text = tokens
    .map((t) => t.word)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  return text.length > maxChars ? `${text.slice(0, maxChars - 3).trimEnd()}...` : text;
}

function decodeBasicXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'");
}

export function extractPlainTextFromJatsXml(xml: string, maxChars = 1200): string | null {
  if (!xml || typeof xml !== 'string') return null;
  const bodyMatch = xml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const abstractMatch = xml.match(/<abstract\b[^>]*>([\s\S]*?)<\/abstract>/i);
  const target = bodyMatch?.[1] ?? abstractMatch?.[1] ?? xml;

  const stripped = decodeBasicXmlEntities(
    target
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();

  if (!stripped) return null;
  return stripped.length > maxChars ? `${stripped.slice(0, maxChars - 3).trimEnd()}...` : stripped;
}

function extractPmcidFromWork(work: Record<string, unknown>): string | null {
  const ids = work.ids as Record<string, unknown> | undefined;
  const candidates: Array<unknown> = [
    ids?.pmcid,
    (work.best_oa_location as Record<string, unknown> | undefined)?.landing_page_url,
    (work.best_oa_location as Record<string, unknown> | undefined)?.pdf_url,
    (work.primary_location as Record<string, unknown> | undefined)?.landing_page_url,
  ];
  if (Array.isArray(work.locations)) {
    for (const loc of work.locations) {
      if (loc && typeof loc === 'object') {
        const l = loc as Record<string, unknown>;
        candidates.push(l.landing_page_url, l.pdf_url);
      }
    }
  }
  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const match = candidate.match(/\b(PMC\d+)\b/i);
      if (match) {
        return match[1].toUpperCase();
      }
    }
  }
  return null;
}

export async function fetchEuropePmcFullTextXml(
  pmcid: string,
  options: SourceFetchOptions = {}
): Promise<string | null> {
  const normalized = pmcid.toUpperCase().startsWith('PMC') ? pmcid.toUpperCase() : `PMC${pmcid}`;
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
    normalized
  )}/fullTextXML`;

  try {
    const res = await fetchWithCacheAndRetry<string>('europepmc', url, 'text', options);
    return extractPlainTextFromJatsXml(res.body);
  } catch {
    return null;
  }
}

export async function fetchOpenAlexWorks(
  binomialName: string,
  options: SourceFetchOptions = {}
): Promise<OpenAlexWorkSummary[]> {
  const limit = options.limit ?? 5;
  const apiKey = options.apiKey ?? process.env.OPENALEX_API_KEY;
  const canonicalUrl = `https://api.openalex.org/works?search=${encodeURIComponent(
    binomialName
  )}&per-page=${limit}&sort=cited_by_count:desc`;
  const requestUrl =
    apiKey && apiKey.trim().length > 0
      ? `${canonicalUrl}&api_key=${encodeURIComponent(apiKey.trim())}`
      : canonicalUrl;

  const { body } = await fetchWithCacheAndRetry<{ results?: Array<Record<string, unknown>> }>(
    'openalex',
    canonicalUrl,
    'json',
    options,
    requestUrl,
    [apiKey]
  );

  const results = body.results ?? [];
  const summaries: OpenAlexWorkSummary[] = [];

  for (const work of results) {
    const id = asNonEmptyString(work.id) ?? `openalex-${summaries.length + 1}`;
    const title = asNonEmptyString(work.title ?? work.display_name) ?? 'Untitled OpenAlex work';
    const doi = normalizeDoi(work.doi);
    const oaObj = (work.open_access as Record<string, unknown> | undefined) ?? {};
    const isOa = Boolean(oaObj.is_oa);
    const oaStatus = asNonEmptyString(oaObj.oa_status);

    const bestOaRaw = work.best_oa_location as Record<string, unknown> | undefined;
    const bestOaLocation: OpenAlexOaLocation | null = bestOaRaw
      ? {
          pdfUrl: asNonEmptyString(bestOaRaw.pdf_url),
          landingPageUrl: asNonEmptyString(bestOaRaw.landing_page_url ?? bestOaRaw.url_for_landing_page),
          version: asNonEmptyString(bestOaRaw.version),
          license: asNonEmptyString(bestOaRaw.license),
        }
      : null;

    const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
    const primaryLandingUrl = asNonEmptyString(primaryLoc?.landing_page_url);
    const url =
      bestOaLocation?.landingPageUrl ??
      bestOaLocation?.pdfUrl ??
      primaryLandingUrl ??
      (doi ? `https://doi.org/${doi}` : id);

    const publicationYear = asNumber(work.publication_year);
    const pmcid = extractPmcidFromWork(work);

    let fullTextExcerpt: string | null = null;
    if (pmcid) {
      fullTextExcerpt = await fetchEuropePmcFullTextXml(pmcid, {
        ...options,
        timeoutMs: Math.min(options.timeoutMs ?? 8_000, 8_000),
        maxRetries: Math.min(options.maxRetries ?? 1, 1),
      });
    }

    const abstractText =
      reconstructOpenAlexAbstract(
        work.abstract_inverted_index as Record<string, number[]> | undefined
      ) ?? asNonEmptyString(work.abstract);

    const hasOpenAlexFulltext = Boolean(work.has_fulltext);
    const hasPdfUrl = Boolean(bestOaLocation?.pdfUrl);

    let fullTextAvailable = false;
    let fullTextSource: OpenAlexWorkSummary['fullTextSource'] = 'none';
    let accessStatus: OpenAlexWorkSummary['accessStatus'] = 'paywalled';
    let excerpt: string;

    if (fullTextExcerpt) {
      fullTextAvailable = true;
      fullTextSource = 'europepmc_xml';
      accessStatus = 'open_access';
      excerpt = fullTextExcerpt;
    } else if (hasPdfUrl || (isOa && hasOpenAlexFulltext)) {
      fullTextAvailable = true;
      fullTextSource = hasPdfUrl ? 'openalex_pdf' : 'openalex_fulltext';
      accessStatus = 'open_access';
      excerpt =
        abstractText ??
        `Open-access full text available (${bestOaLocation?.pdfUrl ?? url}) for ${title}.`;
    } else if (abstractText) {
      fullTextAvailable = false;
      fullTextSource = 'none';
      accessStatus = 'abstract_only';
      excerpt = abstractText;
    } else {
      fullTextAvailable = false;
      fullTextSource = 'none';
      accessStatus = 'paywalled';
      excerpt = `Paywalled work (${title}); no open-access full text or abstract available via API.`;
    }

    summaries.push({
      id,
      title,
      doi,
      url,
      publicationYear: publicationYear !== null ? Math.trunc(publicationYear) : null,
      isOa,
      oaStatus,
      pmcid,
      bestOaLocation,
      fullTextAvailable,
      fullTextSource,
      accessStatus,
      excerpt,
    });
  }

  return summaries;
}

export async function fetchCrossrefWorks(
  queryOrDoi: string,
  options: SourceFetchOptions = {}
): Promise<CrossrefWorkSummary[]> {
  const limit = options.limit ?? 5;
  const maybeDoi = normalizeDoi(queryOrDoi);

  if (maybeDoi) {
    const url = `https://api.crossref.org/works/${encodeURIComponent(maybeDoi)}`;
    const { body } = await fetchWithCacheAndRetry<{ message?: Record<string, unknown> }>(
      'crossref',
      url,
      'json',
      options
    );
    const item = body.message;
    if (!item) return [];
    return [parseCrossrefItem(item)];
  }

  const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
    queryOrDoi
  )}&rows=${limit}`;
  const { body } = await fetchWithCacheAndRetry<{
    message?: { items?: Array<Record<string, unknown>> };
  }>('crossref', url, 'json', options);

  const items = body.message?.items ?? [];
  return items.map(parseCrossrefItem);
}

function parseCrossrefItem(item: Record<string, unknown>): CrossrefWorkSummary {
  const doi = normalizeDoi(item.DOI);
  const rawTitle = Array.isArray(item.title) ? item.title[0] : item.title;
  const title = asNonEmptyString(rawTitle) ?? 'Untitled Crossref work';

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
  const year = asNumber(dateParts?.[0]?.[0]);

  const url =
    asNonEmptyString(item.URL) ?? (doi ? `https://doi.org/${doi}` : 'https://api.crossref.org');

  return {
    doi,
    title,
    year: year !== null ? Math.trunc(year) : null,
    journal,
    url,
  };
}

function stripHtmlTags(input: string): string {
  return decodeBasicXmlEntities(input.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function isVerifiableOpenLicense(
  licenseShortName: string | null | undefined,
  licenseUrl?: string | null
): boolean {
  const combined = `${licenseShortName ?? ''} ${licenseUrl ?? ''}`.toLowerCase().trim();
  if (!combined) return false;

  const disallowedTokens = [
    'all rights reserved',
    'copyrighted',
    'fair use',
    'non-commercial',
    'noncommercial',
    '-nc',
    'by-nc',
    'no-deriv',
    'noderiv',
    '-nd',
    'by-nd',
    'restricted',
    'unknown',
    'permission',
  ];
  if (disallowedTokens.some((tok) => combined.includes(tok))) {
    return false;
  }

  const allowedPatterns = [
    /\bcc0\b/,
    /\bcc-zero\b/,
    /creativecommons\.org\/publicdomain\/zero\//,
    /creativecommons\.org\/publicdomain\/mark\//,
    /\bpublic\s*domain\b/,
    /\bcc-pd-mark\b/,
    /\bpd-old\b/,
    /\bpd-self\b/,
    /\bpd-us\b/,
    /\bpdm\b/,
    /\bcc[\s-]by[\s-]sa\b/,
    /creativecommons\.org\/licenses\/by-sa\//,
    /\bcc[\s-]by\b/,
    /creativecommons\.org\/licenses\/by\//,
  ];

  return allowedPatterns.some((re) => re.test(combined));
}

export async function searchWikimediaCommons(
  binomialName: string,
  options: SourceFetchOptions = {}
): Promise<MediaSearchResult> {
  const limit = options.limit ?? 5;
  const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    binomialName
  )}&srnamespace=6&srlimit=${limit}&format=json`;

  const searchRes = await fetchWithCacheAndRetry<{
    query?: { search?: Array<{ title?: string }> };
  }>('wikimedia', searchUrl, 'json', options);

  const titles = (searchRes.body.query?.search ?? [])
    .map((entry) => asNonEmptyString(entry.title))
    .filter((t): t is string => t !== null);

  if (titles.length === 0) {
    return { candidates: [], rejectedCount: 0 };
  }

  const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    titles.join('|')
  )}&prop=imageinfo&iiprop=url|extmetadata|mime&format=json`;

  const infoRes = await fetchWithCacheAndRetry<{
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          imageinfo?: Array<{
            url?: string;
            descriptionurl?: string;
            mime?: string;
            extmetadata?: Record<string, { value?: string }>;
          }>;
        }
      >;
    };
  }>('wikimedia', infoUrl, 'json', options);

  const pages = Object.values(infoRes.body.query?.pages ?? {});
  const candidates: MediaCandidate[] = [];
  let rejectedCount = 0;

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info?.url) continue;

    const meta = info.extmetadata ?? {};
    const licenseShortName = stripHtmlTags(meta.LicenseShortName?.value ?? '');
    const licenseUrl = asNonEmptyString(meta.LicenseUrl?.value);

    if (!isVerifiableOpenLicense(licenseShortName, licenseUrl)) {
      rejectedCount += 1;
      continue;
    }

    const rawAttribution =
      meta.Attribution?.value ?? meta.Artist?.value ?? meta.Credit?.value ?? 'Wikimedia Commons contributor';
    const attribution = stripHtmlTags(rawAttribution) || 'Wikimedia Commons contributor';

    candidates.push({
      source: 'wikimedia',
      title: asNonEmptyString(page.title) ?? 'Wikimedia Commons file',
      url: info.url,
      descriptionUrl: asNonEmptyString(info.descriptionurl) ?? undefined,
      licenseShortName: licenseShortName || 'Open license',
      licenseUrl,
      attribution,
    });
  }

  return { candidates, rejectedCount };
}

export async function searchPhylopicImages(
  binomialName: string,
  options: SourceFetchOptions = {}
): Promise<MediaSearchResult> {
  const indexUrl = `https://api.phylopic.org/images?filter_name=${encodeURIComponent(
    binomialName
  )}`;

  const { body: indexBody } = await fetchWithCacheAndRetry<{
    build?: number;
    _embedded?: { items?: Array<Record<string, unknown>> };
    items?: Array<Record<string, unknown>>;
  }>('phylopic', indexUrl, 'json', options);

  let items = indexBody._embedded?.items ?? indexBody.items;
  if (!items && typeof indexBody.build === 'number') {
    const pageUrl = `https://api.phylopic.org/images?build=${indexBody.build}&filter_name=${encodeURIComponent(
      binomialName
    )}&embed_items=true&page=0`;
    const { body: pageBody } = await fetchWithCacheAndRetry<{
      _embedded?: { items?: Array<Record<string, unknown>> };
      items?: Array<Record<string, unknown>>;
    }>('phylopic', pageUrl, 'json', options);
    items = pageBody._embedded?.items ?? pageBody.items;
  }

  items = items ?? [];
  const candidates: MediaCandidate[] = [];
  let rejectedCount = 0;

  for (const item of items) {
    const links = (item._links as Record<string, unknown> | undefined) ?? {};
    const licenseLink = links.license as Record<string, unknown> | undefined;
    const licenseUrl = asNonEmptyString(licenseLink?.href ?? item.licenseUrl ?? item.license);

    if (!isVerifiableOpenLicense(null, licenseUrl)) {
      rejectedCount += 1;
      continue;
    }

    const rasterFiles = links.rasterFiles as Array<Record<string, unknown>> | undefined;
    const vectorFile = links.vectorFile as Record<string, unknown> | undefined;
    const sourceFile = links.sourceFile as Record<string, unknown> | undefined;

    const imageUrl =
      asNonEmptyString(rasterFiles?.[0]?.href) ??
      asNonEmptyString(vectorFile?.href) ??
      asNonEmptyString(sourceFile?.href) ??
      asNonEmptyString(item.url);

    if (!imageUrl) {
      rejectedCount += 1;
      continue;
    }

    const licenseShortName = licenseUrl?.includes('/publicdomain/zero/')
      ? 'CC0 1.0'
      : licenseUrl?.includes('/publicdomain/mark/')
        ? 'Public Domain Mark 1.0'
        : licenseUrl?.includes('/licenses/by-sa/')
          ? 'CC BY-SA'
          : 'CC BY';

    candidates.push({
      source: 'phylopic',
      title: asNonEmptyString(item.title ?? item.specific ?? item.uuid) ?? `${binomialName} silhouette`,
      url: imageUrl,
      licenseShortName,
      licenseUrl,
      attribution: asNonEmptyString(item.attribution) ?? 'PhyloPic contributor',
    });
  }

  return { candidates, rejectedCount };
}
