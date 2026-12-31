import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MAX_FOLLOW_UP_REQUESTS,
  DEFAULT_MAX_FOLLOW_UP_ROUNDS,
} from '../config/defaults';
import {
  asNonEmptyString,
  asNumber,
  DEFAULT_RESEARCH_CACHE_ROOT,
  DEFAULT_USER_AGENT,
  normalizeDoi,
  redactSecrets,
  type HttpCacheOptions,
} from '../ingest/http-cache';
import {
  extractCrossrefAuthors,
  extractEuropePmcAuthors,
  formatAuthorCitationLabel,
  reconstructOpenAlexAbstract,
  scorePaleontologyWork,
} from '../ingest/literature';
import { fetchPbdbData, type PbdbIngestResult } from '../ingest/pbdb';
import {
  extractTextFromHtmlOrXml,
  fetchSafePrimarySource,
  selectRelevantPassages,
  stripUnsafeText,
  wrapUntrustedEvidence,
  type DnsLookupFn,
} from '../ingest/primary-fetch';
import type { ResearchDraft } from '../schemas/draft';
import {
  canonicalSha256,
  SourcesManifestSchema,
  type SourcesManifest,
} from '../schemas/evidence';
import type {
  AccessStatus,
  OaStatus,
  PdfExtractionStatus,
  RetrievedContentLevel,
} from '../types';

export const DEFAULT_VERIFY_CACHE_DIR = path.resolve(
  process.cwd(),
  '.cache',
  'research',
  'verify'
);

const STRICT_DOI_RE = /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9[\]]+$/;

export type VerifyCacheNamespace =
  | 'crossref'
  | 'openalex'
  | 'europepmc'
  | 'pbdb'
  | 'primary';

export interface VerifyRetrieveOptions extends HttpCacheOptions {
  lookupImpl?: DnsLookupFn;
  apiKey?: string;
  limit?: number;
  maxExcerptChars?: number;
  maxPrimaryBytes?: number;
  extraSecrets?: Array<string | undefined>;
}

export interface DoiVerificationRecord {
  doi: string;
  validFormat: boolean;
  crossrefFound: boolean;
  openalexFound: boolean;
  title: string | null;
  year: number | null;
  journal: string | null;
  authors?: string[];
  citationLabel?: string;
  resolvedUrl: string | null;
  oaStatus: OaStatus;
  accessStatus: AccessStatus | 'unresolvable';
  retrievedContentLevel: RetrievedContentLevel;
  pdfExtractionStatus: PdfExtractionStatus;
  contentSha256: string | null;
  extractedCharCount: number;
  excerpt: string;
  sourceId: string;
}

export interface PrimaryUrlCheckRecord {
  url: string;
  finalUrl: string | null;
  resolved: boolean;
  status: number | null;
  oaStatus: OaStatus;
  accessStatus: AccessStatus;
  retrievedContentLevel: RetrievedContentLevel;
  pdfExtractionStatus: PdfExtractionStatus;
  contentSha256: string | null;
  extractedCharCount: number;
  excerpt: string;
  sourceId: string;
  errorReason?: string;
}

export interface CounterEvidenceRecord {
  sourceId: string;
  provider: 'openalex' | 'europepmc';
  title: string;
  doi: string | null;
  url: string;
  year: number | null;
  authors?: string[];
  citationLabel?: string;
  oaStatus: OaStatus;
  accessStatus: AccessStatus;
  retrievedContentLevel: RetrievedContentLevel;
  pdfExtractionStatus: PdfExtractionStatus;
  contentSha256: string | null;
  extractedCharCount: number;
  excerpt: string;
}

export interface VerificationEvidenceBundle {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  cacheDir: string;
  retrievedAt: string;
  counterEvidenceQuery: string;
  pbdb: PbdbIngestResult | null;
  pbdbError?: string;
  doiChecks: DoiVerificationRecord[];
  primaryUrlChecks: PrimaryUrlCheckRecord[];
  counterEvidence: CounterEvidenceRecord[];
  groundedSourceUrls: string[];
  sourcesManifest: SourcesManifest;
  sourcesManifestDigest: string;
  evidenceBlocks: string[];
  notes: string[];
}

export interface FollowUpRequestInput {
  kind: 'fetch_url' | 'search_source' | 'verify_specimen' | 'check_doi';
  target: string;
  reason: string;
}

export interface FollowUpRetrieveOptions extends VerifyRetrieveOptions {
  maxRequests?: number;
  maxRounds?: number;
  round?: number;
  roundsExecutedSoFar?: number;
  speciesSlug?: string;
  binomialName?: string;
  existingDois?: readonly string[] | ReadonlySet<string>;
}

export interface FollowUpItemOutcome {
  request: FollowUpRequestInput;
  ok: boolean;
  resolvedUrl: string | null;
  accessStatus: AccessStatus | 'unresolvable';
  retrievedContentLevel: RetrievedContentLevel;
  sourceIds: string[];
  errorReason?: string;
}

export interface FollowUpRetrieveResult {
  executedCount: number;
  truncatedCount: number;
  roundCapReached: boolean;
  outcomes: FollowUpItemOutcome[];
  sources: SourcesManifest['sources'];
  evidenceBlocks: string[];
  groundedSourceUrls: string[];
  doiChecks: DoiVerificationRecord[];
  primaryUrlChecks: PrimaryUrlCheckRecord[];
  notes: string[];
}

interface VerifyCacheEnvelope<T> {
  cachedAt: string;
  source: VerifyCacheNamespace;
  url: string;
  status: number;
  body: T;
}

