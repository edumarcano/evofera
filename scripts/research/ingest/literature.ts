import type {
  AccessStatus,
  OaStatus,
  PdfExtractionStatus,
  ProviderDiagnostic,
  RetrievedContentLevel,
} from '../types';
import {
  asNonEmptyString,
  asNumber,
  fetchWithCacheAndRetry,
  normalizeDoi,
  redactSecrets,
  type HttpCacheOptions,
} from './http-cache';
import {
  extractTextFromHtmlOrXml,
  fetchSafePrimarySource,
  selectRelevantPassages,
  stripUnsafeText,
  type DnsLookupFn,
} from './primary-fetch';

export type { AccessStatus, OaStatus };
export type LiteratureProvider = 'openalex' | 'crossref' | 'europepmc';

export interface LiteratureWork {
  id: string;
  provider: LiteratureProvider;
  providers: LiteratureProvider[];
  title: string;
  doi: string | null;
  pmcid: string | null;
  url: string;
  pdfUrl: string | null;
  publicationYear: number | null;
  journal: string | null;
  authors?: string[];
  oaStatus: OaStatus;
  retrievedContentLevel: RetrievedContentLevel;
  pdfExtractionStatus: PdfExtractionStatus;
  accessStatus: AccessStatus;
  domainScore: number;
  extractedCharCount: number;
  excerpt: string;
  sha256?: string;
}

export interface LiteratureRejection {
  provider: LiteratureProvider;
  title: string;
  doi: string | null;
  reason: string;
}

export interface LiteratureIngestResult {
  works: LiteratureWork[];
  rejected: LiteratureRejection[];
  diagnostics: ProviderDiagnostic[];
}

export interface LiteratureFetchOptions extends HttpCacheOptions {
  limit?: number;
  apiKey?: string;
  fetchFullText?: boolean;
  maxFullTextFetches?: number;
  lookupImpl?: DnsLookupFn;
  maxPdfBytes?: number;
  maxExcerptChars?: number;
  maxFullTextExcerptChars?: number;
  extraTerms?: string[];
}

interface RawCandidateWork {
  id: string;
  rawSourceId?: string;
  provider: LiteratureProvider;
  title: string;
  doi: string | null;
  pmcid: string | null;
  url: string;
  pdfUrl: string | null;
  publicationYear: number | null;
  journal: string | null;
  authors?: string[];
  oaStatus: OaStatus;
  abstractText: string | null;
  hasJatsFullTextHint?: boolean;
}

const FRAGMENT_TITLE_RE =
  /^(figure|fig\.?|table|plate|supplementary\s+(figure|table|data|material|information|file)|supporting\s+information|additional\s+file\s+\d+|appendix|erratum|corrigendum|retraction|editorial|book\s+review|front\s+matter|back\s+matter|table\s+of\s+contents|cover(\s+image)?|dataset|raw\s+data)\b/i;

const NEGATIVE_DOMAIN_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  {
    label: 'ml_cs',
    pattern:
      /\b(machine learning|deep learning|neural network|convolutional|transformer|large language model|llm|computer vision|object detection|natural language processing|reinforcement learning|yolov\d*|resnet|bert|chatgpt|gpt-\d|benchmark dataset|software engineering|blockchain|autonomous driving|image classification)\b/i,
  },
  {
    label: 'education',
    pattern:
      /\b(curriculum|lesson plan|classroom|kindergarten|elementary school|middle school|high school|pedagog(?:y|ical)|student questionnaire|visitor survey|worksheet|jurassic park|jurassic world|video game|box office)\b/i,
  },
  {
    label: 'tick_homonym',
    pattern:
      /\b(ticks?|ixodid|ixodidae|amblyomma|rhipicephalus|dermacentor|acarina|acarology|babesia|borrelia|lyme disease|engorged|nymphal|ectoparasite|parasitoid|veterinary|livestock)\b/i,
  },
  {
    label: 'botanical_homonym',
    pattern:
      /\b(botanical|botany|herbarium|cultivar|angiosperm|bryophyte|poaceae|asteraceae|orchidaceae|germination|seedling|photosynthesis|chlorophyll|stamen|pistil|rhizome|flora of)\b/i,
  },
  {
    label: 'molecular_trex_homonym',
    pattern:
      /\b(t-rex\s*(?:293|cell|cells|system)|tetracycline-regulated|hek293|hela|plasmid|transfection|sirna|western blot|mrna expression|crispr)\b/i,
  },
];

