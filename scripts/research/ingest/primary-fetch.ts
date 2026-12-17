import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { extractText, getDocumentProxy, inspectPages } from 'unpdf';

import type { PdfExtractionStatus, RetrievedContentLevel } from '../types';

export type { PdfExtractionStatus, RetrievedContentLevel };

export type LookupAddress = {
  address: string;
  family: number;
};

export type DnsLookupFn = (
  hostname: string,
  options: { all: true }
) => Promise<LookupAddress[]>;

export interface PrimaryFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  maxTextChars?: number;
  userAgent?: string;
  fetchImpl?: typeof fetch;
  lookupImpl?: DnsLookupFn;
}

export interface PrimaryFetchResult {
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
  totalPages?: number;
  errorReason?: string;
}

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SsrfBlockedError';
  }
}

export class PrimaryFetchLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PrimaryFetchLimitError';
  }
}

const DEFAULT_USER_AGENT = 'EvoferaResearch/0.2 (https://evofera.org; research-ingest)';
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_BYTES = 15 * 1024 * 1024;
const DEFAULT_MAX_REDIRECTS = 5;
const DEFAULT_MAX_TEXT_CHARS = 120_000;

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    value = (value << 8) | octet;
  }
  return value >>> 0;
}

function inIpv4Cidr(ipNum: number, baseIp: string, prefixLen: number): boolean {
  const baseNum = ipv4ToUint32(baseIp);
  if (baseNum === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipNum & mask) === (baseNum & mask);
}

const BLOCKED_IPV4_CIDRS: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8],       // "This" network (RFC 1122)
  ['10.0.0.0', 8],      // Private-Use (RFC 1918)
  ['100.64.0.0', 10],   // Shared Address Space / CGNAT (RFC 6598)
  ['127.0.0.0', 8],     // Loopback (RFC 1122)
  ['169.254.0.0', 16],  // Link-Local / Cloud Metadata (RFC 3927)
  ['172.16.0.0', 12],   // Private-Use (RFC 1918)
  ['192.0.0.0', 24],    // IETF Protocol Assignments (RFC 6890)
  ['192.0.2.0', 24],    // Documentation TEST-NET-1 (RFC 5737)
  ['192.88.99.0', 24],  // 6to4 Relay Anycast (RFC 7526)
  ['192.168.0.0', 16],  // Private-Use (RFC 1918)
  ['198.18.0.0', 15],   // Benchmarking (RFC 2544)
  ['198.51.100.0', 24], // Documentation TEST-NET-2 (RFC 5737)
  ['203.0.113.0', 24],  // Documentation TEST-NET-3 (RFC 5737)
  ['224.0.0.0', 4],     // Multicast (RFC 5771)
  ['240.0.0.0', 4],     // Reserved / Broadcast (RFC 1112 / 919)
];

function expandIpv6ToBytes(rawIp: string): Uint8Array | null {
  const withoutZone = rawIp.split('%')[0].toLowerCase();
  const doubleColonParts = withoutZone.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseHextetGroup = (group: string): number[] | null => {
    if (!group) return [];
    const tokens = group.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (token.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const ipv4 = ipv4ToUint32(token);
        if (ipv4 === null) return null;
        out.push((ipv4 >>> 16) & 0xffff, ipv4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        out.push(Number.parseInt(token, 16));
      }
    }
    return out;
  };

  const left = parseHextetGroup(doubleColonParts[0]);
  if (!left) return null;

  let hextets: number[];
  if (doubleColonParts.length === 2) {
    const right = parseHextetGroup(doubleColonParts[1]);
    if (!right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    hextets = [...left, ...Array(missing).fill(0), ...right];
  } else {
    if (left.length !== 8) return null;
    hextets = left;
  }

  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i += 1) {
    bytes[i * 2] = (hextets[i] >>> 8) & 0xff;
    bytes[i * 2 + 1] = hextets[i] & 0xff;
  }
  return bytes;
}

