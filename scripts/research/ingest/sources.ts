import type { ProviderDiagnostic } from '../types';
import {
  normalizeDoi,
  redactSecrets,
  type HttpCacheOptions,
} from './http-cache';
import {
  ingestLiterature,
  type AccessStatus,
  type LiteratureFetchOptions,
  type LiteratureProvider,
  type LiteratureRejection,
  type OaStatus,
} from './literature';
import {
  searchOpenMedia,
  type MediaCandidate,
  type MediaFetchOptions,
} from './media';
import {
  fetchPbdbData,
  type PbdbFetchOptions,
  type PbdbIngestResult,
} from './pbdb';
import {
  fetchSafePrimarySource,
  selectRelevantPassages,
  stripUnsafeText,
  type DnsLookupFn,
  type PdfExtractionStatus,
  type RetrievedContentLevel,
} from './primary-fetch';

export {
  fetchPbdbData,
  fetchSafePrimarySource,
  ingestLiterature,
  normalizeDoi,
  redactSecrets,
  searchOpenMedia,
};

export interface ExplicitSourceLeadInput {
  url: string;
  title?: string;
  doi?: string;
  year?: number;
}

export interface IngestedSourceRecord {
  id: string;
  title: string;
  url: string;
  doi?: string;
  year?: number;
  authors?: string[];
  provider: LiteratureProvider | 'explicit_url';
  oaStatus: OaStatus;
  retrievedContentLevel: RetrievedContentLevel;
  pdfExtractionStatus: PdfExtractionStatus;
  accessStatus: AccessStatus;
  extractedCharCount: number;
  excerpt: string;
  sha256?: string;
}

export interface IngestSourcesOptions extends HttpCacheOptions {
  pbdb?: PbdbFetchOptions;
  literature?: LiteratureFetchOptions;
  media?: MediaFetchOptions;
  sourceUrls?: Array<string | ExplicitSourceLeadInput>;
  lookupImpl?: DnsLookupFn;
  maxExcerptChars?: number;
  extraSecrets?: Array<string | undefined>;
}

export interface IngestSourcesBundle {
  pbdb: PbdbIngestResult;
  sources: IngestedSourceRecord[];
  rejectedLiterature: LiteratureRejection[];
  mediaCandidates: MediaCandidate[];
  rejectedMediaCount: number;
  providerDiagnostics: ProviderDiagnostic[];
}

function toSlug(input: string, fallback: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug.length > 0 ? slug : fallback;
}