const PALEO_POSITIVE_TERMS: ReadonlyArray<RegExp> = [
  /\bdinosaur(?:ia|s)?\b/i,
  /\btheropod(?:a|s)?\b/i,
  /\bsauropod(?:a|s|omorph[a]?)?\b/i,
  /\bornithischian(?:s)?\b/i,
  /\bceratopsian(?:s)?\b/i,
  /\bhadrosaur(?:id|idae|s)?\b/i,
  /\bankylosaur(?:id|idae|ia|s)?\b/i,
  /\bstegosaur(?:id|idae|ia|s)?\b/i,
  /\barchosaur(?:ia|s)?\b/i,
  /\bpala?eontolog(?:y|ical|ist)\b/i,
  /\bpala?eobiolog(?:y|ical)\b/i,
  /\bfossil(?:s|ized)?\b/i,
  /\b(?:holotype|lectotype|neotype|paratype)\b/i,
  /\bspecimen(?:s)?\b/i,
  /\bskelet(?:on|al)\b/i,
  /\bosteolog(?:y|ical)\b/i,
  /\b(?:skull|crani(?:al|um)|mandible|dentition|vertebra(?:e|l)?|femur|pelvis|forelimb)\b/i,
  /\b(?:formation|stratigraph(?:y|ic)|taphonom(?:y|ic)|bonebed|quarry)\b/i,
  /\b(?:cretaceous|jurassic|triassic|maastrichtian|campanian|kimmeridgian|tithonian|carnian|mesozoic)\b/i,
  /\b(?:phylogen(?:y|etic)|cladistic|morpholog(?:y|ical)|biomechanic(?:s|al)|ontogen(?:y|etic)|histolog(?:y|ical))\b/i,
  /\b(?:hell creek|morrison|ischigualasto|lance formation|scollard|frenchman)\b/i,
];

const LIFESTYLE_EVOLUTION_BONUS_TERMS: ReadonlyArray<RegExp> = [
  /\b(?:locomot(?:ion|or)|walking|running|gait|speed|agility|rotational inertia|posture)\b/i,
  /\b(?:sensor(?:y)?|endocast|olfact(?:ory|ion)|binocular|vision|inner ear|semicircular canal|hearing|cochlea)\b/i,
  /\b(?:pala?eoecolog(?:y|ical)|niche partition(?:ing)?|habitat|community structure|predator[- ]prey|trophic|diet(?:ary)?|microwear|feeding)\b/i,
  /\b(?:display|signal(?:ing|ling)|socio[- ]sexual|ornament(?:ation|al)?|species recognition|combat|lesion(?:s)?)\b/i,
  /\b(?:gregarious(?:ness)?|social(?:ity)?|herd(?:ing)?|parental care|hatchling(?:s)?|ontogenetic niche)\b/i,
  /\b(?:convergent|forelimb reduction|gigantism|trade[- ]?off|allometr(?:y|ic)|bite force|soft tissue(?:s)?)\b/i,
];