interface PrimaryCachePayload {
  url: string;
  finalUrl: string;
  status: number;
  contentType: string;
  sha256: string;
  byteLength: number;
  isPdf: boolean;
  pdfExtractionStatus: PdfExtractionStatus;
  retrievedContentLevel: RetrievedContentLevel;
  text: string;
  errorReason?: string;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isSubpathOrEqual(candidate: string, forbidden: string): boolean {
  const rel = path.relative(forbidden, candidate);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Enforces strict isolation of verification cache away from ingest caches and seed dossiers.
 */
export function assertIsolatedVerifyCacheDir(cacheDir: string): string {
  const resolved = path.resolve(cacheDir);
  const lower = resolved.toLowerCase();
  if (lower.endsWith('seed-dossier.json') || lower.endsWith('.seed.json')) {
    throw new Error(
      `Verification retrieval must never read a seed dossier path: "${resolved}".`
    );
  }

  const forbiddenPaths = [
    DEFAULT_RESEARCH_CACHE_ROOT,
    path.resolve(DEFAULT_RESEARCH_CACHE_ROOT, 'ingest'),
    path.resolve(DEFAULT_RESEARCH_CACHE_ROOT, 'dossiers'),
    path.resolve(process.cwd(), 'tmp', 'phase-5a', 'cache'),
    path.resolve(process.cwd(), 'tmp', 'phase-5a', 'dossiers'),
  ];

  for (const forbidden of forbiddenPaths) {
    if (
      resolved === forbidden ||
      (forbidden !== DEFAULT_RESEARCH_CACHE_ROOT && isSubpathOrEqual(resolved, forbidden))
    ) {
      throw new Error(
        `Verification retrieval must use an isolated cache dir (e.g. .cache/research/verify/), not "${resolved}".`
      );
    }
  }

  const segments = resolved.split(/[\\/]+/).map((s) => s.toLowerCase());
  if (segments.includes('ingest') || segments.includes('dossiers')) {
    throw new Error(
      `Verification retrieval cannot target an ingest or dossiers directory: "${resolved}".`
    );
  }

  return resolved;
}

function getVerifyCacheFilePath(
  cacheDir: string,
  namespace: VerifyCacheNamespace,
  canonicalUrl: string,
  responseType: 'json' | 'text'
): { absolutePath: string; relativePath: string } {
  const key = crypto
    .createHash('sha256')
    .update(`${responseType}:${canonicalUrl}`)
    .digest('hex')
    .slice(0, 32);
  const absolutePath = path.join(cacheDir, namespace, `${key}.json`);
  const relativePath = path.relative(cacheDir, absolutePath).replace(/\\/g, '/');
  return { absolutePath, relativePath };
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

async function fetchVerifyCached<T>(
  namespace: VerifyCacheNamespace,
  canonicalUrl: string,
  responseType: 'json' | 'text',
  options: VerifyRetrieveOptions = {},
  requestUrl: string = canonicalUrl
): Promise<{
  status: number;
  body: T | null;
  fromCache: boolean;
  cacheRelativePath: string;
}> {
  const cacheDir = assertIsolatedVerifyCacheDir(
    options.cacheDir ?? DEFAULT_VERIFY_CACHE_DIR
  );
  const useCache = options.useCache ?? true;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 200;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;
  const extraSecrets = [
    ...(options.extraSecrets ?? []),
    options.apiKey,
    process.env.OPENALEX_API_KEY,
  ];

  const { absolutePath, relativePath } = getVerifyCacheFilePath(
    cacheDir,
    namespace,
    canonicalUrl,
    responseType
  );

  if (useCache && fs.existsSync(absolutePath)) {
    try {
      const raw = fs.readFileSync(absolutePath, 'utf8');
      const parsed = JSON.parse(raw) as VerifyCacheEnvelope<T | null>;
      if (parsed && 'status' in parsed && 'body' in parsed) {
        return {
          status: parsed.status,
          body: parsed.body,
          fromCache: true,
          cacheRelativePath: relativePath,
        };
      }
    } catch {
      // Corrupt entry; re-fetch below.
    }
  }

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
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
          fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
          const envelope: VerifyCacheEnvelope<null> = {
            cachedAt: new Date().toISOString(),
            source: namespace,
            url: redactSecrets(canonicalUrl, extraSecrets),
            status: response.status,
            body: null,
          };
          fs.writeFileSync(absolutePath, `${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
        }
        return {
          status: response.status,
          body: null,
          fromCache: false,
          cacheRelativePath: relativePath,
        };
      }

      if (response.status === 429 || (response.status >= 500 && response.status <= 599)) {
        const retryAfterMs = parseRetryAfterMs(response.headers.get('retry-after'));
        const delayMs = Math.min(10_000, retryAfterMs ?? baseDelayMs * Math.pow(2, attempt));
        lastError = new Error(
          redactSecrets(`HTTP ${response.status} from ${namespace} (${canonicalUrl})`, extraSecrets)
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
            `HTTP ${response.status} ${response.statusText} from ${namespace} (${canonicalUrl})`,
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
        fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
        const envelope: VerifyCacheEnvelope<T> = {
          cachedAt: new Date().toISOString(),
          source: namespace,
          url: redactSecrets(canonicalUrl, extraSecrets),
          status: response.status,
          body,
        };
        fs.writeFileSync(absolutePath, `${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
      }

      return {
        status: response.status,
        body,
        fromCache: false,
        cacheRelativePath: relativePath,
      };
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

  throw lastError ?? new Error(`Failed to fetch ${namespace} (${canonicalUrl})`);
}

function makeSlug(input: string, used: Set<string>, fallback: string): string {
  const base =
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || fallback;
  let candidate = base;
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `${base.slice(0, 56)}-${counter}`;
    counter += 1;
  }
  used.add(candidate);
  return candidate;
}

function sha256Text(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function clipExcerpt(text: string, maxChars: number): string {
  const cleaned = stripUnsafeText(text);
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars - 3).trimEnd()}...`;
}

function resolveFullTextMaxChars(
  maxExcerptChars: number,
  options: VerifyRetrieveOptions
): number {
  if (options.maxExcerptChars !== undefined) {
    return Math.min(options.maxExcerptChars, 2800);
  }
  return Math.max(maxExcerptChars, 2800);
}

function extractPassageOrClip(
  rawText: string,
  retrievedContentLevel: RetrievedContentLevel,
  binomialName: string | undefined,
  maxExcerptChars: number,
  options: VerifyRetrieveOptions
): string {
  if (retrievedContentLevel === 'full_text') {
    const fullTextMaxChars = resolveFullTextMaxChars(maxExcerptChars, options);
    const passages = selectRelevantPassages(rawText, {
      binomialName: binomialName ?? 'dinosaur',
      maxChars: fullTextMaxChars,
    });
    if (passages.length > 0) {
      return passages;
    }
    return clipExcerpt(rawText, fullTextMaxChars);
  }
  return clipExcerpt(rawText, maxExcerptChars);
}

function isLegacyPbdbClassicUrl(rawUrl: string): boolean {
  return /^https?:\/\/(?:www\.)?paleobiodb\.org\/classic\//i.test(rawUrl.trim());
}

function isPbdbData12JsonUrl(rawUrl: string): boolean {
  return /^https?:\/\/(?:www\.)?paleobiodb\.org\/data1\.2\/.*\.json(?:[?#]|$)/i.test(
    rawUrl.trim()
  );
}

function formatPbdbData12JsonSummary(
  rawText: string,
  sourceUrl: string
): { text: string; recordCount: number } | null {
  try {
    const parsed = JSON.parse(rawText) as {
      records?: Array<Record<string, unknown>>;
    };
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.records)) {
      return null;
    }
    const records = parsed.records;
    if (records.length === 0) {
      return {
        text: `PBDB Data1.2 JSON (${sourceUrl}): 0 records returned.`,
        recordCount: 0,
      };
    }

    const lines = records.slice(0, 10).map((rec, idx) => {
      const oid = asNonEmptyString(rec.oid) ?? (typeof rec.idn === 'number' ? String(rec.idn) : null);
      const taxon = asNonEmptyString(rec.tna) ?? asNonEmptyString(rec.idn);
      const coll =
        asNonEmptyString(rec.cid) ??
        (typeof rec.cln === 'number' ? String(rec.cln) : asNonEmptyString(rec.cln));
      const interval = asNonEmptyString(rec.oei);
      const maxMa = asNumber(rec.eag);
      const minMa = asNumber(rec.lag);
      const formation = asNonEmptyString(rec.sfm) ?? asNonEmptyString(rec.fm);
      const country = asNonEmptyString(rec.cc2);
      const state = asNonEmptyString(rec.stp);
      const lng = asNumber(rec.lng);
      const lat = asNumber(rec.lat);
      const ref = asNonEmptyString(rec.ref) ?? asNonEmptyString(rec.tit);
      const parts = [
        `#${idx + 1}`,
        oid ? `id=${oid}` : null,
        taxon ? `taxon=${stripUnsafeText(taxon)}` : null,
        coll ? `collection=${coll}` : null,
        interval ? `interval=${stripUnsafeText(interval)}` : null,
        maxMa !== null && minMa !== null ? `ageMa=${maxMa}-${minMa}` : null,
        formation ? `formation=${stripUnsafeText(formation)}` : null,
        country || state ? `location=${[state, country].filter(Boolean).join(', ')}` : null,
        lng !== null && lat !== null ? `coords=[${lng}, ${lat}]` : null,
        ref ? `ref=${stripUnsafeText(ref)}` : null,
      ].filter(Boolean);
      return parts.join(' | ');
    });

    const header = `PBDB Data1.2 JSON (${records.length} record(s) from ${sourceUrl}):`;
    return {
      text: `${header}\n${lines.join('\n')}`,
      recordCount: records.length,
    };
  } catch {
    return null;
  }
}

