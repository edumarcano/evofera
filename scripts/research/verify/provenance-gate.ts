import type { MediaAssetRecord } from '../../../src/lib/schemas/science';
import {
  getRegionProfile,
  REGION_PROFILES,
} from '../config/region-profiles';
import { assessGeoCompatibility } from '../ingest/geo-compat';
import { hasReconstructionMetadata, isVerifiableOpenLicense } from '../ingest/media';
import type { ResearchDraft } from '../schemas/draft';
import type { ProvenanceSummary } from '../schemas/verification';
import { citationLookup, citationMatchesAuthoritative } from './citations';
import {
  extractStrictDoi,
  normalizeUrlForMatch,
  type VerificationEvidenceBundle,
} from './retrieve';

export interface ProvenanceGateOptions {
  mediaAssets?: readonly MediaAssetRecord[];
  mediaCandidates?: ReadonlyArray<{ id: string; taxonomicScope?: 'species' | 'genus' }>;
  mediaTaxonomicScopeById?:
    | ReadonlyMap<string, 'species' | 'genus'>
    | Readonly<Record<string, 'species' | 'genus'>>;
  evidence?: VerificationEvidenceBundle;
  dossierSources?: ReadonlyArray<{
    url: string;
    doi?: string | null;
    provider?: string;
    retrievedContentLevel?: string;
    extractedCharCount?: number;
  }>;
  groundedSourceUrls?: readonly string[];
  resolvedDois?: readonly string[] | ReadonlySet<string>;
  unresolvedDois?: readonly string[] | ReadonlySet<string>;
  snapshotCompatible?: boolean;
  geoCompatible?: boolean;
  validSnapshotIds?: readonly string[];
  validRegionSlugs?: readonly string[];
}

export interface ProvenanceGateResult extends ProvenanceSummary {
  licenseErrors: number;
  crossReferenceErrors: number;
  transientAccessErrors: number;
  transientAccessFailures: string[];
  expectedClaimPaths: string[];
  expectedClaimCount: number;
  blockingIssues: string[];
}

interface RawCitationRef {
  location: string;
  label?: string;
  url?: string;
  doi?: string;
  year?: number;
}

function isValidPersistentHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

function isDoiOrgUrl(rawUrl: string): boolean {
  return /^https?:\/\/(?:dx\.)?doi\.org\//i.test(rawUrl.trim());
}

function isAccessBlockedStatus(status: number | null | undefined): boolean {
  return status === 401 || status === 402 || status === 403 || status === 451;
}

const DISALLOWED_MIRROR_HOST_RE = /(?:^|\.)(?:researchgate\.net|academia\.edu)$/i;

function isDisallowedMirrorUrl(rawUrl: string): boolean {
  try {
    return DISALLOWED_MIRROR_HOST_RE.test(new URL(rawUrl.trim()).hostname.toLowerCase());
  } catch {
    return false;
  }
}

function schemeAgnosticUrlKey(rawUrl: string): string {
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
    return `${hostname}${port}${pathname}${parsed.search}`;
  } catch {
    return rawUrl.trim().replace(/^https?:\/\//i, '');
  }
}

const AUTHORITATIVE_DOSSIER_PROVIDERS = new Set(['openalex', 'crossref', 'europepmc']);

function isTransientAccessFailure(
  status: number | null | undefined,
  errorReason?: string
): boolean {
  if (status === 429 || (typeof status === 'number' && status >= 500 && status <= 599)) {
    return true;
  }
  if (!errorReason) return false;
  return /\b(?:429|5\d{2}|timeout|timed out|aborted|abort|econnreset|etimedout|eai_again|temporarily unavailable|rate limit)\b/i.test(
    errorReason
  );
}

function hasGenusScopeDisclosure(asset: MediaAssetRecord): boolean {
  const texts = [
    asset.scientificEvaluation.evidenceBasis.en,
    asset.scientificEvaluation.notes?.en,
    asset.caption?.en,
    asset.alt.en,
  ].filter((t): t is string => Boolean(t && t.trim().length > 0));
  return texts.some((t) =>
    /\b(?:genus|genus-level|congeneric|representative)\b/i.test(t)
  );
}

