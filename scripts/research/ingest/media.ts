import type { ProviderDiagnostic } from '../types';
import {
  asNonEmptyString,
  fetchWithCacheAndRetry,
  redactSecrets,
  type HttpCacheOptions,
} from './http-cache';

export type MediaCandidateKind =
  | 'paleoart'
  | 'fossil_photo'
  | 'skeletal_diagram'
  | 'map_layer'
  | 'silhouette';

export interface MediaCandidate {
  source: 'wikimedia' | 'phylopic';
  title: string;
  url: string;
  descriptionUrl?: string;
  licenseShortName: string;
  licenseUrl: string | null;
  attribution: string;
  mimeType?: string;
  taxonomicScope?: 'species' | 'genus';
  kind: MediaCandidateKind;
  isConceptIllustration: boolean;
}

export interface MediaSearchResult {
  candidates: MediaCandidate[];
  rejectedCount: number;
  diagnostics?: ProviderDiagnostic[];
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

const REFERENCE_CLAUSE_SPLIT_RE =
  /\b(?:based\s+on|derived\s+from|adapted\s+from|traced\s+from|copied\s+from|inspired\s+by|after\s+a\b|references?:|skeletal\s+by|skeleton\s+by)\b/i;

const SILHOUETTE_RE = /\bsilhouettes?\b/i;

const MAP_LAYER_RE =
  /\b(?:(?:range|distribution|locality|fossil|paleo|palaeo|geographic(?:al)?)\s+maps?|paleomaps?|palaeomaps?|map\s+of\b|maps?\.(?:gif|png|jpe?g|svg))\b/i;

const LIFE_RECONSTRUCTION_RE =
  /\b(?:life\s+(?:reconstructions?|restorations?)|restorations?|reconstructions?|pala?eoart|artist['’]?s?\s+impression|paintings?|artwork|illustrations?|drawings?|cgi|render(?:ing)?|sculpture|models?|diorama)\b/i;

const SKELETAL_DIAGRAM_RE =
  /\b(?:skeletal\s+(?:diagram|drawing|illustration|schematic|reconstruction|figure|chart)|osteolog(?:y|ical)\s+(?:diagram|drawing|illustration|figure)|bone\s+(?:drawing|diagram|illustration)|anatomical\s+(?:diagram|drawing|illustration)|skull\s+(?:diagram|drawing))\b/i;

const RECONSTRUCTION_RE =
  /\b(?:restorations?|reconstruct(?:ions?|ed)|pala?eoart|artist['’]?s?\s+impression|paintings?|sketch|artwork|cgi|render(?:ing)?|models?|illustrations?|drawings?|diagrams?|sculpture|figurine|diorama|casts?|replicas?)\b/i;

const DERIVED_IMAGE_RE =
  /\b(?:art|watercolou?rs?|based\s+on|(?:adapted|derived|traced|copied)\s+from|inspired\s+by)\b/i;

const SPECIMEN_PHOTO_RE =
  /^(?:File:\s*)?(?:an?\s+)?photo(?:graph)?s?\s+of\s+(?:[\p{L}\d]+\s+){0,6}(?:fossils?|specimens?|holotype|paratype|lectotype|neotype)\b/iu;

const BOT_USERNAME_RE = /(?:bot$|^(?:commonsdelinker|flickreviewr)$)/i;

function normalizeMediaText(value: string): string {
  return stripHtmlTags(value).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function extractSubjectDescription(imageDescription: string | undefined): string {
  if (!imageDescription) return '';
  const normalized = normalizeMediaText(imageDescription);
  const splitIdx = normalized.search(REFERENCE_CLAUSE_SPLIT_RE);
  return (splitIdx >= 0 ? normalized.slice(0, splitIdx) : normalized).trim();
}

export function hasReconstructionMetadata(text: string): boolean {
  const normalized = text.replace(/[_-]+/g, ' ');
  return RECONSTRUCTION_RE.test(normalized) || DERIVED_IMAGE_RE.test(normalized) ||
    SILHOUETTE_RE.test(normalized) ||
    SKELETAL_DIAGRAM_RE.test(normalized);
}

export function classifyWikimediaMedia(input: {
  title?: string;
  objectName?: string;
  imageDescription?: string;
  categories?: string;
}): Pick<MediaCandidate, 'kind' | 'isConceptIllustration'> {
  const subjectDescription = extractSubjectDescription(input.imageDescription);
  const fullImageDescription = normalizeMediaText(input.imageDescription ?? '');
  const subjectFields = [input.title, input.objectName, subjectDescription]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeMediaText)
    .filter((v) => v.length > 0);
  const subjectCombined = subjectFields.join(' ');
  const categoriesNormalized = normalizeMediaText(input.categories ?? '');
  const fullContext = `${subjectCombined} ${categoriesNormalized}`.trim();
  const fullRawContext = `${[input.title, input.objectName, fullImageDescription]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeMediaText)
    .join(' ')} ${categoriesNormalized}`.trim();

  const hasLifeReconstructionSubject = LIFE_RECONSTRUCTION_RE.test(subjectCombined);
  const hasSkeletalSubject = SKELETAL_DIAGRAM_RE.test(subjectCombined);
  const hasSpecimenPhotoSubject = subjectFields.some((field) => SPECIMEN_PHOTO_RE.test(field));

  // 1. Silhouette
  if (
    SILHOUETTE_RE.test(subjectCombined) ||
    (SILHOUETTE_RE.test(categoriesNormalized) &&
      !hasLifeReconstructionSubject &&
      !hasSpecimenPhotoSubject)
  ) {
    return { kind: 'silhouette', isConceptIllustration: false };
  }

  // 2. Map layer (range, distribution, locality, fossil, paleomap, or map.<ext>)
  if (MAP_LAYER_RE.test(fullContext)) {
    return { kind: 'map_layer', isConceptIllustration: false };
  }

  // 3. Life reconstruction / paleoart in subject fields (not skeletal/osteological diagram)
  if (hasLifeReconstructionSubject && !hasSkeletalSubject) {
    return { kind: 'paleoart', isConceptIllustration: true };
  }

  // 4. Skeletal / osteological diagram in subject fields (ignoring "based on ..." references)
  if (hasSkeletalSubject) {
    return { kind: 'skeletal_diagram', isConceptIllustration: false };
  }

  // 5. Explicit fossil specimen photograph in subject fields without reconstruction/derived cues
  if (hasSpecimenPhotoSubject && !hasReconstructionMetadata(fullRawContext)) {
    return { kind: 'fossil_photo', isConceptIllustration: false };
  }

  // 6. Conservative fallback
  return { kind: 'paleoart', isConceptIllustration: true };
}

function appendRevisionContributors(
  primaryAttribution: string,
  imageinfo: ReadonlyArray<{ user?: string }> | undefined
): string {
  if (!imageinfo || imageinfo.length === 0) {
    return primaryAttribution;
  }

  const primaryLower = primaryAttribution.toLowerCase();
  const seen = new Set<string>();
  const extraContributors: string[] = [];

  for (const rev of imageinfo) {
    const user = asNonEmptyString(rev.user);
    if (!user) continue;
    const normalized = user.trim();
    const lower = normalized.toLowerCase();
    if (BOT_USERNAME_RE.test(normalized)) continue;
    if (seen.has(lower)) continue;
    seen.add(lower);
    if (primaryLower.includes(lower)) continue;
    extraContributors.push(normalized);
  }

  if (extraContributors.length === 0) {
    return primaryAttribution;
  }

  return `${primaryAttribution}; revised by ${extraContributors.join(', ')}`;
}

export async function searchWikimediaCommons(
  binomialName: string,
  options: MediaFetchOptions = {}
): Promise<MediaSearchResult> {
  const limit = options.limit ?? 5;
  const searchUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    binomialName
  )}&srnamespace=6&srlimit=${limit}&format=json`;

  const wikimediaOptions: HttpCacheOptions = {
    ...options,
    maxRetries: options.maxRetries ?? 4,
    baseDelayMs: options.baseDelayMs ?? 1_000,
  };

  const searchRes = await fetchWithCacheAndRetry<{
    query?: { search?: Array<{ title?: string }> };
  }>('wikimedia', searchUrl, 'json', wikimediaOptions);

  const titles = (searchRes.body.query?.search ?? [])
    .map((entry) => asNonEmptyString(entry.title))
    .filter((t): t is string => t !== null);

  if (titles.length === 0) {
    return { candidates: [], rejectedCount: 0 };
  }

  const infoUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    titles.join('|')
  )}&prop=imageinfo&iiprop=url|extmetadata|mime|user|comment&iilimit=10&format=json`;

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
            user?: string;
            comment?: string;
            extmetadata?: Record<string, { value?: string }>;
          }>;
        }
      >;
    };
  }>('wikimedia', infoUrl, 'json', wikimediaOptions);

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
    const primaryAttribution = stripHtmlTags(rawAttribution) || 'Wikimedia Commons contributor';
    const attribution = appendRevisionContributors(primaryAttribution, page.imageinfo);

    const title = asNonEmptyString(page.title) ?? 'Wikimedia Commons file';
    const classification = classifyWikimediaMedia({
      title,
      objectName: meta.ObjectName?.value,
      imageDescription: meta.ImageDescription?.value,
      categories: meta.Categories?.value,
    });

    candidates.push({
      source: 'wikimedia',
      title,
      url: info.url,
      descriptionUrl: asNonEmptyString(info.descriptionurl) ?? undefined,
      licenseShortName: licenseShortName || 'Open license',
      licenseUrl,
      attribution,
      taxonomicScope: 'species',
      kind: classification.kind,
      isConceptIllustration: classification.isConceptIllustration,
      ...(info.mime ? { mimeType: info.mime } : {}),
    });
  }

  return { candidates, rejectedCount };
}