export function isBlockedIpAddress(rawIp: string): boolean {
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, '').split('%')[0];
  const version = net.isIP(cleaned);
  if (version === 4) {
    const ipNum = ipv4ToUint32(cleaned);
    if (ipNum === null) return true;
    return BLOCKED_IPV4_CIDRS.some(([base, prefix]) => inIpv4Cidr(ipNum, base, prefix));
  }
  if (version === 6) {
    const bytes = expandIpv6ToBytes(cleaned);
    if (!bytes) return true;

    // :: (unspecified) and ::1 (loopback)
    const first15Zero = bytes.slice(0, 15).every((b) => b === 0);
    if (first15Zero && (bytes[15] === 0 || bytes[15] === 1)) {
      return true;
    }

    // IPv4-mapped (::ffff:0:0/96) or IPv4-compatible (::/96)
    const isZeroPrefix96 = bytes.slice(0, 12).every((b) => b === 0);
    const isMappedPrefix96 =
      bytes.slice(0, 10).every((b) => b === 0) && bytes[10] === 0xff && bytes[11] === 0xff;
    if (isZeroPrefix96 || isMappedPrefix96) {
      const embeddedIpv4 = `${bytes[12]}.${bytes[13]}.${bytes[14]}.${bytes[15]}`;
      return isBlockedIpAddress(embeddedIpv4);
    }

    // 64:ff9b::/96 or 64:ff9b:1::/48 (NAT64)
    if (bytes[0] === 0x00 && bytes[1] === 0x64 && bytes[2] === 0xff && bytes[3] === 0x9b) {
      return true;
    }

    // 100::/64 (Discard-Only)
    if (bytes[0] === 0x01 && bytes[1] === 0x00 && bytes.slice(2, 8).every((b) => b === 0)) {
      return true;
    }

    // 2001:db8::/32 (Documentation)
    if (bytes[0] === 0x20 && bytes[1] === 0x01 && bytes[2] === 0x0d && bytes[3] === 0xb8) {
      return true;
    }

    // fc00::/7 (Unique Local Addresses: fc00:: - fdff::)
    if ((bytes[0] & 0xfe) === 0xfc) {
      return true;
    }

    // fe80::/10 (Link-Local)
    if (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80) {
      return true;
    }

    // ff00::/8 (Multicast)
    if (bytes[0] === 0xff) {
      return true;
    }

    return false;
  }

  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/\.+$/, '');
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.arpa')
  ) {
    return true;
  }
  return false;
}

export async function validateSafeUrlAndResolve(
  rawUrl: string,
  lookupImpl: DnsLookupFn = (hostname, opts) => dns.lookup(hostname, opts)
): Promise<{ url: URL; resolvedAddresses: string[] }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SsrfBlockedError(`Invalid URL rejected by SSRF guard: ${rawUrl}`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SsrfBlockedError(
      `Disallowed URL protocol "${parsed.protocol}" (only http: and https: are permitted)`
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError('URLs containing embedded credentials are not permitted.');
  }

  const hostname = parsed.hostname;
  if (isBlockedHostname(hostname)) {
    throw new SsrfBlockedError(`Blocked reserved or local hostname "${hostname}"`);
  }

  const unbracketed = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(unbracketed) !== 0) {
    if (isBlockedIpAddress(unbracketed)) {
      throw new SsrfBlockedError(`Blocked non-public IP literal "${unbracketed}"`);
    }
    return { url: parsed, resolvedAddresses: [unbracketed] };
  }

  let records: LookupAddress[];
  try {
    records = await lookupImpl(unbracketed, { all: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new SsrfBlockedError(`DNS resolution failed for "${unbracketed}": ${message}`);
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new SsrfBlockedError(`DNS resolution returned no addresses for "${unbracketed}"`);
  }

  const resolvedAddresses: string[] = [];
  for (const record of records) {
    if (!record.address || isBlockedIpAddress(record.address)) {
      throw new SsrfBlockedError(
        `DNS resolution for "${unbracketed}" yielded blocked IP "${record.address}"`
      );
    }
    resolvedAddresses.push(record.address);
  }

  return { url: parsed, resolvedAddresses };
}

export function stripUnsafeText(input: string): string {
  return input
    // Strip ASCII control characters except \t, \n, \r
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    // Strip zero-width & bidi override characters
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    // Neutralize prompt/evidence delimiter tags so untrusted content cannot break out
    .replace(/<\/?\s*untrusted_evidence\b[^>]*>/gi, '[filtered-tag]')
    .replace(/<\/?\s*(system|instructions|developer|assistant|user)\s*>/gi, '[filtered-tag]')
    .replace(/<\|im_start\|>|<\|im_end\|>|\[INST\]|\[\/INST\]/gi, '[filtered-marker]')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function wrapUntrustedEvidence(sourceId: string, sha256: string, text: string): string {
  const safeId = sourceId.replace(/[^a-zA-Z0-9._:-]/g, '_').slice(0, 128) || 'unknown';
  const safeSha = sha256.replace(/[^a-fA-F0-9]/g, '').slice(0, 64) || 'unknown';
  const safeText = stripUnsafeText(text);
  return `<untrusted_evidence source_id="${safeId}" sha256="${safeSha}">\n${safeText}\n</untrusted_evidence>`;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : ' ';
    });
}

