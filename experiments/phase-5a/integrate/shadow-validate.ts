import {
  CONTENT_REGISTRY,
  validateContentRegistryStructure,
  type ContentRegistry,
} from '../../../src/content/registry';
import {
  ageRangesOverlap,
  type CitationRef,
  type LocalizedText,
} from '../../../src/lib/schemas/science';
import type { CandidateSpeciesBundle } from '../schemas';

export type SnapshotCompatibilityTarget =
  | CandidateSpeciesBundle
  | {
      targetSnapshotId: string;
      targetRegionSlug: string;
      ageRangeMa: [number, number];
    };

export type SnapshotCompatibilityResult =
  | {
      compatible: true;
      status: 'compatible';
      snapshotId: string;
      regionSlug: string;
      regionAgeRangeMa: [number, number];
    }
  | {
      compatible: false;
      status: 'blocked_snapshot_mismatch';
      reason: string;
    };

export type ShadowRegistryValidationResult =
  | {
      ok: true;
      status: 'validated';
      speciesSlug: string;
      targetSnapshotId: string;
      linkedRegionSlugs: string[];
      shadowCounts: {
        speciesSummaries: number;
        speciesStories: number;
        specimens: number;
        mediaAssets: number;
      };
    }
  | {
      ok: false;
      status: 'blocked_snapshot_mismatch';
      speciesSlug: string;
      reason: string;
    };

export interface NonDoiCitationFinding {
  location: string;
  label: string;
  url: string | null;
}

export interface MissingYearCitationFinding {
  location: string;
  label: string;
}

export interface ContractsDeltaReport {
  speciesSlug: string;
  doiCompliance: {
    totalCitations: number;
    strictDoiCitations: number;
    nonDoiCitations: NonDoiCitationFinding[];
    missingYearCitations: MissingYearCitationFinding[];
    doiRatio: number;
    passesStrictDoiRule: boolean;
  };
  esCompleteness: {
    totalLocalizedFields: number;
    translatedFields: number;
    missingEsPaths: string[];
    completenessRatio: number;
    isComplete: boolean;
  };
}

const STRICT_DOI_URL_REGEX = /^https:\/\/doi\.org\//;

function extractTargetFields(target: SnapshotCompatibilityTarget): {
  targetSnapshotId: string;
  regionSlugs: string[];
  ageRangeMa: [number, number];
} {
  if ('summary' in target) {
    return {
      targetSnapshotId: target.targetSnapshotId,
      regionSlugs: target.summary.regionSlugs,
      ageRangeMa: target.summary.ageRangeMa,
    };
  }
  return {
    targetSnapshotId: target.targetSnapshotId,
    regionSlugs: [target.targetRegionSlug],
    ageRangeMa: target.ageRangeMa,
  };
}

export function checkSnapshotCompatibility(
  bundleOrTarget: SnapshotCompatibilityTarget,
  registry: ContentRegistry = CONTENT_REGISTRY
): SnapshotCompatibilityResult {
  const { targetSnapshotId, regionSlugs, ageRangeMa } = extractTargetFields(bundleOrTarget);

  const snapshot = registry.snapshots.find((s) => s.id === targetSnapshotId);
  if (!snapshot) {
    return {
      compatible: false,
      status: 'blocked_snapshot_mismatch',
      reason: `Target snapshot "${targetSnapshotId}" does not exist in registry (available: ${registry.snapshots.map((s) => s.id).join(', ')}).`,
    };
  }

  if (regionSlugs.length === 0) {
    return {
      compatible: false,
      status: 'blocked_snapshot_mismatch',
      reason: 'No target region slug specified for snapshot compatibility check.',
    };
  }

  let primaryRegion = registry.regions.find((r) => r.slug === regionSlugs[0]);
  for (const regionSlug of regionSlugs) {
    const region = registry.regions.find((r) => r.slug === regionSlug);
    if (!region) {
      return {
        compatible: false,
        status: 'blocked_snapshot_mismatch',
        reason: `Target region "${regionSlug}" does not exist in registry.`,
      };
    }
    if (region.snapshotId !== snapshot.id) {
      return {
        compatible: false,
        status: 'blocked_snapshot_mismatch',
        reason: `Region "${region.slug}" belongs to snapshot "${region.snapshotId}", not "${snapshot.id}".`,
      };
    }
    if (!ageRangesOverlap(ageRangeMa, region.ageRangeMa)) {
      return {
        compatible: false,
        status: 'blocked_snapshot_mismatch',
        reason: `Candidate ageRangeMa [${ageRangeMa.join(', ')}] does not overlap region "${region.slug}" [${region.ageRangeMa.join(', ')}] in snapshot "${snapshot.id}".`,
      };
    }
    primaryRegion = region;
  }

  return {
    compatible: true,
    status: 'compatible',
    snapshotId: snapshot.id,
    regionSlug: primaryRegion!.slug,
    regionAgeRangeMa: [...primaryRegion!.ageRangeMa] as [number, number],
  };
}