function buildFollowUpSearchQuery(
  kind: FollowUpRequestInput['kind'],
  target: string,
  binomialName?: string
): string {
  const cleanedTarget = target
    .replace(/\s*\/\s*PBDB\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (kind === 'verify_specimen' && binomialName) {
    return `${binomialName.trim()} ${cleanedTarget}`.trim();
  }
  return cleanedTarget || target.trim();
}

function normalizeYear(raw: unknown): number | undefined {
  const n = asNumber(raw);
  if (n === null) return undefined;
  const truncated = Math.trunc(n);
  if (truncated < 1800 || truncated > 2100) return undefined;
  return truncated;
}

export function extractStrictDoi(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  return STRICT_DOI_RE.test(cleaned) ? cleaned : null;
}

export function normalizeUrlForMatch(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    let hostname = parsed.hostname.toLowerCase();
    if (hostname === 'dx.doi.org') {
      hostname = 'doi.org';
    }
    const port = parsed.port ? `:${parsed.port}` : '';
    const pathname =
      parsed.pathname.length > 1 && parsed.pathname.endsWith('/')
        ? parsed.pathname.slice(0, -1)
        : parsed.pathname;
    return `${parsed.protocol.toLowerCase()}//${hostname}${port}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim();
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractPmcidFromWork(work: Record<string, unknown>): string | null {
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

function parseCrossrefWork(item: Record<string, unknown>): {
  doi: string | null;
  title: string | null;
  journal: string | null;
  year: number | null;
  url: string | null;
  authors: string[];
} {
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
  const year = normalizeYear(dateParts?.[0]?.[0]) ?? null;
  const url = asNonEmptyString(item.URL) ?? (doi ? `https://doi.org/${doi}` : null);
  const authors = extractCrossrefAuthors(item);
  return { doi, title, journal, year, url, authors };
}

async function fetchPrimaryWithVerifyCache(
  rawUrl: string,
  options: VerifyRetrieveOptions
): Promise<{
  ok: boolean;
  payload: PrimaryCachePayload;
  cacheRelativePath: string | null;
}> {
  const cacheDir = assertIsolatedVerifyCacheDir(
    options.cacheDir ?? DEFAULT_VERIFY_CACHE_DIR
  );
  const useCache = options.useCache ?? true;
  const extraSecrets = [
    ...(options.extraSecrets ?? []),
    options.apiKey,
    process.env.OPENALEX_API_KEY,
  ];
  const canonicalUrl = redactSecrets(rawUrl.trim(), extraSecrets);
  const { absolutePath, relativePath } = getVerifyCacheFilePath(
    cacheDir,
    'primary',
    canonicalUrl,
    'json'
  );

  if (useCache && fs.existsSync(absolutePath)) {
    try {
      const raw = fs.readFileSync(absolutePath, 'utf8');
      const parsed = JSON.parse(raw) as VerifyCacheEnvelope<PrimaryCachePayload>;
      if (parsed?.body && typeof parsed.body.status === 'number') {
        return {
          ok: parsed.body.status >= 200 && parsed.body.status < 300,
          payload: parsed.body,
          cacheRelativePath: relativePath,
        };
      }
    } catch {
      // Re-fetch on corrupt cache entry.
    }
  }

  try {
    const fetched = await fetchSafePrimarySource(rawUrl, {
      fetchImpl: options.fetchImpl,
      lookupImpl: options.lookupImpl,
      timeoutMs: options.timeoutMs,
      maxBytes: options.maxPrimaryBytes,
      userAgent: options.userAgent,
      maxTextChars: options.maxExcerptChars ? Math.max(options.maxExcerptChars * 4, 8000) : undefined,
    });

    const payload: PrimaryCachePayload = {
      url: redactSecrets(fetched.url, extraSecrets),
      finalUrl: redactSecrets(fetched.finalUrl, extraSecrets),
      status: fetched.status,
      contentType: fetched.contentType,
      sha256: fetched.sha256,
      byteLength: fetched.byteLength,
      isPdf: fetched.isPdf,
      pdfExtractionStatus: fetched.pdfExtractionStatus,
      retrievedContentLevel: fetched.retrievedContentLevel,
      text: stripUnsafeText(redactSecrets(fetched.text, extraSecrets)),
      ...(fetched.errorReason
        ? { errorReason: redactSecrets(fetched.errorReason, extraSecrets) }
        : {}),
    };

    if (useCache) {
      fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
      const envelope: VerifyCacheEnvelope<PrimaryCachePayload> = {
        cachedAt: new Date().toISOString(),
        source: 'primary',
        url: canonicalUrl,
        status: fetched.status,
        body: payload,
      };
      fs.writeFileSync(absolutePath, `${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
    }

    return {
      ok: fetched.status >= 200 && fetched.status < 300,
      payload,
      cacheRelativePath: relativePath,
    };
  } catch (err) {
    const message = redactSecrets(
      err instanceof Error ? err.message : String(err),
      extraSecrets
    );
    const payload: PrimaryCachePayload = {
      url: canonicalUrl,
      finalUrl: canonicalUrl,
      status: 0,
      contentType: 'application/octet-stream',
      sha256: '',
      byteLength: 0,
      isPdf: /\.pdf(\?|#|$)/i.test(canonicalUrl),
      pdfExtractionStatus: 'fetch_blocked_or_paywalled',
      retrievedContentLevel: 'metadata_only',
      text: '',
      errorReason: message,
    };
    return {
      ok: false,
      payload,
      cacheRelativePath: null,
    };
  }
}

function classifyPrimaryPayloadAccess(payload: PrimaryCachePayload): {
  oaStatus: OaStatus;
  accessStatus: AccessStatus;
  retrievedContentLevel: RetrievedContentLevel;
} {
  const usablePdf =
    (payload.pdfExtractionStatus === 'extracted_full_text' ||
      payload.pdfExtractionStatus === 'partially_extracted') &&
    payload.text.replace(/\s+/g, '').length >= 15;
  const usableHtml =
    !payload.isPdf &&
    payload.pdfExtractionStatus === 'not_applicable' &&
    payload.retrievedContentLevel === 'full_text';

  if (usablePdf || usableHtml) {
    return {
      oaStatus: 'open',
      accessStatus: 'open_access',
      retrievedContentLevel: 'full_text',
    };
  }
  if (payload.retrievedContentLevel === 'abstract') {
    return {
      oaStatus: 'unknown',
      accessStatus: 'abstract_only',
      retrievedContentLevel: 'abstract',
    };
  }
  if (
    payload.pdfExtractionStatus === 'fetch_blocked_or_paywalled' ||
    payload.status === 401 ||
    payload.status === 402 ||
    payload.status === 403 ||
    payload.status === 451
  ) {
    return {
      oaStatus: 'closed',
      accessStatus: 'paywalled',
      retrievedContentLevel: 'metadata_only',
    };
  }
  return {
    oaStatus: 'unknown',
    accessStatus: 'metadata_only',
    retrievedContentLevel: 'metadata_only',
  };
}

async function resolveDoiEntry(
  doi: string,
  options: VerifyRetrieveOptions,
  usedIds: Set<string>,
  maxExcerptChars: number,
  binomialName?: string
): Promise<{
  record: DoiVerificationRecord;
  manifestEntry?: SourcesManifest['sources'][number];
  evidenceBlock?: string;
  groundedUrls: string[];
}> {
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
    ).catch(() => ({ status: 0, body: null, fromCache: false, cacheRelativePath: '' })),
    fetchVerifyCached<Record<string, unknown>>(
      'openalex',
      oaCanonical,
      'json',
      options,
      oaRequest
    ).catch(() => ({ status: 0, body: null, fromCache: false, cacheRelativePath: '' })),
  ]);

  const crItem = crRes.body?.message ? parseCrossrefWork(crRes.body.message) : null;
  const crossrefFound = crRes.status >= 200 && crRes.status < 300 && crItem !== null;
  const oaWork =
    oaRes.status >= 200 && oaRes.status < 300 && oaRes.body ? oaRes.body : null;
  const openalexFound = oaWork !== null;
  const sourceId = makeSlug(`doi-${doi}`, usedIds, 'doi-source');

  if (!crossrefFound && !openalexFound) {
    const excerpt = `DOI "${doi}" returned not found/unresolvable in both Crossref and OpenAlex.`;
    return {
      record: {
        doi,
        validFormat: true,
        crossrefFound: false,
        openalexFound: false,
        title: null,
        year: null,
        journal: null,
        resolvedUrl: null,
        oaStatus: 'unknown',
        accessStatus: 'unresolvable',
        retrievedContentLevel: 'metadata_only',
        pdfExtractionStatus: 'not_applicable',
        contentSha256: null,
        extractedCharCount: 0,
        excerpt,
        sourceId,
      },
      groundedUrls: [],
    };
  }

  const title =
    crItem?.title ??
    asNonEmptyString(oaWork?.title ?? oaWork?.display_name) ??
    `DOI ${doi}`;
  const year =
    crItem?.year ?? normalizeYear(oaWork?.publication_year) ?? null;
  const journal =
    crItem?.journal ??
    asNonEmptyString(
      ((oaWork?.primary_location as Record<string, unknown> | undefined)?.source as
        | Record<string, unknown>
        | undefined)?.display_name
    );
  const authors = crossrefFound && crItem?.doi?.toLowerCase() === doi.toLowerCase()
    ? crItem.authors : [];
  const citationLabel = formatAuthorCitationLabel(authors, year);

  const oaObj = (oaWork?.open_access as Record<string, unknown> | undefined) ?? {};
  const isOa = oaObj.is_oa === true;
  const oaStatusRaw = asNonEmptyString(oaObj.oa_status)?.toLowerCase();
  const bestOa = oaWork?.best_oa_location as Record<string, unknown> | undefined;
  const primaryLoc = oaWork?.primary_location as Record<string, unknown> | undefined;
  const oaPdfUrl = asNonEmptyString(bestOa?.pdf_url) ?? asNonEmptyString(primaryLoc?.pdf_url);
  const oaLandingUrl =
    asNonEmptyString(bestOa?.landing_page_url ?? bestOa?.url_for_landing_page) ??
    asNonEmptyString(primaryLoc?.landing_page_url);
  const resolvedUrl =
    oaLandingUrl ?? crItem?.url ?? `https://doi.org/${doi}`;

  const abstractText = oaWork
    ? reconstructOpenAlexAbstract(
        oaWork.abstract_inverted_index as Record<string, number[]> | undefined
      ) ?? (stripUnsafeText(asNonEmptyString(oaWork.abstract) ?? '') || null)
    : null;

  let oaStatus: OaStatus = isOa ? 'open' : oaStatusRaw === 'closed' ? 'closed' : 'unknown';
  let accessStatus: AccessStatus = abstractText
    ? isOa
      ? 'abstract_only'
      : 'paywalled'
    : oaStatus === 'closed'
      ? 'paywalled'
      : 'metadata_only';
  let retrievedContentLevel: RetrievedContentLevel = abstractText
    ? 'abstract'
    : 'metadata_only';
  let pdfExtractionStatus: PdfExtractionStatus = 'not_applicable';
  let contentSha256: string | null = abstractText ? sha256Text(abstractText) : null;
  let extractedCharCount = abstractText ? abstractText.length : 0;
  let cacheRelativePath: string | null =
    oaRes.cacheRelativePath || crRes.cacheRelativePath || null;
  let excerpt =
    abstractText ??
    (oaStatus === 'closed'
      ? `[PAYWALLED / CLOSED-ACCESS] (${title}); no open-access full text or abstract available.`
      : `Bibliographic record (${journal ?? 'unknown journal'}, ${year ?? 'n.d.'}): ${title}.`);

  const pmcid = oaWork ? extractPmcidFromWork(oaWork) : null;
  if (pmcid) {
    const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
      pmcid
    )}/fullTextXML`;
    try {
      const epmcRes = await fetchVerifyCached<string>(
        'europepmc',
        epmcUrl,
        'text',
        options
      );
      if (epmcRes.body) {
        const extracted = extractTextFromHtmlOrXml(epmcRes.body, 'application/xml');
        if (!extracted.paywalled && extracted.text.length > 0) {
          oaStatus = 'open';
          accessStatus = extracted.contentLevel === 'full_text' ? 'open_access' : 'abstract_only';
          retrievedContentLevel = extracted.contentLevel;
          pdfExtractionStatus = 'not_applicable';
          contentSha256 = sha256Text(epmcRes.body);
          extractedCharCount = extracted.text.length;
          cacheRelativePath = epmcRes.cacheRelativePath;
          excerpt = extractPassageOrClip(
            extracted.text,
            retrievedContentLevel,
            binomialName,
            maxExcerptChars,
            options
          );
        }
      }
    } catch {
      // Keep abstract/metadata fallback when JATS XML fetch fails.
    }
  }

  if (retrievedContentLevel !== 'full_text' && oaPdfUrl && isOa) {
    const fetched = await fetchPrimaryWithVerifyCache(oaPdfUrl, options);
    pdfExtractionStatus = fetched.payload.pdfExtractionStatus;
    if (fetched.cacheRelativePath) {
      cacheRelativePath = fetched.cacheRelativePath;
    }
    const classified = classifyPrimaryPayloadAccess(fetched.payload);
    if (classified.retrievedContentLevel === 'full_text') {
      oaStatus = 'open';
      accessStatus = 'open_access';
      retrievedContentLevel = 'full_text';
      contentSha256 = fetched.payload.sha256 || sha256Text(fetched.payload.text);
      extractedCharCount = fetched.payload.text.length;
      excerpt = extractPassageOrClip(
        fetched.payload.text,
        'full_text',
        binomialName,
        maxExcerptChars,
        options
      );
    }
  }

  const groundedUrls = Array.from(
    new Set(
      [
        `https://doi.org/${doi}`,
        resolvedUrl,
        crItem?.url,
        oaLandingUrl,
        oaPdfUrl,
      ].filter((u): u is string => Boolean(u && isValidHttpUrl(u)))
    )
  );

  const now = new Date().toISOString();
  const manifestEntry: SourcesManifest['sources'][number] = {
    id: sourceId,
    title: stripUnsafeText(title),
    url: isValidHttpUrl(resolvedUrl) ? resolvedUrl : `https://doi.org/${doi}`,
    doi,
    ...(year !== null ? { year } : {}),
    ...(authors.length > 0 ? { authors } : {}),
    ...(citationLabel ? { citationLabel } : {}),
    oaStatus,
    accessStatus,
    retrievedContentLevel,
    pdfExtractionStatus,
    contentSha256,
    extractedCharCount,
    cacheRelativePath,
    retrievedAt: now,
  };

  const finalExcerptMaxChars =
    retrievedContentLevel === 'full_text'
      ? resolveFullTextMaxChars(maxExcerptChars, options)
      : maxExcerptChars;
  const finalExcerpt = clipExcerpt(excerpt, finalExcerptMaxChars);

  const evidenceBlock = wrapUntrustedEvidence(
    sourceId,
    contentSha256 ?? 'metadata',
    `Title: ${title} | DOI: ${doi}${citationLabel ? ` | Citation: ${citationLabel}` : ''} | Access: ${accessStatus} (${retrievedContentLevel})\n${finalExcerpt}`
  );

  return {
    record: {
      doi,
      validFormat: true,
      crossrefFound,
      openalexFound,
      title,
      year,
      journal,
      ...(authors.length > 0 ? { authors } : {}),
      ...(citationLabel ? { citationLabel } : {}),
      resolvedUrl,
      oaStatus,
      accessStatus,
      retrievedContentLevel,
      pdfExtractionStatus,
      contentSha256,
      extractedCharCount,
      excerpt: finalExcerpt,
      sourceId,
    },
    manifestEntry,
    evidenceBlock,
    groundedUrls,
  };
}