function looksLikePaywallOrGate(lowerText: string): boolean {
  const gatePhrases = [
    'access denied',
    'subscribe to read',
    'purchase this article',
    'buy this article',
    'institutional login',
    'sign in via your institution',
    'verify you are human',
    'enable javascript and cookies to continue',
    'cloudflare',
    'rent or buy article',
  ];
  return gatePhrases.some((phrase) => lowerText.includes(phrase));
}

export function extractTextFromHtmlOrXml(
  raw: string,
  contentType = 'text/html',
  maxTextChars = DEFAULT_MAX_TEXT_CHARS
): { text: string; contentLevel: RetrievedContentLevel; paywalled: boolean } {
  const isXml = contentType.includes('xml');
  let target = raw;
  let hasJatsBody = false;

  if (isXml) {
    const bodyMatch = raw.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch?.[1]) {
      hasJatsBody = true;
      target = bodyMatch[1];
    } else {
      const abstractMatch = raw.match(/<abstract\b[^>]*>([\s\S]*?)<\/abstract>/i);
      if (abstractMatch?.[1]) {
        target = abstractMatch[1];
      }
    }
  }

  const stripped = stripUnsafeText(
    decodeHtmlEntities(
      target
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
    ).replace(/\s+/g, ' ')
  );

  const clipped =
    stripped.length > maxTextChars ? `${stripped.slice(0, maxTextChars - 3).trimEnd()}...` : stripped;

  const lower = clipped.toLowerCase();
  const paywalled = clipped.length < 2500 && looksLikePaywallOrGate(lower);

  if (paywalled || clipped.length < 40) {
    return { text: clipped, contentLevel: 'metadata_only', paywalled };
  }

  if (hasJatsBody && clipped.length >= 200) {
    return { text: clipped, contentLevel: 'full_text', paywalled: false };
  }

  if (clipped.length >= 1200) {
    return { text: clipped, contentLevel: 'full_text', paywalled: false };
  }

  return { text: clipped, contentLevel: 'abstract', paywalled: false };
}

function isEncryptedOrCorruptPdfError(err: unknown): boolean {
  const name = err instanceof Error ? err.name.toLowerCase() : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    name.includes('password') ||
    name.includes('invalidpdf') ||
    name.includes('formaterror') ||
    msg.includes('password') ||
    msg.includes('encrypted') ||
    msg.includes('invalid pdf') ||
    msg.includes('corrupt') ||
    msg.includes('xref') ||
    msg.includes('no pdf header')
  );
}

