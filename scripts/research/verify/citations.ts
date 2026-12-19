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

// Punctuation, conjunction and casing differences do not change attribution.
export function attributionKey(label: string): string {
  return label.toLowerCase().replace(/&/g, ' and ').replace(/[.,()]/g, ' ').replace(/\s+/g, ' ').trim();
}
