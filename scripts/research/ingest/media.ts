import {
  asNonEmptyString,
  fetchWithCacheAndRetry,
  type HttpCacheOptions,
} from './http-cache';

export interface MediaCandidate {
  source: 'wikimedia' | 'phylopic';
  title: string;
  url: string;
  descriptionUrl?: string;
  licenseShortName: string;
  licenseUrl: string | null;
  attribution: string;
  mimeType?: string;
}

export interface MediaSearchResult {
  candidates: MediaCandidate[];
  rejectedCount: number;
}

export interface MediaFetchOptions extends HttpCacheOptions {
  limit?: number;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'");
}

function stripHtmlTags(input: string): string {
  return decodeBasicEntities(input.replace(/<[^>]+>/g, ' '))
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
    'nc-sa',
    'nc-nd',
    'no-deriv',
    'noderiv',
    '-nd',
    'by-nd',
    'restricted',
    'unknown',
    'permission',
    'custom',
    'proprietary',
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

function isImageMimeAllowed(mime: string | null | undefined): boolean {
  if (!mime) return true;
  const lower = mime.toLowerCase();
  return lower.startsWith('image/');
}

export async function searchWikimediaCommons(
  binomialName: string,
  options: MediaFetchOptions = {}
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

    if (!isImageMimeAllowed(info.mime)) {
      rejectedCount += 1;
      continue;
    }

    const meta = info.extmetadata ?? {};
    const licenseShortName = stripHtmlTags(meta.LicenseShortName?.value ?? '');
    const licenseUrl = asNonEmptyString(meta.LicenseUrl?.value);

    if (!isVerifiableOpenLicense(licenseShortName, licenseUrl)) {
      rejectedCount += 1;
      continue;
    }

    const rawAttribution =
      meta.Attribution?.value ??
      meta.Artist?.value ??
      meta.Credit?.value ??
      'Wikimedia Commons contributor';
    const attribution = stripHtmlTags(rawAttribution) || 'Wikimedia Commons contributor';

    candidates.push({
      source: 'wikimedia',
      title: asNonEmptyString(page.title) ?? 'Wikimedia Commons file',
      url: info.url,
      descriptionUrl: asNonEmptyString(info.descriptionurl) ?? undefined,
      licenseShortName: licenseShortName || 'Open license',
      licenseUrl,
      attribution,
      ...(info.mime ? { mimeType: info.mime } : {}),
    });
  }

  return { candidates, rejectedCount };
}

export async function searchPhylopicImages(
  binomialName: string,
  options: MediaFetchOptions = {}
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
    const licenseName = asNonEmptyString(item.licenseName ?? licenseLink?.title);

    if (!isVerifiableOpenLicense(licenseName, licenseUrl)) {
      rejectedCount += 1;
      continue;
    }

    const rasterFiles = links.rasterFiles as Array<Record<string, unknown>> | undefined;
    const vectorFile = links.vectorFile as Record<string, unknown> | undefined;
    const sourceFile = links.sourceFile as Record<string, unknown> | undefined;

    const imageUrl =
      asNonEmptyString(vectorFile?.href) ??
      asNonEmptyString(rasterFiles?.[0]?.href) ??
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

export async function searchOpenMedia(
  binomialName: string,
  options: MediaFetchOptions = {}
): Promise<MediaSearchResult> {
  const [wikimedia, phylopic] = await Promise.all([
    searchWikimediaCommons(binomialName, options).catch(() => ({
      candidates: [] as MediaCandidate[],
      rejectedCount: 0,
    })),
    searchPhylopicImages(binomialName, options).catch(() => ({
      candidates: [] as MediaCandidate[],
      rejectedCount: 0,
    })),
  ]);

  return {
    candidates: [...wikimedia.candidates, ...phylopic.candidates],
    rejectedCount: wikimedia.rejectedCount + phylopic.rejectedCount,
  };
}