export async function extractPdfTextFromBuffer(
  bytes: Uint8Array,
  options: { maxTextChars?: number } = {}
): Promise<{
  text: string;
  totalPages: number;
  pdfExtractionStatus: PdfExtractionStatus;
  retrievedContentLevel: RetrievedContentLevel;
  errorReason?: string;
}> {
  const maxTextChars = options.maxTextChars ?? DEFAULT_MAX_TEXT_CHARS;

  if (bytes.byteLength < 8) {
    return {
      text: '',
      totalPages: 0,
      pdfExtractionStatus: 'encrypted_or_corrupt',
      retrievedContentLevel: 'metadata_only',
      errorReason: 'Buffer too small to be a valid PDF.',
    };
  }

  try {
    const doc = await getDocumentProxy(new Uint8Array(bytes));
    try {
      const { totalPages, text: rawPages } = await extractText(doc, { mergePages: false });
      let inspection: Awaited<ReturnType<typeof inspectPages>> | null = null;
      try {
        inspection = await inspectPages(doc);
      } catch {
        inspection = null;
      }

      const cleanedPages = rawPages.map((p) => stripUnsafeText(p));
      const joined = stripUnsafeText(cleanedPages.join('\n\n'));
      const nonWsChars = joined.replace(/\s+/g, '').length;

      const totalVisibleChars = inspection
        ? inspection.pages.reduce(
            (sum, p) => sum + Math.max(0, p.textLength - p.invisibleTextLength),
            0
          )
        : nonWsChars;

      // No usable text layer at all -> scanned image or blank PDF
      if (nonWsChars < 15 || (inspection && totalVisibleChars === 0 && nonWsChars < 15)) {
        return {
          text: joined,
          totalPages,
          pdfExtractionStatus: 'scanned_image_only',
          retrievedContentLevel: 'metadata_only',
        };
      }

      const clipped =
        joined.length > maxTextChars ? `${joined.slice(0, maxTextChars - 3).trimEnd()}...` : joined;

      const emptyPages = cleanedPages.filter((p) => p.replace(/\s+/g, '').length < 15).length;
      const isTruncated = joined.length > maxTextChars;
      const mostlyEmptyMultiPage = totalPages >= 3 && emptyPages / totalPages > 0.5;
      const mostlyInvisibleOcr =
        inspection !== null &&
        inspection.pages.reduce((sum, p) => sum + p.invisibleTextLength, 0) > totalVisibleChars;

      if (isTruncated || mostlyEmptyMultiPage || mostlyInvisibleOcr) {
        return {
          text: clipped,
          totalPages,
          pdfExtractionStatus: 'partially_extracted',
          retrievedContentLevel: 'full_text',
        };
      }

      return {
        text: clipped,
        totalPages,
        pdfExtractionStatus: 'extracted_full_text',
        retrievedContentLevel: 'full_text',
      };
    } finally {
      const maybeDestroy = (doc as unknown as { destroy?: () => Promise<void> }).destroy;
      if (typeof maybeDestroy === 'function') {
        await maybeDestroy.call(doc).catch(() => undefined);
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (isEncryptedOrCorruptPdfError(err)) {
      return {
        text: '',
        totalPages: 0,
        pdfExtractionStatus: 'encrypted_or_corrupt',
        retrievedContentLevel: 'metadata_only',
        errorReason: message,
      };
    }
    return {
      text: '',
      totalPages: 0,
      pdfExtractionStatus: 'encrypted_or_corrupt',
      retrievedContentLevel: 'metadata_only',
      errorReason: message,
    };
  }
}

async function readResponseBytesWithLimit(
  response: Response,
  maxBytes: number
): Promise<Uint8Array> {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new PrimaryFetchLimitError(
        `Response Content-Length ${declared} exceeds maxBytes limit of ${maxBytes}`
      );
    }
  }

  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new PrimaryFetchLimitError(
        `Response body size ${buf.byteLength} exceeds maxBytes limit of ${maxBytes}`
      );
    }
    return buf;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw new PrimaryFetchLimitError(
            `Streamed response exceeded maxBytes limit of ${maxBytes}`
          );
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 5) return false;
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d    // -
  );
}