const DEFAULT_PALEOBIOLOGY_PASSAGE_TERMS: string[] = [
  'locomotion',
  'sensory',
  'endocast',
  'ecology',
  'niche',
  'diet',
  'feeding',
  'display',
  'signaling',
  'ontogeny',
  'evolution',
  'trade-off',
  'behavior',
  'behaviour',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface PaleontologyWorkEvaluation {
  accepted: boolean;
  score: number;
  reason: string;
  hasFullBinomial: boolean;
  hasAbbrevBinomial: boolean;
  hasGenus: boolean;
  paleoHits: number;
  negativeHits: number;
}

function evaluatePaleontologyWork(
  binomialName: string,
  title: string,
  abstractText: string | null,
  journal: string | null
): PaleontologyWorkEvaluation {
  const cleanTitle = title.trim();
  if (cleanTitle.length < 10 || FRAGMENT_TITLE_RE.test(cleanTitle) || /^[\d.\s-]+$/.test(cleanTitle)) {
    return {
      accepted: false,
      score: -10,
      reason: 'figure_or_fragment',
      hasFullBinomial: false,
      hasAbbrevBinomial: false,
      hasGenus: false,
      paleoHits: 0,
      negativeHits: 0,
    };
  }

  const parts = binomialName.trim().split(/\s+/).filter(Boolean);
  const genus = parts[0] ?? binomialName;
  const species = parts[1] ?? '';

  const corpus = [cleanTitle, journal ?? '', abstractText ?? ''].join(' ');
  const fullBinomialRe = species
    ? new RegExp(`\\b${escapeRegex(genus)}\\s+${escapeRegex(species)}\\b`, 'i')
    : new RegExp(`\\b${escapeRegex(genus)}\\b`, 'i');
  const abbrevBinomialRe = species
    ? new RegExp(`\\b${escapeRegex(genus[0])}\\.?\\s+${escapeRegex(species)}\\b`, 'i')
    : null;
  const genusRe = new RegExp(`\\b${escapeRegex(genus)}\\b`, 'i');

  const hasFullBinomial = fullBinomialRe.test(corpus);
  const hasAbbrevBinomial = abbrevBinomialRe ? abbrevBinomialRe.test(corpus) : false;
  const hasGenus = genusRe.test(corpus);

  let paleoHits = 0;
  for (const term of PALEO_POSITIVE_TERMS) {
    if (term.test(corpus)) {
      paleoHits += 1;
    }
  }

  const matchedNegatives: string[] = [];
  for (const { label, pattern } of NEGATIVE_DOMAIN_PATTERNS) {
    if (pattern.test(corpus)) {
      matchedNegatives.push(label);
    }
  }

  if (!hasFullBinomial && !hasAbbrevBinomial && !hasGenus) {
    return {
      accepted: false,
      score: -5,
      reason: 'taxon_mismatch',
      hasFullBinomial,
      hasAbbrevBinomial,
      hasGenus,
      paleoHits,
      negativeHits: matchedNegatives.length,
    };
  }

  if (matchedNegatives.length > 0 && (paleoHits === 0 || matchedNegatives.length >= paleoHits)) {
    return {
      accepted: false,
      score: -matchedNegatives.length * 4 + paleoHits,
      reason: `rejected_domain:${matchedNegatives.join(',')}`,
      hasFullBinomial,
      hasAbbrevBinomial,
      hasGenus,
      paleoHits,
      negativeHits: matchedNegatives.length,
    };
  }

  if (!hasFullBinomial && paleoHits === 0) {
    return {
      accepted: false,
      score: 0,
      reason: 'ambiguous_taxon_without_paleo_context',
      hasFullBinomial,
      hasAbbrevBinomial,
      hasGenus,
      paleoHits,
      negativeHits: matchedNegatives.length,
    };
  }

  let lifestyleBonus = 0;
  for (const term of LIFESTYLE_EVOLUTION_BONUS_TERMS) {
    if (term.test(corpus)) {
      lifestyleBonus += 1;
    }
  }
  const score =
    (hasFullBinomial ? 4 : 2) +
    paleoHits * 2 +
    Math.min(lifestyleBonus, 6) -
    matchedNegatives.length * 4;
  if (score < 2) {
    return {
      accepted: false,
      score,
      reason: 'low_paleo_relevance',
      hasFullBinomial,
      hasAbbrevBinomial,
      hasGenus,
      paleoHits,
      negativeHits: matchedNegatives.length,
    };
  }

  return {
    accepted: true,
    score,
    reason: 'accepted',
    hasFullBinomial,
    hasAbbrevBinomial,
    hasGenus,
    paleoHits,
    negativeHits: matchedNegatives.length,
  };
}

export function scorePaleontologyWork(
  binomialName: string,
  title: string,
  abstractText: string | null,
  journal: string | null
): { accepted: boolean; score: number; reason: string } {
  const result = evaluatePaleontologyWork(binomialName, title, abstractText, journal);
  return { accepted: result.accepted, score: result.score, reason: result.reason };
}

export function reconstructOpenAlexAbstract(
  invertedIndex: Record<string, number[]> | null | undefined,
  maxChars = 2000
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
  const text = stripUnsafeText(tokens.map((t) => t.word).join(' ').replace(/\s+/g, ' '));
  if (!text) return null;
  return text.length > maxChars ? `${text.slice(0, maxChars - 3).trimEnd()}...` : text;
}

function stripInlineMarkup(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = stripUnsafeText(raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
  return cleaned.length > 0 ? cleaned : null;
}

// Never promote a later author to first position when a record is incomplete.
// Display names and initials alone cannot identify family names reliably.
function structuredAuthors(entries: unknown, field: 'family' | 'lastName'): string[] {
  if (!Array.isArray(entries)) return [];
  const authors: string[] = [];
  for (const entry of entries) {
    const name = asNonEmptyString(entry?.[field]) ??
      (field === 'family' ? asNonEmptyString(entry?.name) : null);
    const clean = name && stripUnsafeText(name).trim();
    if (!clean) return [];
    authors.push(clean);
  }
  return authors;
}

export function extractCrossrefAuthors(item: Record<string, unknown>): string[] {
  return structuredAuthors(item.author, 'family');
}

export function extractEuropePmcAuthors(item: Record<string, unknown>): string[] {
  return structuredAuthors((item.authorList as { author?: unknown } | undefined)?.author, 'lastName');
}

export function formatAuthorCitationLabel(
  authors: readonly string[] | undefined,
  year: number | null | undefined
): string | undefined {
  if (!authors || authors.length === 0) return undefined;
  const cleanAuthors = authors.map((a) => a.trim()).filter((a) => a.length > 0);
  if (cleanAuthors.length === 0) return undefined;

  const base =
    cleanAuthors.length === 1
      ? cleanAuthors[0]
      : cleanAuthors.length === 2
        ? `${cleanAuthors[0]} and ${cleanAuthors[1]}`
        : `${cleanAuthors[0]} et al.`;

  if (typeof year === 'number' && Number.isInteger(year)) {
    return `${base}, ${year}`;
  }
  return base;
}

function extractPmcidFromOpenAlexWork(work: Record<string, unknown>): string | null {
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
      if (match) return match[1].toUpperCase();
    }
  }
  return null;
}

export async function searchOpenAlexWorks(
  binomialName: string,
  options: LiteratureFetchOptions = {}
): Promise<RawCandidateWork[]> {
  const limit = options.limit ?? 15;
  const apiKey = options.apiKey ?? process.env.OPENALEX_API_KEY;
  const quoted = `"${binomialName.trim()}"`;
  const canonicalUrl = `https://api.openalex.org/works?search=${encodeURIComponent(
    quoted
  )}&sort=relevance_score:desc&per-page=${limit}`;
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
  const candidates: RawCandidateWork[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const work = results[i];
    const id = asNonEmptyString(work.id) ?? `openalex-${i + 1}`;
    const title = stripInlineMarkup(asNonEmptyString(work.title ?? work.display_name)) ?? '';
    if (!title) continue;

    const doi = normalizeDoi(work.doi);
    const oaObj = (work.open_access as Record<string, unknown> | undefined) ?? {};
    const oaStatus: OaStatus =
      oaObj.is_oa === true ? 'open' : oaObj.is_oa === false ? 'closed' : 'unknown';

    const bestOa = work.best_oa_location as Record<string, unknown> | undefined;
    const primaryLoc = work.primary_location as Record<string, unknown> | undefined;
    const pdfUrl =
      asNonEmptyString(bestOa?.pdf_url) ?? asNonEmptyString(primaryLoc?.pdf_url) ?? null;
    const landingUrl =
      asNonEmptyString(bestOa?.landing_page_url ?? bestOa?.url_for_landing_page) ??
      asNonEmptyString(primaryLoc?.landing_page_url);
    const url = landingUrl ?? pdfUrl ?? (doi ? `https://doi.org/${doi}` : id);

    const sourceObj = (primaryLoc?.source as Record<string, unknown> | undefined) ?? undefined;
    const journal = asNonEmptyString(sourceObj?.display_name);
    const publicationYear = asNumber(work.publication_year);
    const pmcid = extractPmcidFromOpenAlexWork(work);
    const abstractText =
      reconstructOpenAlexAbstract(
        work.abstract_inverted_index as Record<string, number[]> | undefined
      ) ?? stripInlineMarkup(asNonEmptyString(work.abstract));

    candidates.push({
      id,
      provider: 'openalex',
      title,
      doi,
      pmcid,
      url,
      pdfUrl,
      publicationYear: publicationYear !== null ? Math.trunc(publicationYear) : null,
      journal,
      oaStatus,
      abstractText,
    });
  }

  return candidates;
}