/**
 * Enumerates every inspectable claim/evidence path across `summary`, `story.chapters[].claims[]`,
 * specialized chapter data arrays, `specimens[]`, and `mediaAssets[]`.
 */
export function collectExpectedClaimPaths(
  draft: ResearchDraft,
  mediaAssets: readonly MediaAssetRecord[] = []
): string[] {
  const paths: string[] = ['summary.scientificEvaluation'];

  (draft.story.heroWidgets ?? []).forEach((_widget, wIdx) => {
    paths.push(`story.heroWidgets[${wIdx}]`);
  });

  draft.story.chapters.forEach((chapter, cIdx) => {
    chapter.claims.forEach((_claim, clIdx) => {
      paths.push(`story.chapters[${cIdx}].claims[${clIdx}]`);
    });

    (chapter.widgets ?? []).forEach((_widget, wIdx) => {
      paths.push(`story.chapters[${cIdx}].widgets[${wIdx}]`);
    });

    switch (chapter.kind) {
      case 'comparison':
        chapter.items.forEach((_item, iIdx) => {
          paths.push(`story.chapters[${cIdx}].items[${iIdx}]`);
        });
        break;
      case 'timeline_sequence':
        chapter.stages.forEach((_stage, sIdx) => {
          paths.push(`story.chapters[${cIdx}].stages[${sIdx}]`);
        });
        break;
      case 'ontogeny':
        chapter.stages.forEach((_stage, sIdx) => {
          paths.push(`story.chapters[${cIdx}].stages[${sIdx}]`);
        });
        break;
      case 'biomechanics':
        chapter.measurements.forEach((_measurement, mIdx) => {
          paths.push(`story.chapters[${cIdx}].measurements[${mIdx}]`);
        });
        break;
      default:
        break;
    }
  });

  draft.specimens.forEach((_spec, sIdx) => {
    paths.push(`specimens[${sIdx}]`);
  });

  mediaAssets.forEach((_asset, mIdx) => {
    paths.push(`mediaAssets[${mIdx}]`);
  });

  return paths;
}

function collectAllCitations(draft: ResearchDraft): RawCitationRef[] {
  const refs: RawCitationRef[] = [];

  draft.citations.forEach((cit, idx) => {
    refs.push({
      location: `citations[${idx}]`,
      label: cit.label,
      url: cit.url,
      doi: cit.doi,
      year: cit.year,
    });
  });

  draft.summary.scientificEvaluation.citations.forEach((cit, idx) => {
    refs.push({
      location: `summary.scientificEvaluation.citations[${idx}]`,
      label: cit.label,
      url: cit.url,
      year: cit.year,
    });
  });
  (draft.summary.nameDetails?.citations ?? []).forEach((cit, idx) => {
    refs.push({
      location: `summary.nameDetails.citations[${idx}]`,
      label: cit.label,
      url: cit.url,
      year: cit.year,
    });
  });

  const pushWidgetCitations = (
    widgets: typeof draft.story.heroWidgets,
    prefix: string
  ) => {
    (widgets ?? []).forEach((widget, wIdx) => {
      if (
        (widget.kind === 'scale_comparison' || widget.kind === 'reveal_card') &&
        widget.citations
      ) {
        widget.citations.forEach((cit, citIdx) => {
          refs.push({
            location: `${prefix}[${wIdx}].citations[${citIdx}]`,
            label: cit.label,
            url: cit.url,
            year: cit.year,
          });
        });
      }
    });
  };

  pushWidgetCitations(draft.story.heroWidgets, 'story.heroWidgets');

  draft.story.chapters.forEach((chapter, cIdx) => {
    chapter.claims.forEach((claim, clIdx) => {
      claim.citations.forEach((cit, citIdx) => {
        refs.push({
          location: `story.chapters[${cIdx}].claims[${clIdx}].citations[${citIdx}]`,
          label: cit.label,
          url: cit.url,
          year: cit.year,
        });
      });
    });
    pushWidgetCitations(chapter.widgets, `story.chapters[${cIdx}].widgets`);
  });

  draft.specimens.forEach((spec, sIdx) => {
    spec.scientificEvaluation.citations.forEach((cit, citIdx) => {
      refs.push({
        location: `specimens[${sIdx}].scientificEvaluation.citations[${citIdx}]`,
        label: cit.label,
        url: cit.url,
        year: cit.year,
      });
    });
  });

  return refs;
}