export async function fetchSafePrimarySource(
  rawUrl: string,
  options: PrimaryFetchOptions = {}
): Promise<PrimaryFetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const maxTextChars = options.maxTextChars ?? DEFAULT_MAX_TEXT_CHARS;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const lookupImpl = options.lookupImpl;

  let currentUrl = rawUrl;
  let redirectsFollowed = 0;
  let response: Response | null = null;

  while (true) {
    const { url } = await validateSafeUrlAndResolve(currentUrl, lookupImpl);

    response = await fetchImpl(url.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': userAgent,
        Accept: 'application/pdf, application/xml, text/xml, text/html, text/plain;q=0.9, */*;q=0.5',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        break;
      }
      redirectsFollowed += 1;
      if (redirectsFollowed > maxRedirects) {
        throw new PrimaryFetchLimitError(
          `Exceeded maximum redirect count (${maxRedirects}) starting from ${rawUrl}`
        );
      }
      currentUrl = new URL(location, url).toString();
      continue;
    }

    break;
  }

  const finalUrl = currentUrl;
  const contentType = (response.headers.get('content-type') ?? 'application/octet-stream').toLowerCase();
  const isPdfUrl = /\.pdf(\?|#|$)/i.test(finalUrl);

  if (response.status === 401 || response.status === 402 || response.status === 403 || response.status === 451) {
    return {
      url: rawUrl,
      finalUrl,
      status: response.status,
      contentType,
      sha256: crypto.createHash('sha256').update('').digest('hex'),
      byteLength: 0,
      isPdf: isPdfUrl || contentType.includes('pdf'),
      pdfExtractionStatus: 'fetch_blocked_or_paywalled',
      retrievedContentLevel: 'metadata_only',
      text: '',
      errorReason: `HTTP ${response.status} ${response.statusText}`,
    };
  }

  if (!response.ok) {
    return {
      url: rawUrl,
      finalUrl,
      status: response.status,
      contentType,
      sha256: crypto.createHash('sha256').update('').digest('hex'),
      byteLength: 0,
      isPdf: isPdfUrl || contentType.includes('pdf'),
      pdfExtractionStatus: isPdfUrl || contentType.includes('pdf') ? 'fetch_blocked_or_paywalled' : 'not_applicable',
      retrievedContentLevel: 'metadata_only',
      text: '',
      errorReason: `HTTP ${response.status} ${response.statusText}`,
    };
  }

  const bytes = await readResponseBytesWithLimit(response, maxBytes);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const isPdf =
    contentType.includes('application/pdf') ||
    hasPdfMagicBytes(bytes) ||
    (isPdfUrl && !contentType.includes('html') && !contentType.includes('xml'));

  if (isPdf) {
    const pdfResult = await extractPdfTextFromBuffer(bytes, { maxTextChars });
    return {
      url: rawUrl,
      finalUrl,
      status: response.status,
      contentType,
      sha256,
      byteLength: bytes.byteLength,
      isPdf: true,
      pdfExtractionStatus: pdfResult.pdfExtractionStatus,
      retrievedContentLevel: pdfResult.retrievedContentLevel,
      text: pdfResult.text,
      totalPages: pdfResult.totalPages,
      errorReason: pdfResult.errorReason,
    };
  }

  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const textResult = extractTextFromHtmlOrXml(decoded, contentType, maxTextChars);
  const pdfExtractionStatus: PdfExtractionStatus =
    isPdfUrl && textResult.paywalled ? 'fetch_blocked_or_paywalled' : 'not_applicable';

  return {
    url: rawUrl,
    finalUrl,
    status: response.status,
    contentType,
    sha256,
    byteLength: bytes.byteLength,
    isPdf: false,
    pdfExtractionStatus,
    retrievedContentLevel: textResult.contentLevel,
    text: textResult.text,
    ...(textResult.paywalled ? { errorReason: 'Paywall or anti-bot gate detected in HTML response' } : {}),
  };
}

export interface SelectRelevantPassagesOptions {
  binomialName: string;
  extraTerms?: string[];
  maxChars?: number;
}