export async function searchCrossrefWorks(
  binomialName: string,
  options: LiteratureFetchOptions = {}
): Promise<RawCandidateWork[]> {
  const limit = options.limit ?? 15;
  const quoted = `"${binomialName.trim()}"`;
  const url = `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(
    quoted
  )}&filter=${encodeURIComponent('type:journal-article,type:book-chapter')}&rows=${limit}`;

  const { body } = await fetchWithCacheAndRetry<{
    message?: { items?: Array<Record<string, unknown>> };
  }>('crossref', url, 'json', options);

  const items = body.message?.items ?? [];
  const candidates: RawCandidateWork[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const doi = normalizeDoi(item.DOI);
    const rawTitle = Array.isArray(item.title) ? item.title[0] : item.title;
    const title = stripInlineMarkup(asNonEmptyString(rawTitle)) ?? '';
    if (!title) continue;

    const rawJournal = Array.isArray(item['container-title'])
      ? item['container-title'][0]
      : item['container-title'];
    const journal = stripInlineMarkup(asNonEmptyString(rawJournal));

    const dateObj =
      (item.published as Record<string, unknown> | undefined) ??
      (item['published-print'] as Record<string, unknown> | undefined) ??
      (item['published-online'] as Record<string, unknown> | undefined) ??
      (item.issued as Record<string, unknown> | undefined);
    const dateParts = dateObj?.['date-parts'] as number[][] | undefined;
    const year = asNumber(dateParts?.[0]?.[0]);

    const abstractText = stripInlineMarkup(asNonEmptyString(item.abstract));
    const authors = extractCrossrefAuthors(item);

    const links = Array.isArray(item.link) ? (item.link as Array<Record<string, unknown>>) : [];
    const pdfLink = links.find(
      (l) =>
        typeof l['content-type'] === 'string' &&
        l['content-type'].toLowerCase().includes('pdf') &&
        asNonEmptyString(l.URL)
    );
    const pdfUrl = pdfLink ? asNonEmptyString(pdfLink.URL) : null;

    const urlValue =
      asNonEmptyString(item.URL) ??
      (doi ? `https://doi.org/${doi}` : `https://api.crossref.org/works/${i + 1}`);

    candidates.push({
      id: doi ? `crossref:${doi}` : `crossref-${i + 1}`,
      provider: 'crossref',
      title,
      doi,
      pmcid: null,
      url: urlValue,
      pdfUrl,
      publicationYear: year !== null ? Math.trunc(year) : null,
      journal,
      ...(authors.length > 0 ? { authors } : {}),
      oaStatus: 'unknown',
      abstractText,
    });
  }

  return candidates;
}