async function resolvePrimaryUrlEntry(
  rawUrl: string,
  options: VerifyRetrieveOptions,
  usedIds: Set<string>,
  maxExcerptChars: number,
  labelHint?: string
): Promise<{
  record: PrimaryUrlCheckRecord;
  manifestEntry?: SourcesManifest['sources'][number];
  evidenceBlock?: string;
  groundedUrls: string[];
}> {
  const sourceId = makeSlug(
    labelHint || rawUrl,
    usedIds,
    'primary-url'
  );

  if (isLegacyPbdbClassicUrl(rawUrl)) {
    const errorReason =
      'Deprecated legacy paleobiodb.org/classic/ URL; use paleobiodb.org/data1.2/*.json API instead.';
    const excerpt = `Primary URL (${rawUrl}) rejected: ${errorReason}`;
    const evidenceBlock = wrapUntrustedEvidence(
      sourceId,
      'deprecated-pbdb-classic',
      `URL: ${rawUrl} | Status: deprecated | Access: metadata_only\n${excerpt}`
    );
    return {
      record: {
        url: rawUrl,
        finalUrl: rawUrl,
        resolved: false,
        status: null,
        oaStatus: 'unknown',
        accessStatus: 'metadata_only',
        retrievedContentLevel: 'metadata_only',
        pdfExtractionStatus: 'not_applicable',
        contentSha256: null,
        extractedCharCount: 0,
        excerpt,
        sourceId,
        errorReason,
      },
      evidenceBlock,
      groundedUrls: [],
    };
  }

  const fetched = await fetchPrimaryWithVerifyCache(rawUrl, options);
  const classified = classifyPrimaryPayloadAccess(fetched.payload);
  const resolved = fetched.ok;

  let displayText = fetched.payload.text;
  let oaStatus = classified.oaStatus;
  let accessStatus = classified.accessStatus;
  let retrievedContentLevel = classified.retrievedContentLevel;

  if (
    resolved &&
    (isPbdbData12JsonUrl(rawUrl) || isPbdbData12JsonUrl(fetched.payload.finalUrl))
  ) {
    const pbdbFormatted = formatPbdbData12JsonSummary(
      fetched.payload.text,
      fetched.payload.finalUrl || rawUrl
    );
    if (pbdbFormatted) {
      displayText = pbdbFormatted.text;
      if (pbdbFormatted.recordCount > 0) {
        oaStatus = 'open';
        accessStatus = 'open_access';
        retrievedContentLevel = 'full_text';
      } else {
        oaStatus = 'open';
        accessStatus = 'metadata_only';
        retrievedContentLevel = 'metadata_only';
      }
    }
  }

  const contentSha256 =
    fetched.payload.sha256 && /^[a-f0-9]{64}$/.test(fetched.payload.sha256)
      ? fetched.payload.sha256
      : displayText.length > 0
        ? sha256Text(displayText)
        : null;
  const extractedCharCount =
    retrievedContentLevel === 'full_text' ||
    retrievedContentLevel === 'abstract'
      ? displayText.length
      : 0;
  const excerpt =
    displayText.length > 0
      ? clipExcerpt(displayText, maxExcerptChars)
      : fetched.payload.errorReason
        ? `Primary URL (${rawUrl}) could not be verified: ${fetched.payload.errorReason}`
        : `Primary URL (${rawUrl}) yielded ${retrievedContentLevel}.`;

  const title = stripUnsafeText(
    labelHint ||
      (isValidHttpUrl(rawUrl) ? `Primary source (${new URL(rawUrl).hostname})` : rawUrl)
  );

  const manifestEntry: SourcesManifest['sources'][number] | undefined = isValidHttpUrl(
    fetched.payload.finalUrl
  )
    ? {
        id: sourceId,
        title,
        url: fetched.payload.finalUrl,
        oaStatus,
        accessStatus,
        retrievedContentLevel,
        pdfExtractionStatus: fetched.payload.pdfExtractionStatus,
        contentSha256,
        extractedCharCount,
        cacheRelativePath: fetched.cacheRelativePath,
        retrievedAt: new Date().toISOString(),
      }
    : undefined;

  const evidenceBlock = wrapUntrustedEvidence(
    sourceId,
    contentSha256 ?? 'metadata',
    `URL: ${fetched.payload.finalUrl} | Status: ${fetched.payload.status} | Access: ${accessStatus}\n${excerpt}`
  );

  const groundedUrls = resolved
    ? Array.from(
        new Set(
          [rawUrl, fetched.payload.finalUrl].filter((u) => isValidHttpUrl(u))
        )
      )
    : [];

  return {
    record: {
      url: rawUrl,
      finalUrl: fetched.payload.finalUrl,
      resolved,
      status: fetched.payload.status || null,
      oaStatus,
      accessStatus,
      retrievedContentLevel,
      pdfExtractionStatus: fetched.payload.pdfExtractionStatus,
      contentSha256,
      extractedCharCount,
      excerpt,
      sourceId,
      ...(fetched.payload.errorReason ? { errorReason: fetched.payload.errorReason } : {}),
    },
    manifestEntry,
    evidenceBlock,
    groundedUrls,
  };
}

export function buildCounterEvidenceQuery(binomialName: string): string {
  return `"${binomialName.trim()}" AND (debate OR reassessment OR phylogeny OR critique OR ontogeny)`;
}

// Preserve structured authors even when a duplicate Europe PMC hit is skipped.
function europePmcAttribution(
  items: Record<string, unknown>[],
  doi: string | null,
  fallbackYear: unknown
) {
  const item = doi && items.find((hit) => normalizeDoi(hit.doi)?.toLowerCase() === doi.toLowerCase());
  return structuredAttribution(item || undefined, fallbackYear);
}

function structuredAttribution(item: Record<string, unknown> | undefined, fallbackYear?: unknown) {
  const authors = item ? extractEuropePmcAuthors(item) : [];
  const year = normalizeYear(item?.pubYear) ?? normalizeYear(fallbackYear);
  const citationLabel = formatAuthorCitationLabel(authors, year);
  return {
    ...(year ? { year } : {}),
    ...(authors.length ? { authors, citationLabel } : {}),
  };
}