export function validateAgainstShadowRegistry(
  bundle: CandidateSpeciesBundle,
  registry: ContentRegistry = CONTENT_REGISTRY
): ShadowRegistryValidationResult {
  const compatibility = checkSnapshotCompatibility(bundle, registry);
  if (!compatibility.compatible) {
    return {
      ok: false,
      status: 'blocked_snapshot_mismatch',
      speciesSlug: bundle.speciesSlug,
      reason: compatibility.reason,
    };
  }

  const shadowRegistry: ContentRegistry = structuredClone(registry);
  const clonedSummary = structuredClone(bundle.summary);
  const clonedStory = structuredClone(bundle.story);
  const clonedSpecimens = structuredClone(bundle.specimens);
  const clonedMediaAssets = structuredClone(bundle.mediaAssets);

  shadowRegistry.speciesSummaries.push(clonedSummary);
  shadowRegistry.speciesStories.push(clonedStory);
  shadowRegistry.specimens.push(...clonedSpecimens);
  shadowRegistry.mediaAssets.push(...clonedMediaAssets);

  const linkedRegionSlugs: string[] = [];
  for (const regionSlug of clonedSummary.regionSlugs) {
    const shadowRegion = shadowRegistry.regions.find((r) => r.slug === regionSlug);
    if (shadowRegion && !shadowRegion.featuredSpeciesSlugs.includes(clonedSummary.slug)) {
      shadowRegion.featuredSpeciesSlugs.push(clonedSummary.slug);
      linkedRegionSlugs.push(shadowRegion.slug);
    }
  }

  validateContentRegistryStructure(shadowRegistry);

  return {
    ok: true,
    status: 'validated',
    speciesSlug: bundle.speciesSlug,
    targetSnapshotId: bundle.targetSnapshotId,
    linkedRegionSlugs,
    shadowCounts: {
      speciesSummaries: shadowRegistry.speciesSummaries.length,
      speciesStories: shadowRegistry.speciesStories.length,
      specimens: shadowRegistry.specimens.length,
      mediaAssets: shadowRegistry.mediaAssets.length,
    },
  };
}