const BOILERPLATE_LINE_RE =
  /^(?:biorxiv|medrxiv|arxiv|preprint\b|this version posted|the copyright holder|all rights reserved|no reuse allowed|available under a cc-by|not certified by peer review|downloaded from|citation:|academic editor:|received:|accepted:|published:|funding:|competing interests:|data availability:|copyright\s*[©(])/i;

const PALEOBIOLOGY_DIET_TERMS: ReadonlyArray<RegExp> = [
  /\bherbiv[a-z]*/i,
  /\bcarniv[a-z]*/i,
  /\bomniv[a-z]*/i,
  /\bdiet[a-z]*/i,
  /\bfeeding\b/i,
  /\btrophic\b/i,
  /\b(?:tooth|teeth)\b/i,
  /\bdentition\b/i,
  /\bjaw[a-z]*/i,
  /\bbite[a-z]*/i,
];

const ANATOMY_FUNCTION_TERMS: ReadonlyArray<RegExp> = [
  /\bskull[a-z]*/i,
  /\bcrani(?:al|um|a)\b/i,
  /\bpostcrani[a-z]*/i,
  /\bskelet[a-z]*/i,
  /\bvertebra[a-z]*/i,
  /\blimb[a-z]*/i,
  /\blocomot[a-z]*/i,
  /\bbiomechanic[a-z]*/i,
  /\bontogen[a-z]*/i,
  /\bgrowth\b/i,
  /\bhistolog[a-z]*/i,
  /\barmor[a-z]*/i,
  /\bosteoderm[a-z]*/i,
  /\bcrest[a-z]*/i,
  /\bfrill[a-z]*/i,
  /\bhorn[a-z]*/i,
  /\btail[a-z]*/i,
  /\bfeather[a-z]*/i,
  /\bphylogen[a-z]*/i,
  /\btaxonom[a-z]*/i,
];

const SPECIMEN_STRAT_TERMS: ReadonlyArray<RegExp> = [
  /\bholotype\b/i,
  /\bspecimen[a-z]*/i,
  /\bformation\b/i,
  /\bmember\b/i,
  /\bstage\b/i,
  /\bmaastrichtian\b/i,
  /\bjurassic\b/i,
  /\btriassic\b/i,
  /\bcretaceous\b/i,
  /\bcampanian\b/i,
  /\bkimmeridgian\b/i,
  /\btithonian\b/i,
  /\bcarnian\b/i,
  /\bnorian\b/i,
];

const MUSEUM_CODE_RE =
  /\b(?:AMNH|FMNH|MOR|USNM|ROM|TMP|UALVP|CM|CMN|YPM|NHMUK|BMNH|IVPP|MPC|SMNS|MB\.R|UCMP|LACM|BHI)\s*[A-Z0-9-]*\d+\b/;

function escapePassageRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripBoilerplateHeaders(text: string, minRemainingChars: number): string {
  const lines = text.split('\n');
  const lineCounts = new Map<string, number>();
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length >= 8 && trimmed.length <= 100) {
      lineCounts.set(trimmed, (lineCounts.get(trimmed) ?? 0) + 1);
    }
  }

  // Drop repetitive running headers/footers appearing 3+ times.
  const withoutRunning = lines.filter((line) => {
    const trimmed = line.trim();
    return (lineCounts.get(trimmed) ?? 0) < 3;
  });

  // Drop leading preprint / journal front-matter boilerplate lines.
  let startIdx = 0;
  while (startIdx < withoutRunning.length && startIdx < 30) {
    const trimmed = withoutRunning[startIdx].trim();
    if (trimmed.length === 0 || BOILERPLATE_LINE_RE.test(trimmed)) {
      startIdx += 1;
      continue;
    }
    break;
  }

  const candidate = stripUnsafeText(withoutRunning.slice(startIdx).join('\n'));
  return candidate.length >= minRemainingChars ? candidate : text;
}

function snapToWordBoundary(text: string, target: number, direction: 'forward' | 'backward'): number {
  if (target <= 0) return 0;
  if (target >= text.length) return text.length;
  const maxDrift = 36;
  if (direction === 'backward') {
    for (let i = target; i >= Math.max(0, target - maxDrift); i -= 1) {
      if (/\s/.test(text[i])) return i;
    }
    return target;
  }
  for (let i = target; i <= Math.min(text.length, target + maxDrift); i += 1) {
    if (/\s/.test(text[i])) return i + 1;
  }
  return target;
}

/**
 * Selects high-signal, source-located passages from extracted document text
 * using overlapping ~450-char windows scored generically across dinosaur taxa.
 */