async function searchCounterEvidence(
  binomialName: string,
  options: VerifyRetrieveOptions,
  usedIds: Set<string>,
  maxExcerptChars: number
): Promise<{
  query: string;
  records: CounterEvidenceRecord[];
  manifestEntries: SourcesManifest['sources'];
  evidenceBlocks: string[];
  groundedUrls: string[];
}> {
  const query = buildCounterEvidenceQuery(binomialName);
  const limit = Math.min(options.limit ?? 5, 8);
  const apiKey = options.apiKey ?? process.env.OPENALEX_API_KEY;

  const oaCanonical = `https://api.openalex.org/works?search=${encodeURIComponent(
    query
  )}&per-page=${limit}&sort=relevance_score:desc`;
  const oaRequest =
    apiKey && apiKey.trim().length > 0
      ? `${oaCanonical}&api_key=${encodeURIComponent(apiKey.trim())}`
      : oaCanonical;

  const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
    query
  )}&resultType=core&format=json&pageSize=${limit}`;

  const [oaRes, epmcRes] = await Promise.all([
    fetchVerifyCached<{ results?: Array<Record<string, unknown>> }>(
      'openalex',
      oaCanonical,
      'json',
      options,
      oaRequest
    ).catch(() => ({ status: 0, body: null, fromCache: false, cacheRelativePath: '' })),
    fetchVerifyCached<{ resultList?: { result?: Array<Record<string, unknown>> } }>(
      'europepmc',
      epmcUrl,
      'json',
      options
    ).catch(() => ({ status: 0, body: null, fromCache: false, cacheRelativePath: '' })),
  ]);

  const seenKeys = new Set<string>();
  const records: CounterEvidenceRecord[] = [];
  const manifestEntries: SourcesManifest['sources'] = [];
  const evidenceBlocks: string[] = [];
  const groundedUrls: string[] = [];

  for (const work of oaRes.body?.results ?? []) {
    const title = stripUnsafeText(asNonEmptyString(work.title ?? work.display_name) ?? '');
    if (!title) continue;

    const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
    const journal = asNonEmptyString(
      (primaryLoc?.source as Record<string, unknown> | undefined)?.display_name
    );
    const abstractText =
      reconstructOpenAlexAbstract(
        work.abstract_inverted_index as Record<string, number[]> | undefined
      ) ?? (asNonEmptyString(work.abstract) ? stripUnsafeText(String(work.abstract)) : null);

    if (!scorePaleontologyWork(binomialName, title, abstractText, journal).accepted) {
      continue;
    }

    const doi = normalizeDoi(work.doi);
    const dedupeKey = doi ? `doi:${doi.toLowerCase()}` : `title:${title.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const bestOa = work.best_oa_location as Record<string, unknown> | undefined;
    const url =
      asNonEmptyString(bestOa?.landing_page_url ?? bestOa?.url_for_landing_page) ??
      asNonEmptyString(primaryLoc?.landing_page_url) ??
      (doi ? `https://doi.org/${doi}` : asNonEmptyString(work.id) ?? 'https://openalex.org');

    const oaObj = (work.open_access as Record<string, unknown> | undefined) ?? {};
    const isOa = oaObj.is_oa === true;
    const oaStatus: OaStatus = isOa ? 'open' : oaObj.is_oa === false ? 'closed' : 'unknown';
    const attribution = europePmcAttribution(
      epmcRes.body?.resultList?.result ?? [], doi, work.publication_year
    );
    const displayNames = Array.isArray(work.authorships)
      ? work.authorships.slice(0, 3).map((entry) => asNonEmptyString(entry?.author?.display_name)).filter(Boolean)
      : [];
    const sourceId = makeSlug(`counter-oa-${title}`, usedIds, 'counter-oa');

    let accessStatus: AccessStatus = abstractText
      ? isOa
        ? 'abstract_only'
        : 'paywalled'
      : oaStatus === 'closed'
        ? 'paywalled'
        : 'metadata_only';
    let retrievedContentLevel: RetrievedContentLevel = abstractText
      ? 'abstract'
      : 'metadata_only';
    let contentSha256 = abstractText ? sha256Text(abstractText) : null;
    let extractedCharCount = abstractText ? abstractText.length : 0;
    let excerpt =
      abstractText ?? `Counter-evidence bibliographic hit: ${title} (${attribution.year ?? 'n.d.'}).`;
    let cacheRelativePath = oaRes.cacheRelativePath || null;

    const pmcid = extractPmcidFromWork(work);
    if (pmcid) {
      const fullXmlUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
        pmcid
      )}/fullTextXML`;
      try {
        const xmlRes = await fetchVerifyCached<string>('europepmc', fullXmlUrl, 'text', options);
        if (xmlRes.body) {
          const extracted = extractTextFromHtmlOrXml(xmlRes.body, 'application/xml');
          if (!extracted.paywalled && extracted.text.length > 0) {
            accessStatus = extracted.contentLevel === 'full_text' ? 'open_access' : 'abstract_only';
            retrievedContentLevel = extracted.contentLevel;
            contentSha256 = sha256Text(xmlRes.body);
            extractedCharCount = extracted.text.length;
            excerpt = extractPassageOrClip(
              extracted.text,
              retrievedContentLevel,
              binomialName,
              maxExcerptChars,
              options
            );
            cacheRelativePath = xmlRes.cacheRelativePath;
          }
        }
      } catch {
        // Keep abstract fallback.
      }
    }

    const clippedExcerpt = clipExcerpt(
      excerpt,
      retrievedContentLevel === 'full_text'
        ? resolveFullTextMaxChars(maxExcerptChars, options)
        : maxExcerptChars
    );
    records.push({
      sourceId,
      provider: 'openalex',
      title,
      doi,
      url,
      year: attribution.year ?? null,
      ...attribution,
      oaStatus,
      accessStatus,
      retrievedContentLevel,
      pdfExtractionStatus: 'not_applicable',
      contentSha256,
      extractedCharCount,
      excerpt: clippedExcerpt,
    });

    if (isValidHttpUrl(url)) {
      groundedUrls.push(url);
      if (doi) groundedUrls.push(`https://doi.org/${doi}`);
      manifestEntries.push({
        id: sourceId,
        title,
        url,
        ...(doi ? { doi } : {}),
        ...attribution,
        oaStatus,
        accessStatus,
        retrievedContentLevel,
        pdfExtractionStatus: 'not_applicable',
        contentSha256,
        extractedCharCount,
        cacheRelativePath,
        retrievedAt: new Date().toISOString(),
      });
    }

    evidenceBlocks.push(
      wrapUntrustedEvidence(
        sourceId,
        contentSha256 ?? 'metadata',
        `Counter-evidence (OpenAlex): ${title}${attribution.citationLabel ? ` | Citation (Europe PMC): ${attribution.citationLabel}` : ''}${displayNames.length ? ` | Author display names (up to 3): ${displayNames.join('; ')}` : ''}${doi ? ` | DOI: ${doi}` : ''}\n${clippedExcerpt}`
      )
    );
  }

  for (const item of epmcRes.body?.resultList?.result ?? []) {
    const title = stripUnsafeText(asNonEmptyString(item.title) ?? '');
    if (!title) continue;
    const journal = asNonEmptyString(item.journalTitle);
    const abstractText = asNonEmptyString(item.abstractText)
      ? stripUnsafeText(String(item.abstractText))
      : null;

    if (!scorePaleontologyWork(binomialName, title, abstractText, journal).accepted) {
      continue;
    }

    const doi = normalizeDoi(item.doi);
    const dedupeKey = doi ? `doi:${doi.toLowerCase()}` : `title:${title.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const pmcidRaw = asNonEmptyString(item.pmcid);
    const pmcid = pmcidRaw
      ? pmcidRaw.toUpperCase().startsWith('PMC')
        ? pmcidRaw.toUpperCase()
        : `PMC${pmcidRaw}`
      : null;
    const isOpen = String(item.isOpenAccess ?? '').toUpperCase() === 'Y';
    const oaStatus: OaStatus = isOpen ? 'open' : item.isOpenAccess ? 'closed' : 'unknown';
    const year = normalizeYear(item.pubYear) ?? null;
    const authors = extractEuropePmcAuthors(item);
    const citationLabel = formatAuthorCitationLabel(authors, year);
    const url =
      (pmcid ? `https://europepmc.org/article/PMC/${pmcid}` : null) ??
      (doi ? `https://doi.org/${doi}` : `https://europepmc.org/search?query=${encodeURIComponent(query)}`);
    const sourceId = makeSlug(`counter-epmc-${title}`, usedIds, 'counter-epmc');

    let accessStatus: AccessStatus = abstractText
      ? isOpen
        ? 'abstract_only'
        : 'paywalled'
      : oaStatus === 'closed'
        ? 'paywalled'
        : 'metadata_only';
    let retrievedContentLevel: RetrievedContentLevel = abstractText
      ? 'abstract'
      : 'metadata_only';
    let contentSha256 = abstractText ? sha256Text(abstractText) : null;
    let extractedCharCount = abstractText ? abstractText.length : 0;
    let excerpt =
      abstractText ?? `Counter-evidence Europe PMC hit: ${title} (${year ?? 'n.d.'}).`;
    let cacheRelativePath = epmcRes.cacheRelativePath || null;

    if (pmcid && isOpen) {
      const fullXmlUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
        pmcid
      )}/fullTextXML`;
      try {
        const xmlRes = await fetchVerifyCached<string>('europepmc', fullXmlUrl, 'text', options);
        if (xmlRes.body) {
          const extracted = extractTextFromHtmlOrXml(xmlRes.body, 'application/xml');
          if (!extracted.paywalled && extracted.text.length > 0) {
            accessStatus = extracted.contentLevel === 'full_text' ? 'open_access' : 'abstract_only';
            retrievedContentLevel = extracted.contentLevel;
            contentSha256 = sha256Text(xmlRes.body);
            extractedCharCount = extracted.text.length;
            excerpt = extractPassageOrClip(
              extracted.text,
              retrievedContentLevel,
              binomialName,
              maxExcerptChars,
              options
            );
            cacheRelativePath = xmlRes.cacheRelativePath;
          }
        }
      } catch {
        // Keep abstract fallback.
      }
    }

    const clippedExcerpt = clipExcerpt(
      excerpt,
      retrievedContentLevel === 'full_text'
        ? resolveFullTextMaxChars(maxExcerptChars, options)
        : maxExcerptChars
    );
    records.push({
      sourceId,
      provider: 'europepmc',
      title,
      doi,
      url,
      year,
      ...(authors.length > 0 ? { authors } : {}),
      ...(citationLabel ? { citationLabel } : {}),
      oaStatus,
      accessStatus,
      retrievedContentLevel,
      pdfExtractionStatus: 'not_applicable',
      contentSha256,
      extractedCharCount,
      excerpt: clippedExcerpt,
    });

    if (isValidHttpUrl(url)) {
      groundedUrls.push(url);
      if (doi) groundedUrls.push(`https://doi.org/${doi}`);
      manifestEntries.push({
        id: sourceId,
        title,
        url,
        ...(doi ? { doi } : {}),
        ...(year !== null ? { year } : {}),
        ...(authors.length > 0 ? { authors } : {}),
        ...(citationLabel ? { citationLabel } : {}),
        oaStatus,
        accessStatus,
        retrievedContentLevel,
        pdfExtractionStatus: 'not_applicable',
        contentSha256,
        extractedCharCount,
        cacheRelativePath,
        retrievedAt: new Date().toISOString(),
      });
    }

    evidenceBlocks.push(
      wrapUntrustedEvidence(
        sourceId,
        contentSha256 ?? 'metadata',
        `Counter-evidence (Europe PMC): ${title}${citationLabel ? ` | Citation: ${citationLabel}` : ''}${doi ? ` | DOI: ${doi}` : ''}\n${clippedExcerpt}`
      )
    );
  }

  return {
    query,
    records,
    manifestEntries,
    evidenceBlocks,
    groundedUrls: Array.from(new Set(groundedUrls)),
  };
}

function collectDraftCitations(draft: ResearchDraft): {
  dois: string[];
  malformedDois: string[];
  nonDoiUrls: Array<{ url: string; label?: string }>;
} {
  const dois = new Set<string>();
  const malformedDois = new Set<string>();
  const nonDoiUrls = new Map<string, string | undefined>();

  const inspectCitation = (cit: { label?: string; url?: string; doi?: string }) => {
    const rawDoi = cit.doi?.trim();
    if (rawDoi) {
      const validDoi = extractStrictDoi(rawDoi);
      if (validDoi) {
        dois.add(validDoi);
      } else {
        malformedDois.add(rawDoi);
      }
    }

    const rawUrl = cit.url?.trim();
    if (rawUrl) {
      const isDoiOrg = /^https?:\/\/(?:dx\.)?doi\.org\//i.test(rawUrl);
      if (isDoiOrg) {
        const extracted = extractStrictDoi(rawUrl);
        if (extracted) {
          dois.add(extracted);
        } else {
          malformedDois.add(rawUrl);
        }
      } else if (isValidHttpUrl(rawUrl)) {
        if (!nonDoiUrls.has(rawUrl)) {
          nonDoiUrls.set(rawUrl, cit.label);
        }
      }
    }
  };

  for (const c of draft.citations) inspectCitation(c);
  for (const c of draft.summary.scientificEvaluation.citations) inspectCitation(c);
  for (const c of draft.summary.nameDetails?.citations ?? []) inspectCitation(c);
  for (const ch of draft.story.chapters) {
    for (const cl of ch.claims) {
      for (const c of cl.citations) inspectCitation(c);
    }
  }
  for (const sp of draft.specimens) {
    for (const c of sp.scientificEvaluation.citations) inspectCitation(c);
  }

  return {
    dois: Array.from(dois),
    malformedDois: Array.from(malformedDois),
    nonDoiUrls: Array.from(nonDoiUrls.entries()).map(([url, label]) => ({ url, label })),
  };
}

