import { formatAuthorCitationLabel } from '../ingest/literature';
import { extractStrictDoi, normalizeUrlForMatch, type VerificationEvidenceBundle } from './retrieve';

interface CitationSource {
  doi?: string | null;
  url?: string;
  resolvedUrl?: string | null;
  authors?: readonly string[];
  year?: number | null;
}

// An independently resolved DOI outranks discovery metadata from the seed dossier.
export function citationLookup(evidence?: VerificationEvidenceBundle, seed: CitationSource[] = []) {
  const index = new Map<string, { label: string; year: number }>();
  const ambiguous = new Set<string>();
  const urlOwners = new Map<string, string>();
  const sources: CitationSource[] = [
    ...(evidence?.doiChecks ?? []),
    ...(evidence?.sourcesManifest.sources ?? []),
    ...(evidence?.counterEvidence ?? []),
    ...seed,
  ];
  for (const { doi, url, resolvedUrl, authors, year } of sources) {
    const owner = extractStrictDoi(doi)?.toLowerCase();
    const label = formatAuthorCitationLabel(authors, year);
    for (const identifier of [doi, url, resolvedUrl]) {
      if (!identifier) continue;
      const doiKey = extractStrictDoi(identifier)?.toLowerCase();
      const key = doiKey ?? normalizeUrlForMatch(identifier);
      if (!doiKey) {
        if (/^https?:\/\/[^/]+\/(?:search(?:[/?]|$)|$)/i.test(key)) continue;
        // Even a work with incomplete attribution can disqualify a shared URL.
        if (owner) {
          const previous = urlOwners.get(key);
          if (previous && previous !== owner) ambiguous.add(key);
          urlOwners.set(key, owner);
        }
        const prior = index.get(key);
        if (prior && label && year && prior.label !== label) ambiguous.add(key);
      }
      if (!label || !year || !Number.isInteger(year) || year < 1800 || year > 2100) continue;
      if (!index.has(key)) index.set(key, { label, year });
    }
  }

  return (citation: { doi?: string | null; url?: string | null }) => {
    const doi = extractStrictDoi(citation.doi) ?? extractStrictDoi(citation.url);
    if (doi) return index.get(doi.toLowerCase());
    if (!citation.url) return;
    const key = normalizeUrlForMatch(citation.url);
    if (!ambiguous.has(key)) return index.get(key);
  };
}

// Punctuation, apostrophe variants, conjunction, diacritics and casing do not change attribution.
export function attributionKey(label: string): string {
  return label
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[.,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSurnameTokens(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBibliographicAuthors(prefix: string): {
  surnames: string[];
  hasEtAl: boolean;
} | null {
  const hasEtAl = /\bet\s+al\.?\s*$/i.test(prefix.trim());
  const cleaned = prefix.replace(/,?\s*\bet\s+al\.?\s*$/i, '').trim();
  if (!cleaned) return null;

  // Split APA-style entries on ", &" / " and " / " & " / ", " before surname segments
  const normalized = cleaned.replace(/,?\s*&\s*/g, ', & ').replace(/,?\s+\band\b\s+/gi, ', & ');
  const parts = normalized
    .split(',')
    .map((p) => p.replace(/^&\s*/, '').trim())
    .filter((p) => p.length > 0);

  const surnames: string[] = [];
  for (const part of parts) {
    // Skip bare initial groups like "T. D." or "K. T." or "G. M."
    if (/^(?:[A-Z]\.?\s*)+$/.test(part) || /^(?:[A-Za-z]\.\s*)+$/.test(part)) {
      continue;
    }
    const candidate = normalizeSurnameTokens(part);
    if (candidate) surnames.push(candidate);
  }
  if (surnames.length === 0) return null;
  return { surnames, hasEtAl };
}

/**
 * Matches either normalized short labels (`"Carr, 2020"`, `"Bates and Falkingham, 2012"`,
 * `"Erickson et al., 1996"`) or full APA bibliographic citations whose author prefix and
 * parenthesized `(year)` match the authoritative source label and year.
 */
export function citationMatchesAuthoritative(
  label: string,
  authoritativeLabel: string,
  authoritativeYear: number
): boolean {
  const trimmed = label.trim();
  if (!trimmed) return false;
  if (attributionKey(trimmed) === attributionKey(authoritativeLabel)) {
    return true;
  }

  const apaMatch =
    trimmed.match(/^(.+?)\s*\((\d{4})[a-z]?\)(?:\.|\s|$)/) ??
    trimmed.match(/^(.+?),\s*(\d{4})[a-z]?(?:\.\s+|$)/);
  if (!apaMatch) return false;

  const citedYear = Number(apaMatch[2]);
  if (!Number.isInteger(citedYear) || citedYear !== authoritativeYear) {
    return false;
  }

  const authMatch = authoritativeLabel
    .trim()
    .match(/^(.+?),\s*(\d{4})$/);
  if (!authMatch) return false;

  const authAuthorsRaw = authMatch[1]!.trim();
  const parsedCited = parseBibliographicAuthors(apaMatch[1]!);
  if (!parsedCited) return false;

  if (/\bet\s+al\.?$/i.test(authAuthorsRaw)) {
    const authFirst = normalizeSurnameTokens(
      authAuthorsRaw.replace(/\s+et\s+al\.?$/i, '')
    );
    return (
      parsedCited.surnames[0] === authFirst &&
      (parsedCited.hasEtAl || parsedCited.surnames.length >= 3)
    );
  }

  const twoAuthorMatch = authAuthorsRaw.match(/^(.+?)\s+and\s+(.+?)$/i);
  if (twoAuthorMatch) {
    const authFirst = normalizeSurnameTokens(twoAuthorMatch[1]!);
    const authSecond = normalizeSurnameTokens(twoAuthorMatch[2]!);
    return (
      !parsedCited.hasEtAl &&
      parsedCited.surnames.length === 2 &&
      parsedCited.surnames[0] === authFirst &&
      parsedCited.surnames[1] === authSecond
    );
  }

  const authSingle = normalizeSurnameTokens(authAuthorsRaw);
  return (
    !parsedCited.hasEtAl &&
    parsedCited.surnames.length === 1 &&
    parsedCited.surnames[0] === authSingle
  );
}