async function queryPhylopicByName(
  queryName: string,
  taxonomicScope: 'species' | 'genus',
  options: MediaFetchOptions = {}
): Promise<MediaSearchResult> {
  const normalizedQuery = queryName.trim().toLowerCase();
  const indexUrl = `https://api.phylopic.org/images?filter_name=${encodeURIComponent(
    normalizedQuery
  )}`;

  const { body: indexBody } = await fetchWithCacheAndRetry<{
    build?: number;
    _embedded?: { items?: Array<Record<string, unknown>> };
    items?: Array<Record<string, unknown>>;
  }>('phylopic', indexUrl, 'json', options);

  let items = indexBody._embedded?.items ?? indexBody.items;
  if (!items && typeof indexBody.build === 'number') {
    const pageUrl = `https://api.phylopic.org/images?build=${indexBody.build}&filter_name=${encodeURIComponent(
      normalizedQuery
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

    const selfLink = links.self as Record<string, unknown> | undefined;
    const contributor = links.contributor as Record<string, unknown> | undefined;
    const title =
      asNonEmptyString(selfLink?.title ?? item.specific ?? item.uuid ?? item.title) ??
      `${queryName} silhouette`;

    const rawSelfHref = asNonEmptyString(selfLink?.href);
    const uuid = asNonEmptyString(item.uuid);
    let descriptionUrl: string | undefined;
    if (uuid) {
      descriptionUrl = `https://www.phylopic.org/images/${encodeURIComponent(uuid)}`;
    } else if (rawSelfHref) {
      const apiMatch = rawSelfHref.match(
        /^https?:\/\/api\.phylopic\.org\/images\/([^/?#]+)/i
      );
      if (apiMatch) {
        descriptionUrl = `https://www.phylopic.org/images/${apiMatch[1]}`;
      } else if (/^https?:\/\/(?:www\.)?phylopic\.org\/images\//i.test(rawSelfHref)) {
        descriptionUrl = rawSelfHref.replace(/^http:\/\//i, 'https://');
      }
    }

    candidates.push({
      source: 'phylopic',
      title,
      url: imageUrl,
      ...(descriptionUrl ? { descriptionUrl } : {}),
      licenseShortName,
      licenseUrl,
      attribution: asNonEmptyString(item.attribution) ??
        asNonEmptyString(contributor?.title) ?? 'PhyloPic contributor',
      taxonomicScope,
      kind: 'silhouette',
      isConceptIllustration: false,
    });
  }

  return { candidates, rejectedCount };
}

export async function searchPhylopicImages(
  binomialName: string,
  options: MediaFetchOptions = {}
): Promise<MediaSearchResult> {
  const speciesResult = await queryPhylopicByName(binomialName, 'species', options);
  if (speciesResult.candidates.length > 0) {
    return speciesResult;
  }

  const genus = binomialName.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const normalizedBinomial = binomialName.trim().toLowerCase();
  if (!genus || genus === normalizedBinomial) {
    return speciesResult;
  }

  const genusResult = await queryPhylopicByName(genus, 'genus', options);
  return {
    candidates: genusResult.candidates,
    rejectedCount: speciesResult.rejectedCount + genusResult.rejectedCount,
  };
}

export async function searchOpenMedia(
  binomialName: string,
  options: MediaFetchOptions = {}
): Promise<MediaSearchResult> {
  const diagnostics: ProviderDiagnostic[] = [];

  const runMediaProvider = async (
    provider: 'wikimedia' | 'phylopic',
    fn: () => Promise<MediaSearchResult>
  ): Promise<MediaSearchResult> => {
    try {
      const result = await fn();
      diagnostics.push({
        provider,
        status: result.candidates.length > 0 ? 'ok' : 'empty',
        resultCount: result.candidates.length,
      });
      return result;
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      const message = redactSecrets(rawMessage).trim() || `${provider} search failed`;
      diagnostics.push({
        provider,
        status: 'error',
        message,
      });
      return { candidates: [], rejectedCount: 0 };
    }
  };

  const [wikimedia, phylopic] = await Promise.all([
    runMediaProvider('wikimedia', () => searchWikimediaCommons(binomialName, options)),
    runMediaProvider('phylopic', () => searchPhylopicImages(binomialName, options)),
  ]);

  return {
    candidates: [...wikimedia.candidates, ...phylopic.candidates],
    rejectedCount: wikimedia.rejectedCount + phylopic.rejectedCount,
    diagnostics,
  };
}