export function collectPbdbGroundedUrls(pbdb: PbdbIngestResult | null): string[] {
  if (!pbdb) return [];
  const urls = new Set<string>();
  for (const spec of pbdb.specimenLeads) {
    if (isValidHttpUrl(spec.sourceUrl)) {
      urls.add(spec.sourceUrl);
    }
  }
  for (const occ of pbdb.occurrenceLeads) {
    if (/^\d+$/.test(occ.occurrenceId)) {
      urls.add(
        `https://paleobiodb.org/data1.2/occs/single.json?id=${occ.occurrenceId}&show=coords,loc,strat,ages,ref`
      );
    }
    if (occ.collectionId && /^\d+$/.test(occ.collectionId)) {
      urls.add(
        `https://paleobiodb.org/data1.2/colls/single.json?id=${occ.collectionId}&show=loc,paleoloc,strat,ages,ref`
      );
    }
  }
  for (const coll of pbdb.collections) {
    if (/^\d+$/.test(coll.collectionId)) {
      urls.add(
        `https://paleobiodb.org/data1.2/colls/single.json?id=${coll.collectionId}&show=loc,paleoloc,strat,ages,ref`
      );
    }
  }
  return Array.from(urls);
}

export function computeSourcesManifestDigest(manifest: SourcesManifest): string {
  const stableSources = manifest.sources
    .map(({ retrievedAt: _retrievedAt, ...rest }) => rest)
    .sort((a, b) => a.id.localeCompare(b.id));
  return canonicalSha256({
    schemaVersion: manifest.schemaVersion,
    speciesSlug: manifest.speciesSlug,
    sources: stableSources,
  });
}

/**
 * Independently retrieves evidence for verification into `.cache/research/verify/`.
 * Never reads `.cache/research/ingest/` or `seed-dossier.json`.
 */
export async function retrieveVerificationEvidence(
  draft: ResearchDraft,
  options: VerifyRetrieveOptions = {}
): Promise<VerificationEvidenceBundle> {
  const cacheDir = assertIsolatedVerifyCacheDir(
    options.cacheDir ?? DEFAULT_VERIFY_CACHE_DIR
  );
  const maxExcerptChars = options.maxExcerptChars ?? 1600;
  const scopedOptions: VerifyRetrieveOptions = { ...options, cacheDir };
  const usedIds = new Set<string>();

  const { dois, malformedDois, nonDoiUrls } = collectDraftCitations(draft);

  const [pbdbOutcome, doiOutcomes, primaryOutcomes, counterOutcome] =
    await Promise.all([
      fetchPbdbData(draft.summary.binomialName, scopedOptions)
        .then((data) => ({ data, error: undefined as string | undefined }))
        .catch((err: unknown) => ({
          data: null as PbdbIngestResult | null,
          error: err instanceof Error ? err.message : String(err),
        })),
      Promise.all(
        dois.map((doi) =>
          resolveDoiEntry(
            doi,
            scopedOptions,
            usedIds,
            maxExcerptChars,
            draft.summary.binomialName
          )
        )
      ),
      Promise.all(
        nonDoiUrls.map((entry) =>
          resolvePrimaryUrlEntry(
            entry.url,
            scopedOptions,
            usedIds,
            maxExcerptChars,
            entry.label
          )
        )
      ),
      searchCounterEvidence(
        draft.summary.binomialName,
        scopedOptions,
        usedIds,
        maxExcerptChars
      ),
    ]);

  const doiChecks: DoiVerificationRecord[] = doiOutcomes.map((o) => o.record);
  for (const badDoi of malformedDois) {
    doiChecks.push({
      doi: badDoi,
      validFormat: false,
      crossrefFound: false,
      openalexFound: false,
      title: null,
      year: null,
      journal: null,
      resolvedUrl: null,
      oaStatus: 'unknown',
      accessStatus: 'unresolvable',
      retrievedContentLevel: 'metadata_only',
      pdfExtractionStatus: 'not_applicable',
      contentSha256: null,
      extractedCharCount: 0,
      excerpt: `Malformed DOI "${badDoi}" failed strict DOI format validation.`,
      sourceId: makeSlug(`bad-doi-${badDoi}`, usedIds, 'bad-doi'),
    });
  }

  const primaryUrlChecks = primaryOutcomes.map((o) => o.record);
  const manifestSources: SourcesManifest['sources'] = [];
  const evidenceBlocks: string[] = [];
  const groundedUrls = new Set<string>(collectPbdbGroundedUrls(pbdbOutcome.data));

  for (const o of doiOutcomes) {
    if (o.manifestEntry) manifestSources.push(o.manifestEntry);
    if (o.evidenceBlock) evidenceBlocks.push(o.evidenceBlock);
    for (const u of o.groundedUrls) groundedUrls.add(u);
  }
  for (const o of primaryOutcomes) {
    if (o.manifestEntry) manifestSources.push(o.manifestEntry);
    if (o.evidenceBlock) evidenceBlocks.push(o.evidenceBlock);
    for (const u of o.groundedUrls) groundedUrls.add(u);
  }
  for (const entry of counterOutcome.manifestEntries) {
    manifestSources.push(entry);
  }
  for (const block of counterOutcome.evidenceBlocks) {
    evidenceBlocks.push(block);
  }
  for (const u of counterOutcome.groundedUrls) {
    groundedUrls.add(u);
  }

  if (pbdbOutcome.data) {
    const pbdbSummary = [
      `Taxon: ${pbdbOutcome.data.taxonName ?? pbdbOutcome.data.binomialName}`,
      `Occurrences: ${pbdbOutcome.data.occurrenceCount}`,
      `PrimaryAgeWindowMa: ${
        pbdbOutcome.data.ageStats
          ? `[${pbdbOutcome.data.ageStats.primaryWindowMa[0]}, ${pbdbOutcome.data.ageStats.primaryWindowMa[1]}]`
          : 'unavailable'
      }`,
      `Formations: ${pbdbOutcome.data.formations.slice(0, 12).join(', ') || 'none'}`,
      `Countries: ${pbdbOutcome.data.countries.join(', ') || 'none'}`,
      `Specimens: ${pbdbOutcome.data.specimenLeads
        .slice(0, 8)
        .map((s) => `${s.catalogNumber} (${s.formation ?? 'unknown'}; ${s.sourceUrl})`)
        .join('; ') || 'none'}`,
    ].join('\n');
    const pbdbSha = sha256Text(pbdbSummary);
    evidenceBlocks.unshift(wrapUntrustedEvidence('pbdb-independent', pbdbSha, pbdbSummary));
  }

  const sourcesManifest = SourcesManifestSchema.parse({
    schemaVersion: 1,
    speciesSlug: draft.speciesSlug,
    generatedAt: new Date().toISOString(),
    sources: manifestSources,
  });
  const sourcesManifestDigest = computeSourcesManifestDigest(sourcesManifest);

  const notes: string[] = [
    `Isolated verify cache: ${cacheDir}`,
    `DOI checks: total=${doiChecks.length}, unresolvable=${doiChecks.filter((d) => d.accessStatus === 'unresolvable').length}.`,
    `Primary non-DOI URLs: checked=${primaryUrlChecks.length}, resolved=${primaryUrlChecks.filter((p) => p.resolved).length}.`,
    `Counter-evidence works retrieved: ${counterOutcome.records.length}.`,
    pbdbOutcome.data
      ? `PBDB independent query: occurrences=${pbdbOutcome.data.occurrenceCount}, specimens=${pbdbOutcome.data.specimenLeads.length}.`
      : `PBDB query failed: ${pbdbOutcome.error ?? 'unknown error'}.`,
  ];

  return {
    speciesSlug: draft.speciesSlug,
    binomialName: draft.summary.binomialName,
    targetSnapshotId: draft.targetSnapshotId,
    cacheDir,
    retrievedAt: sourcesManifest.generatedAt,
    counterEvidenceQuery: counterOutcome.query,
    pbdb: pbdbOutcome.data,
    ...(pbdbOutcome.error ? { pbdbError: pbdbOutcome.error } : {}),
    doiChecks,
    primaryUrlChecks,
    counterEvidence: counterOutcome.records,
    groundedSourceUrls: Array.from(groundedUrls),
    sourcesManifest,
    sourcesManifestDigest,
    evidenceBlocks,
    notes,
  };
}

/**
 * Bounded verifier follow-up retrieval:
 * - At most `DEFAULT_MAX_FOLLOW_UP_ROUNDS` (1) round.
 * - At most `DEFAULT_MAX_FOLLOW_UP_REQUESTS` (3) requests per round.
 * - Writes exclusively to the isolated verify cache.
 */