function clipAndSanitizeExcerpt(
  raw: string,
  maxChars: number,
  extraSecrets: Array<string | undefined> = []
): string {
  const clean = stripUnsafeText(redactSecrets(raw, extraSecrets));
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 3).trimEnd()}...`;
}

function normalizeYear(year: number | null | undefined): number | undefined {
  if (typeof year !== 'number' || !Number.isInteger(year)) return undefined;
  if (year < 1800 || year > 2100) return undefined;
  return year;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const ACCESS_RANK: Record<AccessStatus, number> = {
  open_access: 4,
  abstract_only: 3,
  paywalled: 2,
  metadata_only: 1,
};

async function ingestExplicitSourceLead(
  input: string | ExplicitSourceLeadInput,
  binomialName: string,
  options: IngestSourcesOptions,
  maxExcerptChars: number
): Promise<IngestedSourceRecord> {
  const lead: ExplicitSourceLeadInput = typeof input === 'string' ? { url: input } : input;
  const fetched = await fetchSafePrimarySource(lead.url, {
    fetchImpl: options.fetchImpl,
    lookupImpl: options.lookupImpl,
    timeoutMs: options.timeoutMs,
    userAgent: options.userAgent,
  });

  const usablePdfText =
    (fetched.pdfExtractionStatus === 'extracted_full_text' ||
      fetched.pdfExtractionStatus === 'partially_extracted') &&
    fetched.text.replace(/\s+/g, '').length >= 15;
  const usableNonPdfFullText =
    !fetched.isPdf &&
    fetched.pdfExtractionStatus === 'not_applicable' &&
    fetched.retrievedContentLevel === 'full_text';
  const hasUsableFullText = usablePdfText || usableNonPdfFullText;

  let oaStatus: OaStatus = 'unknown';
  let accessStatus: AccessStatus = 'metadata_only';

  if (hasUsableFullText) {
    oaStatus = 'open';
    accessStatus = 'open_access';
  } else if (fetched.pdfExtractionStatus === 'fetch_blocked_or_paywalled') {
    oaStatus = 'closed';
    accessStatus = 'paywalled';
  } else if (fetched.retrievedContentLevel === 'abstract') {
    accessStatus = 'abstract_only';
  }

  const sanitizedUrl = redactSecrets(fetched.finalUrl, options.extraSecrets);
  const title = stripUnsafeText(
    redactSecrets(
      lead.title?.trim() || `Primary source (${new URL(sanitizedUrl).hostname})`,
      options.extraSecrets
    )
  );
  const doi = normalizeDoi(lead.doi) ?? undefined;

  const fallbackExcerpt = fetched.errorReason
    ? `Primary URL (${sanitizedUrl}) could not yield full text: ${fetched.errorReason}`
    : `Primary URL (${sanitizedUrl}) yielded ${fetched.pdfExtractionStatus} (${fetched.retrievedContentLevel}).`;

  const selectedText = hasUsableFullText
    ? selectRelevantPassages(fetched.text, {
        binomialName,
        maxChars: maxExcerptChars,
      })
    : fetched.text;

  const excerpt = clipAndSanitizeExcerpt(
    selectedText.length > 0 ? selectedText : fallbackExcerpt,
    maxExcerptChars,
    options.extraSecrets
  );

  const extractedCharCount =
    hasUsableFullText || fetched.retrievedContentLevel === 'abstract'
      ? fetched.text.length
      : 0;

  return {
    id: toSlug(title, 'explicit-source'),
    title,
    url: sanitizedUrl,
    ...(doi ? { doi } : {}),
    ...(normalizeYear(lead.year) !== undefined ? { year: normalizeYear(lead.year) } : {}),
    provider: 'explicit_url',
    oaStatus,
    retrievedContentLevel: fetched.retrievedContentLevel,
    pdfExtractionStatus: fetched.pdfExtractionStatus,
    accessStatus,
    extractedCharCount,
    excerpt,
    sha256: fetched.sha256,
  };
}

export async function ingestSpeciesSources(
  binomialName: string,
  options: IngestSourcesOptions = {}
): Promise<IngestSourcesBundle> {
  const fullTextMaxChars = options.maxExcerptChars ?? 2800;
  const abstractMaxChars = Math.min(options.maxExcerptChars ?? 1600, 1600);
  const extraSecrets = [
    ...(options.extraSecrets ?? []),
    options.literature?.apiKey,
    process.env.OPENALEX_API_KEY,
  ];

  const [pbdb, literatureResult, mediaResult] = await Promise.all([
    fetchPbdbData(binomialName, {
      cacheDir: options.cacheDir,
      useCache: options.useCache,
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      baseDelayMs: options.baseDelayMs,
      userAgent: options.userAgent,
      fetchImpl: options.fetchImpl,
      sleepImpl: options.sleepImpl,
      ...options.pbdb,
    }),
    ingestLiterature(binomialName, {
      cacheDir: options.cacheDir,
      useCache: options.useCache,
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      baseDelayMs: options.baseDelayMs,
      userAgent: options.userAgent,
      fetchImpl: options.fetchImpl,
      sleepImpl: options.sleepImpl,
      lookupImpl: options.lookupImpl,
      maxExcerptChars: options.maxExcerptChars,
      maxFullTextExcerptChars: fullTextMaxChars,
      ...options.literature,
    }),
    searchOpenMedia(binomialName, {
      cacheDir: options.cacheDir,
      useCache: options.useCache,
      timeoutMs: options.timeoutMs,
      maxRetries: options.maxRetries,
      baseDelayMs: options.baseDelayMs,
      userAgent: options.userAgent,
      fetchImpl: options.fetchImpl,
      sleepImpl: options.sleepImpl,
      ...options.media,
    }),
  ]);

  const explicitLeads = options.sourceUrls ?? [];
  const explicitRecords: IngestedSourceRecord[] = [];
  for (const lead of explicitLeads) {
    const record = await ingestExplicitSourceLead(
      lead,
      binomialName,
      { ...options, extraSecrets },
      fullTextMaxChars
    );
    explicitRecords.push(record);
  }

  const deduped = new Map<string, Omit<IngestedSourceRecord, 'id'> & { rawTitle: string }>();

  const addOrMerge = (entry: Omit<IngestedSourceRecord, 'id'>): void => {
    const cleanUrl = redactSecrets(entry.url, extraSecrets);
    if (!isValidHttpUrl(cleanUrl)) return;

    const perEntryMax =
      entry.retrievedContentLevel === 'full_text' ? fullTextMaxChars : abstractMaxChars;
    const key = entry.doi ? `doi:${entry.doi.toLowerCase()}` : `url:${cleanUrl.toLowerCase()}`;
    const sanitizedEntry: Omit<IngestedSourceRecord, 'id'> & { rawTitle: string } = {
      ...entry,
      url: cleanUrl,
      title: stripUnsafeText(redactSecrets(entry.title, extraSecrets)),
      excerpt: clipAndSanitizeExcerpt(entry.excerpt, perEntryMax, extraSecrets),
      rawTitle: entry.title,
    };

    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, sanitizedEntry);
      return;
    }

    if (ACCESS_RANK[sanitizedEntry.accessStatus] > ACCESS_RANK[existing.accessStatus]) {
      deduped.set(key, {
        ...existing,
        ...sanitizedEntry,
        doi: sanitizedEntry.doi ?? existing.doi,
        year: sanitizedEntry.year ?? existing.year,
        sha256: sanitizedEntry.sha256 ?? existing.sha256,
      });
    } else {
      deduped.set(key, {
        ...existing,
        doi: existing.doi ?? sanitizedEntry.doi,
        year: existing.year ?? sanitizedEntry.year,
        sha256: existing.sha256 ?? sanitizedEntry.sha256,
      });
    }
  };

  for (const work of literatureResult.works) {
    addOrMerge({
      title: work.title,
      url: work.url,
      ...(work.doi ? { doi: work.doi } : {}),
      ...(normalizeYear(work.publicationYear) !== undefined
        ? { year: normalizeYear(work.publicationYear) }
        : {}),
      ...(work.authors ? { authors: work.authors } : {}),
      provider: work.provider,
      oaStatus: work.oaStatus,
      retrievedContentLevel: work.retrievedContentLevel,
      pdfExtractionStatus: work.pdfExtractionStatus,
      accessStatus: work.accessStatus,
      extractedCharCount: work.extractedCharCount,
      excerpt: work.excerpt,
      ...(work.sha256 ? { sha256: work.sha256 } : {}),
    });
  }

  for (const explicit of explicitRecords) {
    addOrMerge(explicit);
  }

  const usedIds = new Set<string>();
  const sources: IngestedSourceRecord[] = Array.from(deduped.values()).map((entry, idx) => {
    const baseId = toSlug(entry.title, `source-${idx + 1}`);
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId.slice(0, 56)}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    return {
      id,
      title: entry.title,
      url: entry.url,
      ...(entry.doi ? { doi: entry.doi } : {}),
      ...(entry.year !== undefined ? { year: entry.year } : {}),
      ...(entry.authors ? { authors: entry.authors } : {}),
      provider: entry.provider,
      oaStatus: entry.oaStatus,
      retrievedContentLevel: entry.retrievedContentLevel,
      pdfExtractionStatus: entry.pdfExtractionStatus,
      accessStatus: entry.accessStatus,
      extractedCharCount: entry.extractedCharCount,
      excerpt: entry.excerpt,
      ...(entry.sha256 ? { sha256: entry.sha256 } : {}),
    };
  });

  const providerDiagnostics: ProviderDiagnostic[] = [
    ...literatureResult.diagnostics,
    ...(mediaResult.diagnostics ?? []),
  ].map((diag) => ({
    ...diag,
    ...(diag.message
      ? { message: stripUnsafeText(redactSecrets(diag.message, extraSecrets)) || 'Provider error' }
      : {}),
  }));

  return {
    pbdb,
    sources,
    rejectedLiterature: literatureResult.rejected,
    mediaCandidates: mediaResult.candidates,
    rejectedMediaCount: mediaResult.rejectedCount,
    providerDiagnostics,
  };
}