export async function searchEuropePmcWorks(
  binomialName: string,
  options: LiteratureFetchOptions = {}
): Promise<RawCandidateWork[]> {
  const limit = options.limit ?? 15;
  const quoted = `"${binomialName.trim()}"`;
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
    quoted
  )}&resultType=lite&format=json&pageSize=${limit}`;

  const { body } = await fetchWithCacheAndRetry<{
    resultList?: { result?: Array<Record<string, unknown>> };
  }>('europepmc', url, 'json', {
    ...options,
    timeoutMs: options.timeoutMs ?? 20_000,
  });

  const results = body.resultList?.result ?? [];
  const candidates: RawCandidateWork[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const item = results[i];
    const title = stripInlineMarkup(asNonEmptyString(item.title)) ?? '';
    if (!title) continue;

    const doi = normalizeDoi(item.doi);
    const pmcidRaw = asNonEmptyString(item.pmcid);
    const pmcid = pmcidRaw
      ? pmcidRaw.toUpperCase().startsWith('PMC')
        ? pmcidRaw.toUpperCase()
        : `PMC${pmcidRaw}`
      : null;

    const isOpen = String(item.isOpenAccess ?? '').toUpperCase() === 'Y';
    const oaStatus: OaStatus = isOpen ? 'open' : item.isOpenAccess ? 'closed' : 'unknown';

    const fullTextList = (item.fullTextUrlList as { fullTextUrl?: Array<Record<string, unknown>> } | undefined)
      ?.fullTextUrl;
    const pdfEntry = fullTextList?.find(
      (entry) =>
        String(entry.documentStyle ?? '').toLowerCase() === 'pdf' &&
        asNonEmptyString(entry.url)
    );
    const htmlEntry = fullTextList?.find(
      (entry) =>
        String(entry.documentStyle ?? '').toLowerCase() === 'html' &&
        asNonEmptyString(entry.url)
    );
    const pdfUrl = pdfEntry ? asNonEmptyString(pdfEntry.url) : null;
    const urlValue =
      (htmlEntry ? asNonEmptyString(htmlEntry.url) : null) ??
      (pmcid ? `https://europepmc.org/article/PMC/${pmcid}` : null) ??
      (doi ? `https://doi.org/${doi}` : `https://europepmc.org/search?query=${encodeURIComponent(quoted)}`);

    const year = asNumber(item.pubYear);
    const journal = stripInlineMarkup(
      asNonEmptyString(item.journalTitle) ??
        asNonEmptyString((item.journalInfo as { journal?: { title?: string } } | undefined)?.journal?.title)
    );
    const abstractText = stripInlineMarkup(asNonEmptyString(item.abstractText));
    const authors = extractEuropePmcAuthors(item);

    candidates.push({
      id: pmcid ? `epmc:${pmcid}` : `epmc-${asNonEmptyString(item.id) ?? i + 1}`,
      rawSourceId: asNonEmptyString(item.id) ?? undefined,
      provider: 'europepmc',
      title,
      doi,
      pmcid,
      url: urlValue,
      pdfUrl,
      publicationYear: year !== null ? Math.trunc(year) : null,
      journal,
      ...(authors.length > 0 ? { authors } : {}),
      oaStatus,
      abstractText,
      hasJatsFullTextHint: Boolean(pmcid && (isOpen || String(item.inPMC ?? '').toUpperCase() === 'Y' || String(item.inEPMC ?? '').toUpperCase() === 'Y')),
    });
  }

  return candidates;
}

function normalizeTitleKey(title: string, year: number | null): string {
  const norm = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${norm}::${year ?? 'na'}`;
}

async function fetchJatsXmlText(
  pmcid: string,
  options: LiteratureFetchOptions
): Promise<{ text: string; contentLevel: RetrievedContentLevel } | null> {
  const normalized = pmcid.toUpperCase().startsWith('PMC') ? pmcid.toUpperCase() : `PMC${pmcid}`;
  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(
    normalized
  )}/fullTextXML`;

  try {
    const res = await fetchWithCacheAndRetry<string>('europepmc', url, 'text', {
      ...options,
      timeoutMs: Math.min(options.timeoutMs ?? 10_000, 10_000),
      maxRetries: Math.min(options.maxRetries ?? 1, 1),
    });
    const extracted = extractTextFromHtmlOrXml(res.body, 'application/xml');
    if (extracted.paywalled || extracted.text.length === 0) {
      return null;
    }
    return { text: extracted.text, contentLevel: extracted.contentLevel };
  } catch {
    return null;
  }
}

async function fetchEuropePmcCoreAbstract(
  itemId: string | undefined,
  pmcid: string | null,
  options: LiteratureFetchOptions
): Promise<string | null> {
  const query = pmcid
    ? `PMCID:${pmcid.toUpperCase().startsWith('PMC') ? pmcid.toUpperCase() : `PMC${pmcid}`}`
    : itemId
      ? `EXT_ID:${itemId}`
      : null;
  if (!query) return null;

  const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
    query
  )}&resultType=core&format=json&pageSize=1`;

  try {
    const { body } = await fetchWithCacheAndRetry<{
      resultList?: { result?: Array<Record<string, unknown>> };
    }>('europepmc', url, 'json', {
      ...options,
      timeoutMs: Math.min(options.timeoutMs ?? 10_000, 10_000),
      maxRetries: Math.min(options.maxRetries ?? 1, 1),
    });
    const first = body.resultList?.result?.[0];
    return first ? stripInlineMarkup(asNonEmptyString(first.abstractText)) : null;
  } catch {
    return null;
  }
}

interface FullTextResolution {
  resolvedFullText: boolean;
  fullText: string | null;
  oaStatus: OaStatus;
  pdfExtractionStatus: PdfExtractionStatus;
  sha256?: string;
  fetchBlockedOrPaywalled: boolean;
  fetchesUsed: number;
}

async function tryResolveWorkFullText(
  item: RawCandidateWork,
  providers: Set<LiteratureProvider>,
  options: LiteratureFetchOptions
): Promise<FullTextResolution> {
  let fetchesUsed = 0;
  let oaStatus = item.oaStatus;
  let pdfExtractionStatus: PdfExtractionStatus = 'not_applicable';
  let sha256: string | undefined;
  let fetchBlockedOrPaywalled = false;

  if (item.pmcid && (item.oaStatus === 'open' || item.hasJatsFullTextHint || providers.has('europepmc'))) {
    fetchesUsed += 1;
    const jats = await fetchJatsXmlText(item.pmcid, options);
    if (jats && jats.contentLevel === 'full_text') {
      return {
        resolvedFullText: true,
        fullText: jats.text,
        oaStatus: 'open',
        pdfExtractionStatus: 'not_applicable',
        fetchBlockedOrPaywalled: false,
        fetchesUsed,
      };
    }
  }

  if (item.pdfUrl) {
    fetchesUsed += 1;
    try {
      const fetched = await fetchSafePrimarySource(item.pdfUrl, {
        fetchImpl: options.fetchImpl,
        lookupImpl: options.lookupImpl,
        timeoutMs: options.timeoutMs,
        maxBytes: options.maxPdfBytes,
        userAgent: options.userAgent,
      });
      sha256 = fetched.sha256;
      pdfExtractionStatus = fetched.pdfExtractionStatus;

      const usablePdfText =
        (fetched.pdfExtractionStatus === 'extracted_full_text' ||
          fetched.pdfExtractionStatus === 'partially_extracted') &&
        fetched.text.replace(/\s+/g, '').length >= 15;

      const usableHtmlFullText =
        !fetched.isPdf &&
        fetched.pdfExtractionStatus === 'not_applicable' &&
        fetched.retrievedContentLevel === 'full_text';

      if (usablePdfText || usableHtmlFullText) {
        return {
          resolvedFullText: true,
          fullText: fetched.text,
          oaStatus: oaStatus === 'unknown' ? 'open' : oaStatus,
          pdfExtractionStatus,
          sha256,
          fetchBlockedOrPaywalled: false,
          fetchesUsed,
        };
      }

      fetchBlockedOrPaywalled = fetched.pdfExtractionStatus === 'fetch_blocked_or_paywalled';
    } catch {
      pdfExtractionStatus = 'fetch_blocked_or_paywalled';
      fetchBlockedOrPaywalled = true;
    }
  }

  return {
    resolvedFullText: false,
    fullText: null,
    oaStatus,
    pdfExtractionStatus,
    sha256,
    fetchBlockedOrPaywalled,
    fetchesUsed,
  };
}

function clipExcerpt(text: string, maxChars: number): string {
  const clean = stripUnsafeText(text);
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 3).trimEnd()}...`;
}