export async function executeFollowUpRequests(
  requests: readonly FollowUpRequestInput[],
  options: FollowUpRetrieveOptions = {}
): Promise<FollowUpRetrieveResult> {
  const cacheDir = assertIsolatedVerifyCacheDir(
    options.cacheDir ?? DEFAULT_VERIFY_CACHE_DIR
  );
  const maxRounds = Math.max(
    0,
    Math.min(options.maxRounds ?? DEFAULT_MAX_FOLLOW_UP_ROUNDS, DEFAULT_MAX_FOLLOW_UP_ROUNDS)
  );
  const round = options.round ?? 1;
  const roundsExecutedSoFar = options.roundsExecutedSoFar ?? 0;

  if (round > maxRounds || roundsExecutedSoFar >= maxRounds) {
    return {
      executedCount: 0,
      truncatedCount: requests.length,
      roundCapReached: true,
      outcomes: [],
      sources: [],
      evidenceBlocks: [],
      groundedSourceUrls: [],
      doiChecks: [],
      primaryUrlChecks: [],
      notes: [],
    };
  }

  const maxRequests = Math.max(
    0,
    Math.min(
      options.maxRequests ?? DEFAULT_MAX_FOLLOW_UP_REQUESTS,
      DEFAULT_MAX_FOLLOW_UP_REQUESTS
    )
  );
  const seenDois = new Set<string>(
    Array.from(options.existingDois ?? []).map((d) => d.toLowerCase())
  );
  const notes: string[] = [];
  const dedupedRequests: FollowUpRequestInput[] = [];
  for (const req of requests) {
    if (req.kind === 'check_doi') {
      const normalized = extractStrictDoi(req.target.trim());
      if (normalized && seenDois.has(normalized.toLowerCase())) {
        notes.push(
          `Skipped duplicate follow-up check_doi for already-inspected DOI "${normalized}".`
        );
        continue;
      }
      if (normalized) {
        seenDois.add(normalized.toLowerCase());
      }
    }
    dedupedRequests.push(req);
  }

  const boundedRequests = dedupedRequests.slice(0, maxRequests);
  const truncatedCount = Math.max(0, dedupedRequests.length - boundedRequests.length);
  const maxExcerptChars = options.maxExcerptChars ?? 1600;
  const scopedOptions: VerifyRetrieveOptions = { ...options, cacheDir };
  const usedIds = new Set<string>();

  const outcomes: FollowUpItemOutcome[] = [];
  const sources: SourcesManifest['sources'] = [];
  const evidenceBlocks: string[] = [];
  const groundedSourceUrls: string[] = [];
  const doiChecks: DoiVerificationRecord[] = [];
  const primaryUrlChecks: PrimaryUrlCheckRecord[] = [];

  for (const req of boundedRequests) {
    const target = req.target.trim();
    if (req.kind === 'check_doi') {
      const doi = extractStrictDoi(target);
      if (!doi) {
        const sourceId = makeSlug(`followup-bad-doi-${target}`, usedIds, 'followup-bad-doi');
        doiChecks.push({
          doi: target,
          validFormat: false,
          crossrefFound: false,
          openalexFound: false,
          title: null,
          year: null,
          journal: null,
          resolvedUrl: null,
          oaStatus: 'unknown',
          accessStatus: 'unresolvable',
          retrievedContentLevel: 'metadata_only',
          pdfExtractionStatus: 'not_applicable',
          contentSha256: null,
          extractedCharCount: 0,
          excerpt: `Follow-up DOI "${target}" is malformed.`,
          sourceId,
        });
        outcomes.push({
          request: req,
          ok: false,
          resolvedUrl: null,
          accessStatus: 'unresolvable',
          retrievedContentLevel: 'metadata_only',
          sourceIds: [sourceId],
          errorReason: 'Malformed DOI',
        });
        continue;
      }

      const resolved = await resolveDoiEntry(
        doi,
        scopedOptions,
        usedIds,
        maxExcerptChars,
        options.binomialName
      );
      doiChecks.push(resolved.record);
      if (resolved.manifestEntry) sources.push(resolved.manifestEntry);
      if (resolved.evidenceBlock) evidenceBlocks.push(resolved.evidenceBlock);
      groundedSourceUrls.push(...resolved.groundedUrls);
      outcomes.push({
        request: req,
        ok: resolved.record.accessStatus !== 'unresolvable',
        resolvedUrl: resolved.record.resolvedUrl,
        accessStatus: resolved.record.accessStatus,
        retrievedContentLevel: resolved.record.retrievedContentLevel,
        sourceIds: [resolved.record.sourceId],
      });
      continue;
    }

    if (req.kind === 'fetch_url') {
      const resolved = await resolvePrimaryUrlEntry(
        target,
        scopedOptions,
        usedIds,
        maxExcerptChars,
        `followup-${target}`
      );
      primaryUrlChecks.push(resolved.record);
      if (resolved.manifestEntry) sources.push(resolved.manifestEntry);
      if (resolved.evidenceBlock) evidenceBlocks.push(resolved.evidenceBlock);
      groundedSourceUrls.push(...resolved.groundedUrls);
      outcomes.push({
        request: req,
        ok: resolved.record.resolved,
        resolvedUrl: resolved.record.finalUrl,
        accessStatus: resolved.record.accessStatus,
        retrievedContentLevel: resolved.record.retrievedContentLevel,
        sourceIds: [resolved.record.sourceId],
        ...(resolved.record.errorReason ? { errorReason: resolved.record.errorReason } : {}),
      });
      continue;
    }

    if (req.kind === 'verify_specimen' && isValidHttpUrl(target)) {
      const resolved = await resolvePrimaryUrlEntry(
        target,
        scopedOptions,
        usedIds,
        maxExcerptChars,
        `specimen-followup-${target}`
      );
      primaryUrlChecks.push(resolved.record);
      if (resolved.manifestEntry) sources.push(resolved.manifestEntry);
      if (resolved.evidenceBlock) evidenceBlocks.push(resolved.evidenceBlock);
      groundedSourceUrls.push(...resolved.groundedUrls);
      outcomes.push({
        request: req,
        ok: resolved.record.resolved,
        resolvedUrl: resolved.record.finalUrl,
        accessStatus: resolved.record.accessStatus,
        retrievedContentLevel: resolved.record.retrievedContentLevel,
        sourceIds: [resolved.record.sourceId],
        ...(resolved.record.errorReason ? { errorReason: resolved.record.errorReason } : {}),
      });
      continue;
    }

    // `search_source` or non-URL `verify_specimen`: query OpenAlex + Europe PMC into isolated verify cache
    const queryText = buildFollowUpSearchQuery(req.kind, target, options.binomialName);
    const apiKey = options.apiKey ?? process.env.OPENALEX_API_KEY;
    const oaCanonical = `https://api.openalex.org/works?search=${encodeURIComponent(
      queryText
    )}&per-page=3&sort=relevance_score:desc`;
    const oaRequest =
      apiKey && apiKey.trim().length > 0
        ? `${oaCanonical}&api_key=${encodeURIComponent(apiKey.trim())}`
        : oaCanonical;
    const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
      queryText
    )}&resultType=core&format=json&pageSize=3`;

    const [oaRes, epmcRes] = await Promise.all([
      fetchVerifyCached<{ results?: Array<Record<string, unknown>> }>(
        'openalex',
        oaCanonical,
        'json',
        scopedOptions,
        oaRequest
      ).catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        notes.push(`Follow-up OpenAlex search error for "${queryText}": ${msg}`);
        return { status: 0, body: null, fromCache: false, cacheRelativePath: '' };
      }),
      fetchVerifyCached<{ resultList?: { result?: Array<Record<string, unknown>> } }>(
        'europepmc',
        epmcUrl,
        'json',
        scopedOptions
      ).catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        notes.push(`Follow-up Europe PMC search error for "${queryText}": ${msg}`);
        return { status: 0, body: null, fromCache: false, cacheRelativePath: '' };
      }),
    ]);

    if (oaRes.status >= 400) {
      notes.push(`Follow-up OpenAlex search returned HTTP ${oaRes.status} for "${queryText}".`);
    }
    if (epmcRes.status >= 400) {
      notes.push(`Follow-up Europe PMC search returned HTTP ${epmcRes.status} for "${queryText}".`);
    }

    const itemSourceIds: string[] = [];
    let bestUrl: string | null = null;
    let bestAccess: AccessStatus | 'unresolvable' = 'metadata_only';
    let bestLevel: RetrievedContentLevel = 'metadata_only';
    const levelRank: Record<RetrievedContentLevel, number> = {
      metadata_only: 0,
      abstract: 1,
      full_text: 2,
    };

    for (const work of (oaRes.body?.results ?? []).slice(0, 3)) {
      const title = stripUnsafeText(asNonEmptyString(work.title ?? work.display_name) ?? '');
      if (!title) continue;
      const doi = normalizeDoi(work.doi);
      if (doi && seenDois.has(doi.toLowerCase())) {
        notes.push(`Skipped duplicate OpenAlex follow-up hit for already-inspected DOI "${doi}".`);
        continue;
      }
      if (doi) seenDois.add(doi.toLowerCase());

      const attribution = europePmcAttribution(
        epmcRes.body?.resultList?.result ?? [], doi, work.publication_year
      );
      const bestOa = work.best_oa_location as Record<string, unknown> | undefined;
      const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
      const oaPdfUrl = asNonEmptyString(bestOa?.pdf_url) ?? asNonEmptyString(primaryLoc?.pdf_url);
      const url =
        asNonEmptyString(bestOa?.landing_page_url ?? bestOa?.url_for_landing_page) ??
        asNonEmptyString(primaryLoc?.landing_page_url) ??
        (doi ? `https://doi.org/${doi}` : asNonEmptyString(work.id) ?? 'https://openalex.org');
      const abstractText = reconstructOpenAlexAbstract(
        work.abstract_inverted_index as Record<string, number[]> | undefined
      );
      const isOa = Boolean((work.open_access as Record<string, unknown> | undefined)?.is_oa);
      let oaStatus: OaStatus = isOa ? 'open' : 'closed';
      let accessStatus: AccessStatus = abstractText
        ? isOa
          ? 'abstract_only'
          : 'paywalled'
        : 'metadata_only';
      let retrievedContentLevel: RetrievedContentLevel = abstractText
        ? 'abstract'
        : 'metadata_only';
      let pdfExtractionStatus: PdfExtractionStatus = 'not_applicable';
      const sourceId = makeSlug(`followup-oa-${title}`, usedIds, 'followup-oa');
      let contentSha256 = abstractText ? sha256Text(abstractText) : null;
      let extractedCharCount = abstractText ? abstractText.length : 0;
      let cacheRelativePath = oaRes.cacheRelativePath || null;
      let excerpt = clipExcerpt(
        abstractText ?? `Follow-up OpenAlex match: ${title}.`,
        maxExcerptChars
      );

      const pmcid = extractPmcidFromWork(work);
      if (pmcid) {
        const epmcXmlUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
          pmcid
        )}/fullTextXML`;
        try {
          const xmlRes = await fetchVerifyCached<string>(
            'europepmc',
            epmcXmlUrl,
            'text',
            scopedOptions
          );
          if (xmlRes.body) {
            const extracted = extractTextFromHtmlOrXml(xmlRes.body, 'application/xml');
            if (!extracted.paywalled && extracted.text.length > 0) {
              oaStatus = 'open';
              accessStatus =
                extracted.contentLevel === 'full_text' ? 'open_access' : 'abstract_only';
              retrievedContentLevel = extracted.contentLevel;
              contentSha256 = sha256Text(xmlRes.body);
              extractedCharCount = extracted.text.length;
              cacheRelativePath = xmlRes.cacheRelativePath;
              excerpt = extractPassageOrClip(
                extracted.text,
                retrievedContentLevel,
                options.binomialName ?? queryText,
                maxExcerptChars,
                scopedOptions
              );
            }
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          notes.push(`Follow-up Europe PMC fullTextXML failed for ${pmcid}: ${msg}`);
        }
      }

      if (retrievedContentLevel !== 'full_text' && oaPdfUrl && isOa) {
        const fetched = await fetchPrimaryWithVerifyCache(oaPdfUrl, scopedOptions);
        pdfExtractionStatus = fetched.payload.pdfExtractionStatus;
        if (fetched.cacheRelativePath) {
          cacheRelativePath = fetched.cacheRelativePath;
        }
        const classified = classifyPrimaryPayloadAccess(fetched.payload);
        if (classified.retrievedContentLevel === 'full_text') {
          oaStatus = 'open';
          accessStatus = 'open_access';
          retrievedContentLevel = 'full_text';
          contentSha256 = fetched.payload.sha256 || sha256Text(fetched.payload.text);
          extractedCharCount = fetched.payload.text.length;
          excerpt = extractPassageOrClip(
            fetched.payload.text,
            'full_text',
            options.binomialName ?? queryText,
            maxExcerptChars,
            scopedOptions
          );
        } else if (fetched.payload.errorReason) {
          notes.push(
            `Follow-up OA PDF fetch did not yield full text (${oaPdfUrl}): ${fetched.payload.errorReason}`
          );
        }
      }

      itemSourceIds.push(sourceId);
      if (!bestUrl && isValidHttpUrl(url)) bestUrl = url;
      if (levelRank[retrievedContentLevel] > levelRank[bestLevel]) {
        bestLevel = retrievedContentLevel;
        bestAccess = accessStatus;
      }

      if (isValidHttpUrl(url)) {
        groundedSourceUrls.push(url);
        if (doi) groundedSourceUrls.push(`https://doi.org/${doi}`);
        if (oaPdfUrl && isValidHttpUrl(oaPdfUrl)) groundedSourceUrls.push(oaPdfUrl);
        sources.push({
          id: sourceId,
          title,
          url,
          ...(doi ? { doi } : {}),
          ...attribution,
          oaStatus,
          accessStatus,
          retrievedContentLevel,
          pdfExtractionStatus,
          contentSha256,
          extractedCharCount,
          cacheRelativePath,
          retrievedAt: new Date().toISOString(),
        });
      }

      evidenceBlocks.push(
        wrapUntrustedEvidence(
          sourceId,
          contentSha256 ?? 'metadata',
          `Follow-up search (${req.kind}: ${target}): ${title}${attribution.citationLabel ? ` | Citation (Europe PMC): ${attribution.citationLabel}` : ''}\n${excerpt}`
        )
      );
    }

    for (const item of (epmcRes.body?.resultList?.result ?? []).slice(0, 3)) {
      const title = stripUnsafeText(asNonEmptyString(item.title) ?? '');
      if (!title) continue;
      const doi = normalizeDoi(item.doi);
      if (doi && seenDois.has(doi.toLowerCase())) {
        notes.push(
          `Skipped duplicate Europe PMC follow-up hit for already-inspected DOI "${doi}".`
        );
        continue;
      }
      if (doi) seenDois.add(doi.toLowerCase());

      const attribution = structuredAttribution(item);
      const pmcidRaw = asNonEmptyString(item.pmcid);
      const pmcid = pmcidRaw
        ? pmcidRaw.toUpperCase().startsWith('PMC')
          ? pmcidRaw.toUpperCase()
          : `PMC${pmcidRaw}`
        : null;
      const url =
        (pmcid ? `https://europepmc.org/article/PMC/${pmcid}` : null) ??
        (doi ? `https://doi.org/${doi}` : `https://europepmc.org/search?query=${encodeURIComponent(queryText)}`);
      const abstractText = asNonEmptyString(item.abstractText)
        ? stripUnsafeText(String(item.abstractText))
        : null;
      const isOpen = String(item.isOpenAccess ?? '').toUpperCase() === 'Y';
      let oaStatus: OaStatus = isOpen ? 'open' : 'closed';
      let accessStatus: AccessStatus = abstractText
        ? isOpen
          ? 'abstract_only'
          : 'paywalled'
        : 'metadata_only';
      let retrievedContentLevel: RetrievedContentLevel = abstractText
        ? 'abstract'
        : 'metadata_only';
      const sourceId = makeSlug(`followup-epmc-${title}`, usedIds, 'followup-epmc');
      let contentSha256 = abstractText ? sha256Text(abstractText) : null;
      let extractedCharCount = abstractText ? abstractText.length : 0;
      let cacheRelativePath = epmcRes.cacheRelativePath || null;
      let excerpt = clipExcerpt(
        abstractText ?? `Follow-up Europe PMC match: ${title}.`,
        maxExcerptChars
      );

      if (pmcid && isOpen) {
        const fullXmlUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
          pmcid
        )}/fullTextXML`;
        try {
          const xmlRes = await fetchVerifyCached<string>(
            'europepmc',
            fullXmlUrl,
            'text',
            scopedOptions
          );
          if (xmlRes.body) {
            const extracted = extractTextFromHtmlOrXml(xmlRes.body, 'application/xml');
            if (!extracted.paywalled && extracted.text.length > 0) {
              oaStatus = 'open';
              accessStatus =
                extracted.contentLevel === 'full_text' ? 'open_access' : 'abstract_only';
              retrievedContentLevel = extracted.contentLevel;
              contentSha256 = sha256Text(xmlRes.body);
              extractedCharCount = extracted.text.length;
              cacheRelativePath = xmlRes.cacheRelativePath;
              excerpt = extractPassageOrClip(
                extracted.text,
                retrievedContentLevel,
                options.binomialName ?? queryText,
                maxExcerptChars,
                scopedOptions
              );
            }
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          notes.push(`Follow-up Europe PMC fullTextXML failed for ${pmcid}: ${msg}`);
        }
      }

      itemSourceIds.push(sourceId);
      if (!bestUrl && isValidHttpUrl(url)) bestUrl = url;
      if (levelRank[retrievedContentLevel] > levelRank[bestLevel]) {
        bestLevel = retrievedContentLevel;
        bestAccess = accessStatus;
      }

      if (isValidHttpUrl(url)) {
        groundedSourceUrls.push(url);
        if (doi) groundedSourceUrls.push(`https://doi.org/${doi}`);
        sources.push({
          id: sourceId,
          title,
          url,
          ...(doi ? { doi } : {}),
          ...attribution,
          oaStatus,
          accessStatus,
          retrievedContentLevel,
          pdfExtractionStatus: 'not_applicable',
          contentSha256,
          extractedCharCount,
          cacheRelativePath,
          retrievedAt: new Date().toISOString(),
        });
      }

      evidenceBlocks.push(
        wrapUntrustedEvidence(
          sourceId,
          contentSha256 ?? 'metadata',
          `Follow-up Europe PMC (${req.kind}: ${target}): ${title}${attribution.citationLabel ? ` | Citation: ${attribution.citationLabel}` : ''}\n${excerpt}`
        )
      );
    }

    outcomes.push({
      request: req,
      ok: itemSourceIds.length > 0,
      resolvedUrl: bestUrl,
      accessStatus: itemSourceIds.length > 0 ? bestAccess : 'unresolvable',
      retrievedContentLevel: bestLevel,
      sourceIds: itemSourceIds,
      ...(itemSourceIds.length === 0 ? { errorReason: 'No matching works returned.' } : {}),
    });
  }

  return {
    executedCount: boundedRequests.length,
    truncatedCount,
    roundCapReached: false,
    outcomes,
    sources,
    evidenceBlocks,
    groundedSourceUrls: Array.from(new Set(groundedSourceUrls)),
    doiChecks,
    primaryUrlChecks,
    notes,
  };
}

