import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_USER_AGENT = 'EvoferaResearch/0.2 (https://evofera.org; research-ingest)';
export const DEFAULT_RESEARCH_CACHE_ROOT = path.resolve(process.cwd(), '.cache', 'research');

export type CacheNamespace =
  | 'pbdb'
  | 'openalex'
  | 'crossref'
  | 'europepmc'
  | 'wikimedia'
  | 'phylopic';

export interface HttpCacheOptions {
  cacheDir?: string;
  useCache?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  userAgent?: string;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

interface CacheEnvelope<T> {
  cachedAt: string;
  source: CacheNamespace;
  url: string;
  status: number;
  body: T;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function redactSecrets(
  input: string,
  extraSecrets: Array<string | undefined> = []
): string {
  let out = input.replace(/([?&](?:api_key|token|key|secret)=)[^&\s"']+/gi, '$1[REDACTED]');
  out = out.replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1[REDACTED]');
  for (const secret of extraSecrets) {
    if (secret && secret.trim().length > 0) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  return out;
}

export function computeCacheKey(canonicalUrl: string, responseType: 'json' | 'text'): string {
  return crypto
    .createHash('sha256')
    .update(`${responseType}:${canonicalUrl}`)
    .digest('hex')
    .slice(0, 32);
}

export function getCacheFilePath(
  cacheRoot: string,
  namespace: CacheNamespace,
  canonicalUrl: string,
  responseType: 'json' | 'text'
): string {
  const key = computeCacheKey(canonicalUrl, responseType);
  return path.join(cacheRoot, namespace, `${key}.json`);
}

function extractJsonErrorEnvelope(
  body: unknown
): { message: string; retryable: boolean } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return null;
  }
  const record = body as Record<string, unknown>;
  let message: string | null = null;

  if (record.error) {
    if (typeof record.error === 'string') {
      message = record.error.trim() || 'Unknown API error';
    } else if (typeof record.error === 'object' && record.error !== null) {
      const errObj = record.error as Record<string, unknown>;
      const parts = [
        asNonEmptyString(errObj.code),
        asNonEmptyString(errObj.info ?? errObj.message ?? errObj.detail),
      ].filter((part): part is string => part !== null);
      message = parts.length > 0 ? parts.join(': ') : JSON.stringify(record.error);
    } else {
      message = String(record.error);
    }
  } else if (Array.isArray(record.errors) && record.errors.length > 0) {
    const first = record.errors[0];
    if (typeof first === 'string') {
      message = first.trim() || 'Unknown API error';
    } else if (first && typeof first === 'object') {
      const errObj = first as Record<string, unknown>;
      const parts = [
        asNonEmptyString(errObj.code),
        asNonEmptyString(errObj.info ?? errObj.message ?? errObj.detail ?? errObj.title),
      ].filter((part): part is string => part !== null);
      message = parts.length > 0 ? parts.join(': ') : JSON.stringify(first);
    } else {
      message = String(first);
    }
  }

  if (!message) {
    return null;
  }

  const retryable =
    /cirrussearch-too-busy-error|too[-_\s]?busy|rate[-_\s]?limit|maxlag|readonly|timeout|timed?\s*out|temporar|unavailable|overloaded|try\s+again|internal_api_error/i.test(
      message
    );

  return { message, retryable };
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

export async function fetchWithCacheAndRetry<T>(
  namespace: CacheNamespace,
  canonicalUrl: string,
  responseType: 'json' | 'text',
  options: HttpCacheOptions = {},
  requestUrl: string = canonicalUrl,
  extraSecrets: Array<string | undefined> = []
): Promise<{ body: T; fromCache: boolean; cachePath: string }> {
  const cacheRoot = options.cacheDir ?? DEFAULT_RESEARCH_CACHE_ROOT;
  const useCache = options.useCache ?? true;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 250;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const cachePath = getCacheFilePath(cacheRoot, namespace, canonicalUrl, responseType);

  if (useCache && fs.existsSync(cachePath)) {
    try {
      const raw = fs.readFileSync(cachePath, 'utf8');
      const parsed = JSON.parse(raw) as CacheEnvelope<T>;
      if (parsed && 'body' in parsed) {
        if (responseType === 'json' && extractJsonErrorEnvelope(parsed.body) !== null) {
          // Treat cached JSON error envelopes as cache misses requiring re-fetch.
        } else {
          return { body: parsed.body, fromCache: true, cachePath };
        }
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
          Accept:
            responseType === 'json'
              ? 'application/json'
              : 'application/xml, text/xml, text/plain',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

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
        const nonRetryable = new Error(
          redactSecrets(
            `HTTP ${response.status} ${response.statusText} from ${namespace} (${canonicalUrl})`,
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

      if (responseType === 'json') {
        const errorEnvelope = extractJsonErrorEnvelope(body);
        if (errorEnvelope) {
          const envelopeError = new Error(
            redactSecrets(
              `Upstream API error from ${namespace} (${canonicalUrl}): ${errorEnvelope.message}`,
              extraSecrets
            )
          );
          if (!errorEnvelope.retryable) {
            envelopeError.name = 'NonRetryableHttpError';
          }
          throw envelopeError;
        }
      }

      if (useCache) {
        fs.mkdirSync(path.dirname(cachePath), { recursive: true });
        const envelope: CacheEnvelope<T> = {
          cachedAt: new Date().toISOString(),
          source: namespace,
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

  throw lastError ?? new Error(`Failed to fetch ${namespace} (${canonicalUrl})`);
}

export function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

export function asNonEmptyString(value: unknown): string | null {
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
  return /^10\.\d{4,9}\/[-._;()/:A-Za-z0-9[\]]+$/.test(cleaned) ? cleaned : null;
}