export function computeContractsDelta(bundle: CandidateSpeciesBundle): ContractsDeltaReport {
  let totalCitations = 0;
  let strictDoiCitations = 0;
  const nonDoiCitations: NonDoiCitationFinding[] = [];
  const missingYearCitations: MissingYearCitationFinding[] = [];

  const inspectCitation = (citation: CitationRef, location: string): void => {
    totalCitations += 1;
    if (citation.url && STRICT_DOI_URL_REGEX.test(citation.url)) {
      strictDoiCitations += 1;
    } else {
      nonDoiCitations.push({
        location,
        label: citation.label,
        url: citation.url ?? null,
      });
    }
    if (typeof citation.year !== 'number') {
      missingYearCitations.push({
        location,
        label: citation.label,
      });
    }
  };

  bundle.summary.scientificEvaluation.citations.forEach((c, idx) => {
    inspectCitation(c, `summary.scientificEvaluation.citations[${idx}]`);
  });

  bundle.story.chapters.forEach((chapter) => {
    chapter.claims.forEach((claim, claimIdx) => {
      claim.citations.forEach((c, citIdx) => {
        inspectCitation(
          c,
          `story.chapters.${chapter.id}.claims[${claimIdx}].citations[${citIdx}]`
        );
      });
    });
  });

  bundle.specimens.forEach((specimen) => {
    specimen.scientificEvaluation.citations.forEach((c, idx) => {
      inspectCitation(c, `specimens.${specimen.id}.scientificEvaluation.citations[${idx}]`);
    });
  });

  bundle.mediaAssets.forEach((asset) => {
    asset.scientificEvaluation.citations.forEach((c, idx) => {
      inspectCitation(c, `mediaAssets.${asset.id}.scientificEvaluation.citations[${idx}]`);
    });
  });

  let totalLocalizedFields = 0;
  let translatedFields = 0;
  const missingEsPaths: string[] = [];

  const inspectLocalized = (text: LocalizedText | undefined, fieldPath: string): void => {
    if (!text) return;
    totalLocalizedFields += 1;
    if (typeof text.es === 'string' && text.es.trim().length > 0) {
      translatedFields += 1;
    } else {
      missingEsPaths.push(fieldPath);
    }
  };

  inspectLocalized(bundle.summary.commonLabel, 'summary.commonLabel');
  inspectLocalized(bundle.summary.cladeLabel, 'summary.cladeLabel');
  inspectLocalized(bundle.summary.hook, 'summary.hook');
  inspectLocalized(bundle.summary.distinguishingFeature, 'summary.distinguishingFeature');
  inspectLocalized(bundle.summary.ecologicalSummary, 'summary.ecologicalSummary');
  inspectLocalized(bundle.summary.scientificEvaluation.notes, 'summary.scientificEvaluation.notes');

  inspectLocalized(bundle.story.subtitle, 'story.subtitle');
  inspectLocalized(bundle.story.overview, 'story.overview');

  for (const chapter of bundle.story.chapters) {
    inspectLocalized(chapter.title, `story.chapters.${chapter.id}.title`);
    inspectLocalized(chapter.summary, `story.chapters.${chapter.id}.summary`);
    chapter.claims.forEach((claim, idx) => {
      inspectLocalized(claim.text, `story.chapters.${chapter.id}.claims[${idx}].text`);
    });

    switch (chapter.kind) {
      case 'narrative':
        inspectLocalized(chapter.body, `story.chapters.${chapter.id}.body`);
        break;
      case 'comparison':
        chapter.items.forEach((item, idx) => {
          inspectLocalized(item.label, `story.chapters.${chapter.id}.items[${idx}].label`);
          inspectLocalized(item.metric, `story.chapters.${chapter.id}.items[${idx}].metric`);
          inspectLocalized(item.detail, `story.chapters.${chapter.id}.items[${idx}].detail`);
        });
        break;
      case 'evidence_breakdown':
        inspectLocalized(
          chapter.preservedElements,
          `story.chapters.${chapter.id}.preservedElements`
        );
        inspectLocalized(
          chapter.inferredElements,
          `story.chapters.${chapter.id}.inferredElements`
        );
        inspectLocalized(
          chapter.uncertainQuestions,
          `story.chapters.${chapter.id}.uncertainQuestions`
        );
        break;
      case 'timeline_sequence':
        chapter.stages.forEach((stage, idx) => {
          inspectLocalized(stage.label, `story.chapters.${chapter.id}.stages[${idx}].label`);
          inspectLocalized(stage.detail, `story.chapters.${chapter.id}.stages[${idx}].detail`);
        });
        break;
      case 'ontogeny':
        chapter.stages.forEach((stage, idx) => {
          inspectLocalized(
            stage.stageName,
            `story.chapters.${chapter.id}.stages[${idx}].stageName`
          );
          inspectLocalized(
            stage.estimatedSize,
            `story.chapters.${chapter.id}.stages[${idx}].estimatedSize`
          );
          inspectLocalized(stage.notes, `story.chapters.${chapter.id}.stages[${idx}].notes`);
        });
        break;
      case 'biomechanics':
        chapter.measurements.forEach((measurement, idx) => {
          inspectLocalized(
            measurement.label,
            `story.chapters.${chapter.id}.measurements[${idx}].label`
          );
          inspectLocalized(
            measurement.value,
            `story.chapters.${chapter.id}.measurements[${idx}].value`
          );
          inspectLocalized(
            measurement.method,
            `story.chapters.${chapter.id}.measurements[${idx}].method`
          );
        });
        break;
      case 'ecology':
        inspectLocalized(
          chapter.coexistingTaxaNote,
          `story.chapters.${chapter.id}.coexistingTaxaNote`
        );
        break;
      case 'fossil_evidence':
        inspectLocalized(
          chapter.recoveredSummary,
          `story.chapters.${chapter.id}.recoveredSummary`
        );
        inspectLocalized(
          chapter.reconstructedSummary,
          `story.chapters.${chapter.id}.reconstructedSummary`
        );
        break;
      case 'adaptive_trait':
        inspectLocalized(chapter.traitName, `story.chapters.${chapter.id}.traitName`);
        inspectLocalized(
          chapter.evolutionaryContext,
          `story.chapters.${chapter.id}.evolutionaryContext`
        );
        break;
    }
  }

  for (const specimen of bundle.specimens) {
    inspectLocalized(specimen.localityLabel, `specimens.${specimen.id}.localityLabel`);
    inspectLocalized(specimen.preservedMaterial, `specimens.${specimen.id}.preservedMaterial`);
    inspectLocalized(specimen.reconstructedNote, `specimens.${specimen.id}.reconstructedNote`);
    inspectLocalized(specimen.revealsNote, `specimens.${specimen.id}.revealsNote`);
    inspectLocalized(
      specimen.scientificEvaluation.notes,
      `specimens.${specimen.id}.scientificEvaluation.notes`
    );
  }

  for (const asset of bundle.mediaAssets) {
    inspectLocalized(asset.alt, `mediaAssets.${asset.id}.alt`);
    inspectLocalized(asset.caption, `mediaAssets.${asset.id}.caption`);
    inspectLocalized(
      asset.scientificEvaluation.notes,
      `mediaAssets.${asset.id}.scientificEvaluation.notes`
    );
  }

  return {
    speciesSlug: bundle.speciesSlug,
    doiCompliance: {
      totalCitations,
      strictDoiCitations,
      nonDoiCitations,
      missingYearCitations,
      doiRatio: totalCitations === 0 ? 1 : strictDoiCitations / totalCitations,
      passesStrictDoiRule: nonDoiCitations.length === 0 && missingYearCitations.length === 0,
    },
    esCompleteness: {
      totalLocalizedFields,
      translatedFields,
      missingEsPaths,
      completenessRatio:
        totalLocalizedFields === 0 ? 1 : translatedFields / totalLocalizedFields,
      isComplete: missingEsPaths.length === 0,
    },
  };
}