export function mergeVerificationEvidence(
  base: VerificationEvidenceBundle,
  followUp: FollowUpRetrieveResult
): VerificationEvidenceBundle {
  const existingIds = new Set(base.sourcesManifest.sources.map((s) => s.id));
  const mergedSources = [...base.sourcesManifest.sources];

  for (const src of followUp.sources) {
    let id = src.id;
    let suffix = 2;
    while (existingIds.has(id)) {
      id = `${src.id.slice(0, 56)}-${suffix}`;
      suffix += 1;
    }
    existingIds.add(id);
    mergedSources.push({ ...src, id });
  }

  const sourcesManifest = SourcesManifestSchema.parse({
    ...base.sourcesManifest,
    sources: mergedSources,
  });
  const sourcesManifestDigest = computeSourcesManifestDigest(sourcesManifest);

  return {
    ...base,
    doiChecks: [...base.doiChecks, ...followUp.doiChecks],
    primaryUrlChecks: [...base.primaryUrlChecks, ...followUp.primaryUrlChecks],
    groundedSourceUrls: Array.from(
      new Set([...base.groundedSourceUrls, ...followUp.groundedSourceUrls])
    ),
    sourcesManifest,
    sourcesManifestDigest,
    evidenceBlocks: [...base.evidenceBlocks, ...followUp.evidenceBlocks],
    notes: [
      ...base.notes,
      ...followUp.notes,
      `Follow-up round executed ${followUp.executedCount} request(s) (${followUp.truncatedCount} truncated).`,
    ],
  };
}