/**
 * Deterministic provenance gate enforcing:
 * - Valid DOIs / persistent `https://` URLs for all citations (rejecting malformed DOIs).
 * - Open-license compliance (`isVerifiableOpenLicense`) and no `placeholder` + `observed`.
 * - Bounded specimen coordinates AND grounded `coordinateProvenance.sourceUrl`.
 * - Internal cross-reference integrity (`heroMediaId`, `speciesSlug`, `snapshotId`/`regionSlugs`).
 */
export function runProvenanceGate(
  draft: ResearchDraft,
  options: ProvenanceGateOptions = {}
): ProvenanceGateResult {
  const blockingIssues: string[] = [];
  const notes: string[] = [];

  const resolvedDoiSet = new Set<string>(
    Array.from(options.resolvedDois ?? []).map((d) => d.toLowerCase())
  );
  const unresolvedDoiSet = new Set<string>(
    Array.from(options.unresolvedDois ?? []).map((d) => d.toLowerCase())
  );
  const primaryCheckByUrl = new Map<
    string,
    { resolved: boolean; status: number | null; errorReason?: string; finalUrl?: string | null }
  >();
  const backedDossierUrlKeys = new Set<string>();
  for (const src of options.dossierSources ?? []) {
    const provider = src.provider?.toLowerCase();
    const hasContent =
      src.retrievedContentLevel === 'abstract' ||
      src.retrievedContentLevel === 'full_text' ||
      (src.extractedCharCount ?? 0) > 0;
    if (provider && AUTHORITATIVE_DOSSIER_PROVIDERS.has(provider) && hasContent && src.url) {
      backedDossierUrlKeys.add(schemeAgnosticUrlKey(src.url));
    }
  }
  const lookupCitation = citationLookup(options.evidence);

  if (options.evidence) {
    for (const check of options.evidence.doiChecks) {
      if (check.accessStatus === 'unresolvable') {
        unresolvedDoiSet.add(check.doi.toLowerCase());
      } else {
        resolvedDoiSet.add(check.doi.toLowerCase());
      }
    }
    for (const check of options.evidence.primaryUrlChecks) {
      primaryCheckByUrl.set(normalizeUrlForMatch(check.url), {
        resolved: check.resolved,
        status: check.status,
        errorReason: check.errorReason,
        finalUrl: check.finalUrl,
      });
      if (check.finalUrl) {
        primaryCheckByUrl.set(normalizeUrlForMatch(check.finalUrl), {
          resolved: check.resolved,
          status: check.status,
          errorReason: check.errorReason,
          finalUrl: check.finalUrl,
        });
      }
    }
  }

  // 1. Citation grounding & malformed DOI checks
  const rawCitations = collectAllCitations(draft);
  const seenCitationKeys = new Set<string>();
  let totalCitations = 0;
  let groundedCitations = 0;
  let ungroundedCitations = 0;
  let transientAccessErrors = 0;
  const transientAccessFailures: string[] = [];

  for (const cit of rawCitations) {
    const rawDoi = cit.doi?.trim();
    const rawUrl = cit.url?.trim();
    const key = `${rawDoi ?? ''}|${rawUrl ?? ''}|${cit.label ?? ''}|${cit.year ?? ''}`;
    if (seenCitationKeys.has(key)) {
      continue;
    }
    seenCitationKeys.add(key);
    totalCitations += 1;

    let citationOk = true;
    let isTransientFailure = false;
    let failureReason = '';

    if (!rawDoi && !rawUrl) {
      citationOk = false;
      failureReason = `Citation at ${cit.location} ("${cit.label ?? 'unlabeled'}") has neither a DOI nor an https:// URL.`;
    }

    let extractedDoi: string | null = null;
    if (citationOk && rawDoi) {
      extractedDoi = extractStrictDoi(rawDoi);
      if (!extractedDoi) {
        citationOk = false;
        failureReason = `Malformed DOI "${rawDoi}" at ${cit.location}.`;
      } else if (unresolvedDoiSet.has(extractedDoi.toLowerCase())) {
        citationOk = false;
        failureReason = `DOI "${extractedDoi}" at ${cit.location} failed independent resolution (404/unresolvable).`;
      }
    }

    if (citationOk && rawUrl) {
      if (isDoiOrgUrl(rawUrl)) {
        const urlDoi = extractStrictDoi(rawUrl);
        if (!urlDoi) {
          citationOk = false;
          failureReason = `Malformed DOI URL "${rawUrl}" at ${cit.location}.`;
        } else if (unresolvedDoiSet.has(urlDoi.toLowerCase())) {
          citationOk = false;
          failureReason = `DOI URL "${rawUrl}" at ${cit.location} is unresolvable.`;
        } else if (rawDoi && extractedDoi && urlDoi.toLowerCase() !== extractedDoi.toLowerCase()) {
          citationOk = false;
          failureReason = `Mismatched DOI "${rawDoi}" vs URL "${rawUrl}" at ${cit.location}.`;
        }
      } else {
        if (!isValidPersistentHttpsUrl(rawUrl)) {
          citationOk = false;
          failureReason = `Citation URL "${rawUrl}" at ${cit.location} must be a persistent https:// URL.`;
        } else if (isDisallowedMirrorUrl(rawUrl) && !(extractedDoi && resolvedDoiSet.has(extractedDoi.toLowerCase()))) {
          citationOk = false;
          failureReason = `Citation URL "${rawUrl}" at ${cit.location} uses a bot-gated mirror host (researchgate.net / academia.edu). Replace it with a persistent https://doi.org/<doi>, Europe PMC, PMC, repository, publisher, or PBDB URL.`;
        } else {
          const primaryCheck = primaryCheckByUrl.get(normalizeUrlForMatch(rawUrl));
          if (primaryCheck && !primaryCheck.resolved) {
            if (isAccessBlockedStatus(primaryCheck.status)) {
              const doiVerified = Boolean(
                extractedDoi && resolvedDoiSet.has(extractedDoi.toLowerCase())
              );
              const dossierBacked =
                !extractedDoi &&
                (backedDossierUrlKeys.has(schemeAgnosticUrlKey(rawUrl)) ||
                  (primaryCheck.finalUrl
                    ? backedDossierUrlKeys.has(schemeAgnosticUrlKey(primaryCheck.finalUrl))
                    : false));
              if (doiVerified) {
                notes.push(
                  `[access_blocked_doi_resolved] Landing URL "${rawUrl}" at ${cit.location} returned HTTP ${primaryCheck.status}; citation kept because DOI "${extractedDoi}" resolved independently.`
                );
              } else if (dossierBacked) {
                notes.push(
                  `[access_blocked_dossier_backed] Citation URL "${rawUrl}" at ${cit.location} returned HTTP ${primaryCheck.status}; citation kept because it matches an ingested authoritative dossier source with excerpt content.`
                );
              } else {
                citationOk = false;
                failureReason = `Citation URL "${rawUrl}" at ${cit.location} failed primary fetch verification (${primaryCheck.errorReason ?? 'unreachable'}).`;
              }
            } else {
              citationOk = false;
              if (isTransientAccessFailure(primaryCheck.status, primaryCheck.errorReason)) {
                isTransientFailure = true;
                failureReason = `[transient_access_failure] Temporary source-access failure (not fabricated provenance) for citation URL "${rawUrl}" at ${cit.location} (${primaryCheck.errorReason ?? `HTTP ${primaryCheck.status ?? 'unknown'}`}).`;
              } else {
                failureReason = `Citation URL "${rawUrl}" at ${cit.location} failed primary fetch verification (${primaryCheck.errorReason ?? 'unreachable'}).`;
              }
            }
          }
        }
      }
    }

    const attribution = lookupCitation(cit);
    if (citationOk && attribution &&
        (!citationMatchesAuthoritative(cit.label ?? '', attribution.label, attribution.year) ||
          (cit.year !== undefined && cit.year !== attribution.year))) {
      citationOk = false;
      failureReason = `Citation attribution mismatch at ${cit.location}: "${cit.label ?? 'unlabeled'}" conflicts with authoritative source "${attribution.label}".`;
    }

    if (citationOk) {
      groundedCitations += 1;
    } else if (isTransientFailure) {
      transientAccessErrors += 1;
      transientAccessFailures.push(failureReason);
      blockingIssues.push(failureReason);
      notes.push(failureReason);
    } else {
      ungroundedCitations += 1;
      blockingIssues.push(failureReason);
    }
  }

  // 2. Media license, taxonomicScope & placeholder+observed policy checks
  let licenseErrors = 0;
  const mediaAssets = options.mediaAssets ?? [];
  const scopeByMediaId = new Map<string, 'species' | 'genus'>();
  for (const cand of options.mediaCandidates ?? []) {
    if (cand.taxonomicScope) {
      scopeByMediaId.set(cand.id, cand.taxonomicScope);
    }
  }
  if (options.mediaTaxonomicScopeById) {
    if (options.mediaTaxonomicScopeById instanceof Map) {
      for (const [id, scope] of options.mediaTaxonomicScopeById.entries()) {
        scopeByMediaId.set(id, scope);
      }
    } else {
      for (const [id, scope] of Object.entries(options.mediaTaxonomicScopeById)) {
        scopeByMediaId.set(id, scope);
      }
    }
  }

  for (const asset of mediaAssets) {
    const openOk = isVerifiableOpenLicense(
      asset.legalRights.license,
      asset.legalRights.licenseUrl
    );
    if (!openOk) {
      licenseErrors += 1;
      blockingIssues.push(
        `Media asset "${asset.id}" has disallowed or non-open license "${asset.legalRights.license}" (${asset.legalRights.licenseUrl}).`
      );
    }

    if (
      asset.scientificEvaluation.verificationState === 'placeholder' &&
      asset.scientificEvaluation.status === 'observed'
    ) {
      blockingIssues.push(
        `Media asset "${asset.id}" illegally combines verificationState="placeholder" with status="observed".`
      );
    }

    // Older dossiers assigned fossil_photo to every Wikimedia file.
    if (asset.kind === 'fossil_photo' && asset.scientificEvaluation.status === 'observed' &&
        hasReconstructionMetadata(asset.alt.en)) {
      blockingIssues.push(
        `Media asset "${asset.id}" has reconstruction metadata inconsistent with an observed fossil photo. Refresh the dossier.`
      );
    }

    if (
      asset.isConceptIllustration &&
      (asset.scientificEvaluation.verificationState === 'verified' ||
        asset.scientificEvaluation.status === 'observed')
    ) {
      blockingIssues.push(
        `Concept illustration "${asset.id}" cannot claim verified/observed status.`
      );
    }

    if (
      (asset.kind === 'paleoart' ||
        asset.kind === 'silhouette' ||
        asset.kind === 'skeletal_diagram' ||
        asset.kind === 'map_layer') &&
      asset.scientificEvaluation.status === 'observed'
    ) {
      blockingIssues.push(
        `Media asset "${asset.id}" (kind="${asset.kind}") cannot claim scientificEvaluation.status="observed".`
      );
    }

    if (
      scopeByMediaId.get(asset.id) === 'genus' &&
      asset.scientificEvaluation.status === 'observed'
    ) {
      blockingIssues.push(
        `Genus-level media asset "${asset.id}" (taxonomicScope="genus") cannot claim scientificEvaluation.status="observed".`
      );
    }
  }

  // Also reject placeholder + observed in summary, claims, and specimens
  if (
    draft.summary.scientificEvaluation.verificationState === 'placeholder' &&
    draft.summary.scientificEvaluation.status === 'observed'
  ) {
    blockingIssues.push(
      'summary.scientificEvaluation illegally combines verificationState="placeholder" with status="observed".'
    );
  }
  draft.story.chapters.forEach((chapter, cIdx) => {
    chapter.claims.forEach((claim, clIdx) => {
      if (
        claim.verificationState === 'placeholder' &&
        claim.evidenceLevel === 'observed'
      ) {
        blockingIssues.push(
          `story.chapters[${cIdx}].claims[${clIdx}] illegally combines verificationState="placeholder" with evidenceLevel="observed".`
        );
      }
    });
  });
  draft.specimens.forEach((spec, sIdx) => {
    if (
      spec.scientificEvaluation.verificationState === 'placeholder' &&
      spec.scientificEvaluation.status === 'observed'
    ) {
      blockingIssues.push(
        `specimens[${sIdx}] ("${spec.id}") illegally combines verificationState="placeholder" with status="observed".`
      );
    }
  });

  // 3. Specimen coordinates & grounded coordinateProvenance.sourceUrl checks
  let coordinateErrors = 0;
  const groundedUrlSet = new Set<string>([
    ...(options.groundedSourceUrls ?? []).map(normalizeUrlForMatch),
    ...(options.evidence?.groundedSourceUrls ?? []).map(normalizeUrlForMatch),
  ]);

  const provenanceById = new Map(
    (draft.specimenCoordinateProvenance ?? []).map((entry) => [
      entry.specimenId,
      entry.coordinateProvenance,
    ])
  );

  for (const spec of draft.specimens) {
    if (spec.localityPrecision === 'unmapped') {
      if (spec.coordinatesLonLat !== undefined) {
        coordinateErrors += 1;
        blockingIssues.push(
          `Unmapped specimen "${spec.id}" must not specify coordinatesLonLat.`
        );
      }
      continue;
    }

    if (
      !spec.coordinatesLonLat ||
      spec.coordinatesLonLat.length !== 2 ||
      !Number.isFinite(spec.coordinatesLonLat[0]) ||
      !Number.isFinite(spec.coordinatesLonLat[1]) ||
      spec.coordinatesLonLat[0] < -180 ||
      spec.coordinatesLonLat[0] > 180 ||
      spec.coordinatesLonLat[1] < -90 ||
      spec.coordinatesLonLat[1] > 90
    ) {
      coordinateErrors += 1;
      blockingIssues.push(
        `Mapped specimen "${spec.id}" has missing or out-of-bounds coordinatesLonLat.`
      );
      continue;
    }

    const prov = provenanceById.get(spec.id);
    if (!prov || prov.basis === 'unavailable' || !prov.sourceUrl) {
      coordinateErrors += 1;
      blockingIssues.push(
        `Mapped specimen "${spec.id}" is missing grounded coordinateProvenance.sourceUrl.`
      );
      continue;
    }

    const normalizedProvUrl = normalizeUrlForMatch(prov.sourceUrl);
    if (!groundedUrlSet.has(normalizedProvUrl)) {
      coordinateErrors += 1;
      blockingIssues.push(
        `Mapped specimen "${spec.id}" coordinateProvenance.sourceUrl "${prov.sourceUrl}" does not match any inspected/grounded source URL.`
      );
    }
  }

  // 4. Internal cross-reference & snapshot/region compatibility checks
  let crossReferenceErrors = 0;
  if (draft.summary.slug !== draft.speciesSlug) {
    crossReferenceErrors += 1;
    blockingIssues.push(
      `summary.slug "${draft.summary.slug}" does not match draft.speciesSlug "${draft.speciesSlug}".`
    );
  }
  if (draft.story.speciesSlug !== draft.speciesSlug) {
    crossReferenceErrors += 1;
    blockingIssues.push(
      `story.speciesSlug "${draft.story.speciesSlug}" does not match draft.speciesSlug "${draft.speciesSlug}".`
    );
  }
  for (const spec of draft.specimens) {
    if (spec.speciesSlug !== draft.summary.slug) {
      crossReferenceErrors += 1;
      blockingIssues.push(
        `Specimen "${spec.id}" speciesSlug "${spec.speciesSlug}" does not match summary.slug "${draft.summary.slug}".`
      );
    }
  }

  const validSnapshots = new Set(
    options.validSnapshotIds ?? REGION_PROFILES.map((p) => p.snapshotId)
  );
  const validRegions = new Set(
    options.validRegionSlugs ?? REGION_PROFILES.map((p) => p.regionSlug)
  );

  let snapshotCompatible = options.snapshotCompatible ?? true;
  let geoCompatible = options.geoCompatible ?? true;

  if (!validSnapshots.has(draft.targetSnapshotId)) {
    crossReferenceErrors += 1;
    snapshotCompatible = false;
    blockingIssues.push(
      `Unknown targetSnapshotId "${draft.targetSnapshotId}".`
    );
  }

  if (draft.summary.regionSlugs.length === 0) {
    crossReferenceErrors += 1;
    geoCompatible = false;
    blockingIssues.push('summary.regionSlugs must contain at least one region slug.');
  } else {
    for (const regionSlug of draft.summary.regionSlugs) {
      if (!validRegions.has(regionSlug)) {
        crossReferenceErrors += 1;
        geoCompatible = false;
        blockingIssues.push(`Unknown regionSlug "${regionSlug}" in summary.regionSlugs.`);
      }
    }

    const usingDefaultProfiles =
      !options.validSnapshotIds && !options.validRegionSlugs;
    if (usingDefaultProfiles && validSnapshots.has(draft.targetSnapshotId)) {
      const hasMatchingProfile = draft.summary.regionSlugs.some((slug) =>
        Boolean(getRegionProfile(draft.targetSnapshotId, slug))
      );
      if (!hasMatchingProfile) {
        crossReferenceErrors += 1;
        geoCompatible = false;
        blockingIssues.push(
          `No regionSlug in [${draft.summary.regionSlugs.join(', ')}] belongs to snapshot "${draft.targetSnapshotId}".`
        );
      } else if (options.evidence?.pbdb) {
        const primaryRegion = draft.summary.regionSlugs.find((slug) =>
          Boolean(getRegionProfile(draft.targetSnapshotId, slug))
        );
        if (primaryRegion) {
          const geo = assessGeoCompatibility(
            options.evidence.pbdb,
            draft.targetSnapshotId,
            primaryRegion
          );
          if (geo.status === 'incompatible') {
            geoCompatible = false;
            if (geo.stratigraphicOverlap === false) {
              snapshotCompatible = false;
            }
            blockingIssues.push(
              `Independent PBDB geo-compatibility failed for ${draft.targetSnapshotId}/${primaryRegion}: ${geo.reasons.join(' ')}`
            );
          } else {
            notes.push(...geo.reasons);
          }
        }
      }
    }
  }

  const assetById = new Map(mediaAssets.map((a) => [a.id, a]));
  if (options.mediaAssets !== undefined) {
    if (draft.summary.heroMediaId && !assetById.has(draft.summary.heroMediaId)) {
      crossReferenceErrors += 1;
      blockingIssues.push(
        `summary.heroMediaId "${draft.summary.heroMediaId}" was not found in mediaAssets.`
      );
    }
    if (
      draft.summary.silhouetteMediaId &&
      !assetById.has(draft.summary.silhouetteMediaId)
    ) {
      crossReferenceErrors += 1;
      blockingIssues.push(
        `summary.silhouetteMediaId "${draft.summary.silhouetteMediaId}" was not found in mediaAssets.`
      );
    }
    const profile = assetById.get(draft.summary.silhouetteMediaId ?? '');
    if (profile && profile.kind !== 'silhouette') {
      crossReferenceErrors += 1;
      blockingIssues.push(`summary.silhouetteMediaId "${profile.id}" must reference a silhouette.`);
    }
    draft.story.chapters.forEach((chapter, cIdx) => {
      if (chapter.mediaId && !assetById.has(chapter.mediaId)) {
        crossReferenceErrors += 1;
        blockingIssues.push(
          `story.chapters[${cIdx}].mediaId "${chapter.mediaId}" was not found in mediaAssets.`
        );
      }
    });
    draft.specimens.forEach((spec, sIdx) => {
      if (spec.mediaId && !assetById.has(spec.mediaId)) {
        crossReferenceErrors += 1;
        blockingIssues.push(
          `specimens[${sIdx}].mediaId "${spec.mediaId}" was not found in mediaAssets.`
        );
      }
    });
  }

  // Enforce taxonomicScope restrictions for heroMediaId, specimens[].mediaId, and silhouetteMediaId
  if (
    draft.summary.heroMediaId &&
    scopeByMediaId.get(draft.summary.heroMediaId) === 'genus'
  ) {
    crossReferenceErrors += 1;
    blockingIssues.push(
      `summary.heroMediaId "${draft.summary.heroMediaId}" references a genus-level candidate (taxonomicScope="genus"), which is not permitted as species hero media.`
    );
  }
  draft.specimens.forEach((spec, sIdx) => {
    if (spec.mediaId && scopeByMediaId.get(spec.mediaId) === 'genus') {
      crossReferenceErrors += 1;
      blockingIssues.push(
        `specimens[${sIdx}].mediaId "${spec.mediaId}" references a genus-level candidate (taxonomicScope="genus"), which is not permitted for specimen media.`
      );
    }
  });
  if (
    draft.summary.silhouetteMediaId &&
    scopeByMediaId.get(draft.summary.silhouetteMediaId) === 'genus'
  ) {
    const silAsset = assetById.get(draft.summary.silhouetteMediaId);
    if (!silAsset) {
      crossReferenceErrors += 1;
      blockingIssues.push(
        `summary.silhouetteMediaId "${draft.summary.silhouetteMediaId}" references a genus-level candidate (taxonomicScope="genus") without a corresponding mediaAsset record disclosing genus-level scope.`
      );
    } else if (
      silAsset.scientificEvaluation.status === 'observed' ||
      !hasGenusScopeDisclosure(silAsset)
    ) {
      crossReferenceErrors += 1;
      blockingIssues.push(
        `Genus-level silhouette "${draft.summary.silhouetteMediaId}" is only allowed when scientificEvaluation.status !== "observed" and provenance/caption discloses genus-level scope.`
      );
    }
  }

  const specimenIdSet = new Set(draft.specimens.map((s) => s.id));
  draft.story.chapters.forEach((chapter, cIdx) => {
    if (chapter.kind === 'fossil_evidence') {
      for (const specId of chapter.specimenIds) {
        if (!specimenIdSet.has(specId)) {
          crossReferenceErrors += 1;
          blockingIssues.push(
            `story.chapters[${cIdx}] references missing specimenId "${specId}".`
          );
        }
      }
    }
  });

  // Reject uninformative all-unknown completeness_matrix widgets
  const checkMatrixWidgets = (
    widgets: typeof draft.story.heroWidgets,
    prefix: string
  ) => {
    (widgets ?? []).forEach((widget, wIdx) => {
      if (
        widget.kind === 'completeness_matrix' &&
        widget.zones.every((z) => z.status === 'unknown')
      ) {
        blockingIssues.push(
          `${prefix}[${wIdx}] completeness_matrix "${widget.id}" has all zones marked "unknown"; omit the widget or populate verified recovered/partial/missing zones.`
        );
      }
    });
  };
  checkMatrixWidgets(draft.story.heroWidgets, 'story.heroWidgets');
  draft.story.chapters.forEach((chapter, cIdx) => {
    checkMatrixWidgets(chapter.widgets, `story.chapters[${cIdx}].widgets`);
  });

  const expectedClaimPaths = collectExpectedClaimPaths(draft, mediaAssets);
  const expectedClaimCount = expectedClaimPaths.length;

  const passed =
    blockingIssues.length === 0 &&
    ungroundedCitations === 0 &&
    transientAccessErrors === 0 &&
    coordinateErrors === 0 &&
    licenseErrors === 0 &&
    crossReferenceErrors === 0 &&
    snapshotCompatible &&
    geoCompatible &&
    totalCitations > 0;

  return {
    passed,
    totalCitations,
    groundedCitations,
    ungroundedCitations,
    coordinateErrors,
    licenseErrors,
    crossReferenceErrors,
    transientAccessErrors,
    transientAccessFailures,
    expectedClaimCount,
    expectedClaimPaths,
    snapshotCompatible,
    geoCompatible,
    blockingIssues,
    ...(notes.length > 0 ? { notes } : {}),
  };
}