export async function ingestLiterature(
  binomialName: string,
  options: LiteratureFetchOptions = {}
): Promise<LiteratureIngestResult> {
  const extraSecrets = [options.apiKey, process.env.OPENALEX_API_KEY];
  const diagnostics: ProviderDiagnostic[] = [];

  const runProvider = async (
    provider: LiteratureProvider,
    fn: () => Promise<RawCandidateWork[]>
  ): Promise<RawCandidateWork[]> => {
    try {
      const results = await fn();
      diagnostics.push({
        provider,
        status: results.length > 0 ? 'ok' : 'empty',
        resultCount: results.length,
      });
      return results;
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      const message = stripUnsafeText(redactSecrets(rawMessage, extraSecrets)) || `${provider} search failed`;
      diagnostics.push({
        provider,
        status: 'error',
        message,
      });
      return [];
    }
  };

  const [openAlexRaw, crossrefRaw, europePmcRaw] = await Promise.all([
    runProvider('openalex', () => searchOpenAlexWorks(binomialName, options)),
    runProvider('crossref', () => searchCrossrefWorks(binomialName, options)),
    runProvider('europepmc', () => searchEuropePmcWorks(binomialName, options)),
  ]);

  const allRaw = [...openAlexRaw, ...europePmcRaw, ...crossrefRaw];
  const rejected: LiteratureRejection[] = [];

  interface MergedBucket {
    primary: RawCandidateWork;
    providers: Set<LiteratureProvider>;
    domainScore: number;
  }

  interface ProvisionalCandidate {
    candidate: RawCandidateWork;
    paleoHits: number;
  }

  const byDoi = new Map<string, MergedBucket>();
  const byPmcid = new Map<string, MergedBucket>();
  const byTitleYear = new Map<string, MergedBucket>();
  const buckets: MergedBucket[] = [];
  const provisionalCandidates: ProvisionalCandidate[] = [];

  const mergeIntoBucket = (bucket: MergedBucket, candidate: RawCandidateWork, score: number): void => {
    bucket.providers.add(candidate.provider);
    bucket.domainScore = Math.max(bucket.domainScore, score);
    if (!bucket.primary.doi && candidate.doi) bucket.primary.doi = candidate.doi;
    if (!bucket.primary.pmcid && candidate.pmcid) bucket.primary.pmcid = candidate.pmcid;
    if (!bucket.primary.pdfUrl && candidate.pdfUrl) bucket.primary.pdfUrl = candidate.pdfUrl;
    if (!bucket.primary.publicationYear && candidate.publicationYear) {
      bucket.primary.publicationYear = candidate.publicationYear;
    }
    if (!bucket.primary.journal && candidate.journal) bucket.primary.journal = candidate.journal;
    // Structured Crossref family names preserve compound surnames and group authors.
    const sameDoi = candidate.doi && candidate.doi === bucket.primary.doi;
    if (sameDoi && candidate.authors?.length &&
        (!bucket.primary.authors?.length || candidate.provider === 'crossref')) {
      if (candidate.publicationYear) bucket.primary.publicationYear = candidate.publicationYear;
      bucket.primary.authors = candidate.authors;
    }
    if (!bucket.primary.rawSourceId && candidate.rawSourceId) {
      bucket.primary.rawSourceId = candidate.rawSourceId;
    }
    if (
      (!bucket.primary.abstractText ||
        (candidate.abstractText && candidate.abstractText.length > bucket.primary.abstractText.length)) &&
      candidate.abstractText
    ) {
      bucket.primary.abstractText = candidate.abstractText;
    }
    if (bucket.primary.oaStatus === 'unknown' && candidate.oaStatus !== 'unknown') {
      bucket.primary.oaStatus = candidate.oaStatus;
    } else if (candidate.oaStatus === 'open') {
      bucket.primary.oaStatus = 'open';
    }
    if (candidate.hasJatsFullTextHint) {
      bucket.primary.hasJatsFullTextHint = true;
    }
  };

  for (const candidate of allRaw) {
    const verdict = evaluatePaleontologyWork(
      binomialName,
      candidate.title,
      candidate.abstractText,
      candidate.journal
    );
    if (!verdict.accepted) {
      if (
        verdict.reason === 'taxon_mismatch' &&
        Boolean(candidate.pmcid || candidate.pdfUrl) &&
        verdict.paleoHits >= 1 &&
        verdict.negativeHits === 0
      ) {
        provisionalCandidates.push({ candidate, paleoHits: verdict.paleoHits });
        continue;
      }
      rejected.push({
        provider: candidate.provider,
        title: candidate.title,
        doi: candidate.doi,
        reason: verdict.reason,
      });
      continue;
    }

    const doiKey = candidate.doi ? candidate.doi.toLowerCase() : null;
    const pmcKey = candidate.pmcid ? candidate.pmcid.toUpperCase() : null;
    const titleKey = normalizeTitleKey(candidate.title, candidate.publicationYear);

    const existing =
      (doiKey ? byDoi.get(doiKey) : undefined) ??
      (pmcKey ? byPmcid.get(pmcKey) : undefined) ??
      byTitleYear.get(titleKey);

    if (existing) {
      mergeIntoBucket(existing, candidate, verdict.score);
      if (doiKey && !byDoi.has(doiKey)) byDoi.set(doiKey, existing);
      if (pmcKey && !byPmcid.has(pmcKey)) byPmcid.set(pmcKey, existing);
      continue;
    }

    const bucket: MergedBucket = {
      primary: { ...candidate },
      providers: new Set([candidate.provider]),
      domainScore: verdict.score,
    };
    buckets.push(bucket);
    if (doiKey) byDoi.set(doiKey, bucket);
    if (pmcKey) byPmcid.set(pmcKey, bucket);
    byTitleYear.set(titleKey, bucket);
  }

  buckets.sort((a, b) => b.domainScore - a.domainScore);

  const shouldFetchFullText = options.fetchFullText ?? true;
  const maxFullTextFetches = options.maxFullTextFetches ?? 10;
  const maxProvisionalFullTextChecks = 4;
  const fullTextMaxChars = options.maxFullTextExcerptChars ?? options.maxExcerptChars ?? 2800;
  const abstractMaxChars = Math.min(options.maxExcerptChars ?? 1600, 1600);
  let fullTextFetchesUsed = 0;
  let coreAbstractChecksUsed = 0;

  const works: LiteratureWork[] = [];

  for (const bucket of buckets) {
    const item = bucket.primary;
    let oaStatus: OaStatus = item.oaStatus;
    let retrievedContentLevel: RetrievedContentLevel = item.abstractText
      ? 'abstract'
      : 'metadata_only';
    let pdfExtractionStatus: PdfExtractionStatus = 'not_applicable';
    let accessStatus: AccessStatus = item.abstractText
      ? 'abstract_only'
      : oaStatus === 'closed'
        ? 'paywalled'
        : 'metadata_only';
    let excerpt =
      item.abstractText ??
      (item.journal
        ? `Bibliographic record (${item.journal}${item.publicationYear ? `, ${item.publicationYear}` : ''}): ${item.title}.`
        : `Bibliographic record: ${item.title}.`);
    let extractedCharCount = item.abstractText ? item.abstractText.length : 0;
    let sha256: string | undefined;

    if (shouldFetchFullText && fullTextFetchesUsed < maxFullTextFetches) {
      const resolved = await tryResolveWorkFullText(item, bucket.providers, options);
      fullTextFetchesUsed += resolved.fetchesUsed;
      sha256 = resolved.sha256;
      pdfExtractionStatus = resolved.pdfExtractionStatus;

      if (resolved.resolvedFullText && resolved.fullText) {
        oaStatus = resolved.oaStatus;
        retrievedContentLevel = 'full_text';
        accessStatus = 'open_access';
        extractedCharCount = resolved.fullText.length;
        excerpt = selectRelevantPassages(resolved.fullText, {
          binomialName,
          extraTerms:
            options.extraTerms && options.extraTerms.length > 0
              ? options.extraTerms
              : DEFAULT_PALEOBIOLOGY_PASSAGE_TERMS,
          maxChars: fullTextMaxChars,
        });
      } else if (resolved.fetchesUsed > 0) {
        if (item.abstractText) {
          retrievedContentLevel = 'abstract';
          accessStatus = 'abstract_only';
        } else if (resolved.fetchBlockedOrPaywalled || oaStatus === 'closed') {
          retrievedContentLevel = 'metadata_only';
          accessStatus = 'paywalled';
        } else {
          retrievedContentLevel = 'metadata_only';
          accessStatus = 'metadata_only';
        }
      }
    }

    // Fetch individual EuropePMC resultType=core abstract only when needed for top hits lacking abstract/XML.
    if (
      retrievedContentLevel !== 'full_text' &&
      !item.abstractText &&
      bucket.providers.has('europepmc') &&
      coreAbstractChecksUsed < 5
    ) {
      coreAbstractChecksUsed += 1;
      const coreAbstract = await fetchEuropePmcCoreAbstract(item.rawSourceId, item.pmcid, options);
      if (coreAbstract) {
        retrievedContentLevel = 'abstract';
        accessStatus = 'abstract_only';
        extractedCharCount = coreAbstract.length;
        excerpt = clipExcerpt(coreAbstract, abstractMaxChars);
      }
    }

    const finalLimit = retrievedContentLevel === 'full_text' ? fullTextMaxChars : abstractMaxChars;
    works.push({
      id: item.id,
      provider: item.provider,
      providers: Array.from(bucket.providers),
      title: item.title,
      doi: item.doi,
      pmcid: item.pmcid,
      url: item.url,
      pdfUrl: item.pdfUrl,
      publicationYear: item.publicationYear,
      journal: item.journal,
      ...(item.authors && item.authors.length > 0 ? { authors: item.authors } : {}),
      oaStatus,
      retrievedContentLevel,
      pdfExtractionStatus,
      accessStatus,
      domainScore: bucket.domainScore,
      extractedCharCount,
      excerpt: clipExcerpt(excerpt, finalLimit),
      ...(sha256 ? { sha256 } : {}),
    });
  }

  // Evaluate provisional OA candidates (up to maxProvisionalFullTextChecks = 4)
  provisionalCandidates.sort((a, b) => b.paleoHits - a.paleoHits);
  let provisionalChecksUsed = 0;

  for (const { candidate } of provisionalCandidates) {
    if (!shouldFetchFullText || provisionalChecksUsed >= maxProvisionalFullTextChecks) {
      rejected.push({
        provider: candidate.provider,
        title: candidate.title,
        doi: candidate.doi,
        reason: 'taxon_mismatch',
      });
      continue;
    }

    const doiKey = candidate.doi ? candidate.doi.toLowerCase() : null;
    const pmcKey = candidate.pmcid ? candidate.pmcid.toUpperCase() : null;
    const titleKey = normalizeTitleKey(candidate.title, candidate.publicationYear);
    if (
      (doiKey && byDoi.has(doiKey)) ||
      (pmcKey && byPmcid.has(pmcKey)) ||
      byTitleYear.has(titleKey)
    ) {
      continue;
    }

    provisionalChecksUsed += 1;
    const resolved = await tryResolveWorkFullText(
      candidate,
      new Set([candidate.provider]),
      options
    );
    if (!resolved.resolvedFullText || !resolved.fullText) {
      rejected.push({
        provider: candidate.provider,
        title: candidate.title,
        doi: candidate.doi,
        reason: 'taxon_mismatch',
      });
      continue;
    }

    const fullVerdict = evaluatePaleontologyWork(
      binomialName,
      candidate.title,
      resolved.fullText,
      candidate.journal
    );
    const admitted =
      (fullVerdict.hasFullBinomial ||
        fullVerdict.hasAbbrevBinomial ||
        (fullVerdict.hasGenus && fullVerdict.paleoHits >= 2)) &&
      (fullVerdict.negativeHits === 0 || fullVerdict.paleoHits > fullVerdict.negativeHits);

    if (!admitted) {
      rejected.push({
        provider: candidate.provider,
        title: candidate.title,
        doi: candidate.doi,
        reason: 'taxon_mismatch',
      });
      continue;
    }

    const excerpt = selectRelevantPassages(resolved.fullText, {
      binomialName,
      extraTerms:
        options.extraTerms && options.extraTerms.length > 0
          ? options.extraTerms
          : DEFAULT_PALEOBIOLOGY_PASSAGE_TERMS,
      maxChars: fullTextMaxChars,
    });
    const provisionalBucket: MergedBucket = {
      primary: { ...candidate },
      providers: new Set([candidate.provider]),
      domainScore: fullVerdict.score,
    };
    if (doiKey) byDoi.set(doiKey, provisionalBucket);
    if (pmcKey) byPmcid.set(pmcKey, provisionalBucket);
    byTitleYear.set(titleKey, provisionalBucket);

    works.push({
      id: candidate.id,
      provider: candidate.provider,
      providers: [candidate.provider],
      title: candidate.title,
      doi: candidate.doi,
      pmcid: candidate.pmcid,
      url: candidate.url,
      pdfUrl: candidate.pdfUrl,
      publicationYear: candidate.publicationYear,
      journal: candidate.journal,
      ...(candidate.authors && candidate.authors.length > 0 ? { authors: candidate.authors } : {}),
      oaStatus: resolved.oaStatus,
      retrievedContentLevel: 'full_text',
      pdfExtractionStatus: resolved.pdfExtractionStatus,
      accessStatus: 'open_access',
      domainScore: fullVerdict.score,
      extractedCharCount: resolved.fullText.length,
      excerpt: clipExcerpt(excerpt, fullTextMaxChars),
      ...(resolved.sha256 ? { sha256: resolved.sha256 } : {}),
    });
  }

  return { works, rejected, diagnostics };
}
