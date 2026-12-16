import { createRequire } from 'node:module';
import type * as ScienceSchemas from '../../../src/lib/schemas/science';
import type { LocalizedText, MediaAssetRecord } from '../../../src/lib/schemas/science';
import type * as Phase5aSchemas from '../schemas';
import type {
  CandidateSpeciesBundle,
  ResearchDraft,
  VerificationReport,
} from '../schemas';

const require = createRequire(import.meta.url);
const { CandidateSpeciesBundleSchema } = require('../schemas.ts') as typeof Phase5aSchemas;
const _science = require('../../../src/lib/schemas/science.ts') as typeof ScienceSchemas;
void _science;

export interface BuildCandidateBundleOptions {
  candidateSlug?: string;
  withCandidateIds?: boolean;
  idSuffix?: string;
  verificationVerdict?: 'pass' | 'pass_with_caveats';
  verificationReport?: VerificationReport;
  locale?: 'en' | 'es' | 'en+es';
}

function deriveIdSuffix(
  draftSlug: string,
  candidateSlug: string | undefined,
  explicitSuffix: string | undefined
): string {
  if (explicitSuffix) {
    return explicitSuffix.replace(/^-+/, '');
  }
  if (candidateSlug && candidateSlug.startsWith(`${draftSlug}-`)) {
    const tail = candidateSlug.slice(draftSlug.length + 1);
    if (/^[a-z0-9-]+$/.test(tail)) {
      return tail;
    }
  }
  return '5a';
}

function hasEs(text: LocalizedText | undefined): boolean {
  if (!text) return true;
  return typeof text.es === 'string' && text.es.trim().length > 0;
}

function isBundleEsComplete(bundle: {
  summary: ResearchDraft['summary'];
  story: ResearchDraft['story'];
  specimens: ResearchDraft['specimens'];
  mediaAssets: MediaAssetRecord[];
}): boolean {
  const { summary, story, specimens, mediaAssets } = bundle;
  if (
    !hasEs(summary.commonLabel) ||
    !hasEs(summary.cladeLabel) ||
    !hasEs(summary.hook) ||
    !hasEs(summary.distinguishingFeature) ||
    !hasEs(summary.ecologicalSummary) ||
    !hasEs(summary.scientificEvaluation.notes)
  ) {
    return false;
  }

  if (!hasEs(story.subtitle) || !hasEs(story.overview)) {
    return false;
  }

  for (const chapter of story.chapters) {
    if (!hasEs(chapter.title) || !hasEs(chapter.summary)) return false;
    if (chapter.claims.some((c) => !hasEs(c.text))) return false;
    switch (chapter.kind) {
      case 'narrative':
        if (!hasEs(chapter.body)) return false;
        break;
      case 'comparison':
        if (
          chapter.items.some(
            (item) => !hasEs(item.label) || !hasEs(item.metric) || !hasEs(item.detail)
          )
        ) {
          return false;
        }
        break;
      case 'evidence_breakdown':
        if (
          !hasEs(chapter.preservedElements) ||
          !hasEs(chapter.inferredElements) ||
          !hasEs(chapter.uncertainQuestions)
        ) {
          return false;
        }
        break;
      case 'timeline_sequence':
        if (chapter.stages.some((s) => !hasEs(s.label) || !hasEs(s.detail))) return false;
        break;
      case 'ontogeny':
        if (
          chapter.stages.some(
            (s) => !hasEs(s.stageName) || !hasEs(s.estimatedSize) || !hasEs(s.notes)
          )
        ) {
          return false;
        }
        break;
      case 'biomechanics':
        if (
          chapter.measurements.some(
            (m) => !hasEs(m.label) || !hasEs(m.value) || !hasEs(m.method)
          )
        ) {
          return false;
        }
        break;
      case 'ecology':
        if (!hasEs(chapter.coexistingTaxaNote)) return false;
        break;
      case 'fossil_evidence':
        if (!hasEs(chapter.recoveredSummary) || !hasEs(chapter.reconstructedSummary)) {
          return false;
        }
        break;
      case 'adaptive_trait':
        if (!hasEs(chapter.traitName) || !hasEs(chapter.evolutionaryContext)) return false;
        break;
    }
  }

  for (const specimen of specimens) {
    if (
      !hasEs(specimen.localityLabel) ||
      !hasEs(specimen.preservedMaterial) ||
      !hasEs(specimen.reconstructedNote) ||
      !hasEs(specimen.revealsNote) ||
      !hasEs(specimen.scientificEvaluation.notes)
    ) {
      return false;
    }
  }

  for (const asset of mediaAssets) {
    if (
      !hasEs(asset.alt) ||
      !hasEs(asset.caption) ||
      !hasEs(asset.scientificEvaluation.notes)
    ) {
      return false;
    }
  }

  return true;
}