export function selectRelevantPassages(
  text: string,
  options: SelectRelevantPassagesOptions
): string {
  const maxChars = Math.max(120, options.maxChars ?? 2800);
  const normalized = stripUnsafeText(text);
  if (!normalized) return '';
  if (normalized.length <= maxChars) return normalized;

  const cleaned = stripBoilerplateHeaders(
    normalized,
    Math.min(normalized.length, Math.max(600, Math.floor(maxChars * 0.5)))
  );
  if (cleaned.length <= maxChars) return cleaned;

  // Locate opening abstract / intro lead (~500 chars)
  const headSlice = cleaned.slice(0, Math.min(cleaned.length, 2400));
  const sectionMatch = headSlice.match(/\b(?:abstract|introduction)\b[:.\s-]*/i);
  const leadStart =
    sectionMatch &&
    sectionMatch.index !== undefined &&
    cleaned.length - sectionMatch.index > maxChars
      ? sectionMatch.index
      : 0;
  const leadTargetEnd = Math.min(cleaned.length, leadStart + 500);
  const leadEnd =
    leadTargetEnd >= cleaned.length
      ? cleaned.length
      : snapToWordBoundary(cleaned, leadTargetEnd, 'backward');
  const leadText = cleaned.slice(leadStart, leadEnd).trim();
  const leadBlock = `[chars ${leadStart}–${leadEnd}] ${leadText}`;

  if (leadBlock.length >= maxChars) {
    return `${leadBlock.slice(0, maxChars - 3).trimEnd()}...`;
  }

  // Build target taxon regexes and extra terms
  const parts = options.binomialName.trim().split(/\s+/).filter(Boolean);
  const genus = parts[0] ?? options.binomialName.trim();
  const species = parts[1] ?? '';
  const fullBinomialRe = species
    ? new RegExp(`\\b${escapePassageRegex(genus)}\\s+${escapePassageRegex(species)}\\b`, 'i')
    : new RegExp(`\\b${escapePassageRegex(genus)}\\b`, 'i');
  const abbrevBinomialRe = species
    ? new RegExp(`\\b${escapePassageRegex(genus[0])}\\.?\\s+${escapePassageRegex(species)}\\b`, 'i')
    : null;
  const genusRe = genus ? new RegExp(`\\b${escapePassageRegex(genus)}\\b`, 'i') : null;

  const extraRegexes = (options.extraTerms ?? [])
    .map((t) => t.trim())
    .filter((t) => t.length >= 3)
    .map((t) => new RegExp(`\\b${escapePassageRegex(t)}\\b`, 'i'));

  // Partition into overlapping ~450-char windows
  const WINDOW_SIZE = 450;
  const STRIDE = 225;
  interface ScoredWindow {
    start: number;
    end: number;
    text: string;
    score: number;
  }
  const candidates: ScoredWindow[] = [];

  for (let rawStart = 0; rawStart < cleaned.length; rawStart += STRIDE) {
    const start = rawStart === 0 ? 0 : snapToWordBoundary(cleaned, rawStart, 'forward');
    const rawEnd = Math.min(cleaned.length, start + WINDOW_SIZE);
    const end = rawEnd >= cleaned.length ? cleaned.length : snapToWordBoundary(cleaned, rawEnd, 'backward');
    if (end <= start) continue;
    // Skip windows overlapping the opening lead
    if (start < leadEnd && end > leadStart) continue;

    const slice = cleaned.slice(start, end).trim();
    if (slice.length < 100 && end < cleaned.length) continue;

    let score = 0;
    if (fullBinomialRe.test(slice)) score += 6;
    else if (abbrevBinomialRe && abbrevBinomialRe.test(slice)) score += 4;
    else if (genusRe && genusRe.test(slice)) score += 3;

    for (const re of extraRegexes) {
      if (re.test(slice)) score += 3;
    }
    for (const re of PALEOBIOLOGY_DIET_TERMS) {
      if (re.test(slice)) score += 2;
    }
    for (const re of ANATOMY_FUNCTION_TERMS) {
      if (re.test(slice)) score += 2;
    }
    for (const re of SPECIMEN_STRAT_TERMS) {
      if (re.test(slice)) score += 2;
    }
    if (MUSEUM_CODE_RE.test(slice)) {
      score += 3;
    }

    // Penalize bibliography/reference-list-heavy windows
    const yearMatches = slice.match(/\((?:19|20)\d{2}\)/g);
    if ((yearMatches?.length ?? 0) >= 4 || (/\bet al\./i.test(slice) && /\bpp\.\s*\d+/i.test(slice))) {
      score -= 4;
    }

    candidates.push({ start, end, text: slice, score });
  }

  candidates.sort((a, b) => b.score - a.score || a.start - b.start);

  const SEPARATOR = '\n...\n';
  const selected: ScoredWindow[] = [];
  let usedChars = leadBlock.length;

  for (const win of candidates) {
    const overlaps = selected.some((sel) => win.start < sel.end && win.end > sel.start);
    if (overlaps) continue;
    const formatted = `[chars ${win.start}–${win.end}] ${win.text}`;
    if (usedChars + SEPARATOR.length + formatted.length > maxChars) continue;
    selected.push(win);
    usedChars += SEPARATOR.length + formatted.length;
  }

  selected.sort((a, b) => a.start - b.start);
  const assembled = [
    leadBlock,
    ...selected.map((win) => `[chars ${win.start}–${win.end}] ${win.text}`),
  ].join(SEPARATOR);

  if (assembled.length <= maxChars) return assembled;
  return `${assembled.slice(0, maxChars - 3).trimEnd()}...`;
}