export function buildCandidateSpeciesBundle(
  draft: ResearchDraft,
  mediaAssets: MediaAssetRecord[] = [],
  options: BuildCandidateBundleOptions = {}
): CandidateSpeciesBundle {
  let verdict = options.verificationVerdict ?? 'pass';
  if (options.verificationReport) {
    if (
      options.verificationReport.overallVerdict !== 'pass' &&
      options.verificationReport.overallVerdict !== 'pass_with_caveats'
    ) {
      throw new Error(
        `Cannot build CandidateSpeciesBundle from unverified draft "${draft.speciesSlug}" (verdict: ${options.verificationReport.overallVerdict}).`
      );
    }
    verdict = options.verificationReport.overallVerdict;
  }

  const targetSlug = options.candidateSlug ?? draft.speciesSlug;
  const rewriteIds =
    options.withCandidateIds ?? Boolean(options.candidateSlug && options.candidateSlug !== draft.speciesSlug);
  const suffix = deriveIdSuffix(draft.speciesSlug, options.candidateSlug, options.idSuffix);

  const clonedSummary = structuredClone(draft.summary);
  const clonedStory = structuredClone(draft.story);
  const clonedSpecimens = structuredClone(draft.specimens);
  const clonedMedia = structuredClone(mediaAssets);

  clonedSummary.slug = targetSlug;
  clonedStory.speciesSlug = targetSlug;

  const specimenIdMap = new Map<string, string>();
  const mediaIdMap = new Map<string, string>();

  if (rewriteIds) {
    for (const asset of clonedMedia) {
      const nextId = asset.id.endsWith(`-${suffix}`) ? asset.id : `${asset.id}-${suffix}`;
      mediaIdMap.set(asset.id, nextId);
      asset.id = nextId;
    }

    if (mediaIdMap.has(clonedSummary.heroMediaId)) {
      clonedSummary.heroMediaId = mediaIdMap.get(clonedSummary.heroMediaId)!;
    }
    if (clonedSummary.silhouetteMediaId && mediaIdMap.has(clonedSummary.silhouetteMediaId)) {
      clonedSummary.silhouetteMediaId = mediaIdMap.get(clonedSummary.silhouetteMediaId)!;
    }

    for (const specimen of clonedSpecimens) {
      const nextSpecimenId = specimen.id.endsWith(`-${suffix}`)
        ? specimen.id
        : `${specimen.id}-${suffix}`;
      specimenIdMap.set(specimen.id, nextSpecimenId);
      specimen.id = nextSpecimenId;
      specimen.speciesSlug = targetSlug;
      if (specimen.mediaId && mediaIdMap.has(specimen.mediaId)) {
        specimen.mediaId = mediaIdMap.get(specimen.mediaId)!;
      }
    }

    for (const chapter of clonedStory.chapters) {
      if (chapter.mediaId && mediaIdMap.has(chapter.mediaId)) {
        chapter.mediaId = mediaIdMap.get(chapter.mediaId)!;
      }
      if (chapter.kind === 'fossil_evidence') {
        chapter.specimenIds = chapter.specimenIds.map(
          (specId) => specimenIdMap.get(specId) ?? specId
        );
      }
    }
  } else {
    for (const specimen of clonedSpecimens) {
      specimen.speciesSlug = targetSlug;
    }
  }

  const locale =
    options.locale ??
    (isBundleEsComplete({
      summary: clonedSummary,
      story: clonedStory,
      specimens: clonedSpecimens,
      mediaAssets: clonedMedia,
    })
      ? 'en+es'
      : 'en');

  return CandidateSpeciesBundleSchema.parse({
    speciesSlug: targetSlug,
    targetSnapshotId: draft.targetSnapshotId,
    locale,
    summary: clonedSummary,
    story: clonedStory,
    specimens: clonedSpecimens,
    mediaAssets: clonedMedia,
    verificationVerdict: verdict,
  });
}
