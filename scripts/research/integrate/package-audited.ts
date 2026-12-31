import path from 'node:path';
import { z } from 'zod';
import {
  MediaAssetRecordSchema,
  SpeciesBundleSchema,
  type FossilSpecimenRecord,
  type LocalizedText,
  type MediaAssetRecord,
  type SpeciesBundle,
  type SpeciesCollectionSummary,
  type SpeciesStoryRecord,
} from '../../../src/lib/schemas/science';
import { SeedDossierSchema, type SeedDossier } from '../schemas/dossier';
import { ResearchDraftSchema, type ResearchDraft } from '../schemas/draft';
import {
  canonicalSha256,
  ClaimTraceabilitySchema,
  SourcesManifestSchema,
  type ClaimTraceability,
  type SourcesManifest,
} from '../schemas/evidence';
import {
  VerificationReportSchema,
  type VerificationReport,
} from '../schemas/verification';
import { computeSourcesManifestDigest } from '../verify/retrieve';
import { computeVerifiedSourceDigest } from '../verify/verifier';
import { computeLocalizedBundleDigest } from './promoter';

export interface PackageAuditedBundleInput {
  draft: ResearchDraft;
  mediaAssets: readonly MediaAssetRecord[];
  dossier: SeedDossier;
  verificationReport: VerificationReport;
  claimTraceability: ClaimTraceability;
  sourcesManifest: SourcesManifest;
  targetRegionSlug: string;
  evidenceDir?: string;
  expectedVerifiedSourceDigest?: string;
}

export interface PackageAuditedBundleOptions {
  strictNoCaveats?: boolean;
}

export interface PackageAuditedBundleResult {
  bundle: SpeciesBundle;
  verifiedSourceDigest: string;
  localizedBundleDigest: string;
}

function checkLocalizedEs(
  value: LocalizedText | undefined,
  fieldPath: string,
  missing: string[]
): void {
  if (value === undefined) {
    return;
  }
  if (typeof value.es !== 'string' || value.es.trim().length === 0) {
    missing.push(`${fieldPath}.es`);
  }
}

function collectMissingSpanishPaths(
  summary: SpeciesCollectionSummary,
  story: SpeciesStoryRecord,
  specimens: readonly FossilSpecimenRecord[],
  mediaAssets: readonly MediaAssetRecord[]
): string[] {
  const missing: string[] = [];

  checkLocalizedEs(summary.commonLabel, 'summary.commonLabel', missing);
  if (summary.nameDetails) {
    checkLocalizedEs(
      summary.nameDetails.pronunciation,
      'summary.nameDetails.pronunciation',
      missing
    );
    checkLocalizedEs(summary.nameDetails.meaning, 'summary.nameDetails.meaning', missing);
    checkLocalizedEs(
      summary.nameDetails.etymologyNote,
      'summary.nameDetails.etymologyNote',
      missing
    );
  }
  checkLocalizedEs(summary.cladeLabel, 'summary.cladeLabel', missing);
  checkLocalizedEs(summary.hook, 'summary.hook', missing);
  checkLocalizedEs(
    summary.distinguishingFeature,
    'summary.distinguishingFeature',
    missing
  );
  checkLocalizedEs(summary.ecologicalSummary, 'summary.ecologicalSummary', missing);
  checkLocalizedEs(
    summary.scientificEvaluation.evidenceBasis,
    'summary.scientificEvaluation.evidenceBasis',
    missing
  );
  checkLocalizedEs(
    summary.scientificEvaluation.notes,
    'summary.scientificEvaluation.notes',
    missing
  );

  checkLocalizedEs(story.subtitle, 'story.subtitle', missing);
  checkLocalizedEs(story.overview, 'story.overview', missing);
  story.chapters.forEach((chapter, ci) => {
    const base = `story.chapters[${ci}]`;
    checkLocalizedEs(chapter.title, `${base}.title`, missing);
    checkLocalizedEs(chapter.summary, `${base}.summary`, missing);
    chapter.claims.forEach((claim, ji) => {
      checkLocalizedEs(claim.text, `${base}.claims[${ji}].text`, missing);
    });

    switch (chapter.kind) {
      case 'narrative':
        checkLocalizedEs(chapter.body, `${base}.body`, missing);
        break;
      case 'comparison':
        chapter.items.forEach((item, ki) => {
          checkLocalizedEs(item.label, `${base}.items[${ki}].label`, missing);
          checkLocalizedEs(item.metric, `${base}.items[${ki}].metric`, missing);
          checkLocalizedEs(item.detail, `${base}.items[${ki}].detail`, missing);
        });
        break;
      case 'evidence_breakdown':
        checkLocalizedEs(
          chapter.preservedElements,
          `${base}.preservedElements`,
          missing
        );
        checkLocalizedEs(
          chapter.inferredElements,
          `${base}.inferredElements`,
          missing
        );
        checkLocalizedEs(
          chapter.uncertainQuestions,
          `${base}.uncertainQuestions`,
          missing
        );
        break;
      case 'timeline_sequence':
        chapter.stages.forEach((stage, ki) => {
          checkLocalizedEs(stage.label, `${base}.stages[${ki}].label`, missing);
          checkLocalizedEs(stage.detail, `${base}.stages[${ki}].detail`, missing);
        });
        break;
      case 'ontogeny':
        chapter.stages.forEach((stage, ki) => {
          checkLocalizedEs(
            stage.stageName,
            `${base}.stages[${ki}].stageName`,
            missing
          );
          checkLocalizedEs(
            stage.estimatedSize,
            `${base}.stages[${ki}].estimatedSize`,
            missing
          );
          checkLocalizedEs(stage.notes, `${base}.stages[${ki}].notes`, missing);
        });
        break;
      case 'biomechanics':
        chapter.measurements.forEach((m, ki) => {
          checkLocalizedEs(m.label, `${base}.measurements[${ki}].label`, missing);
          checkLocalizedEs(m.value, `${base}.measurements[${ki}].value`, missing);
          checkLocalizedEs(m.method, `${base}.measurements[${ki}].method`, missing);
        });
        break;
      case 'ecology':
        checkLocalizedEs(
          chapter.coexistingTaxaNote,
          `${base}.coexistingTaxaNote`,
          missing
        );
        break;
      case 'fossil_evidence':
        checkLocalizedEs(
          chapter.recoveredSummary,
          `${base}.recoveredSummary`,
          missing
        );
        checkLocalizedEs(
          chapter.reconstructedSummary,
          `${base}.reconstructedSummary`,
          missing
        );
        break;
      case 'adaptive_trait':
        checkLocalizedEs(chapter.traitName, `${base}.traitName`, missing);
        checkLocalizedEs(
          chapter.evolutionaryContext,
          `${base}.evolutionaryContext`,
          missing
        );
        break;
    }
  });

  specimens.forEach((spec, si) => {
    const base = `specimens[${si}]`;
    checkLocalizedEs(spec.localityLabel, `${base}.localityLabel`, missing);
    checkLocalizedEs(spec.preservedMaterial, `${base}.preservedMaterial`, missing);
    checkLocalizedEs(spec.reconstructedNote, `${base}.reconstructedNote`, missing);
    checkLocalizedEs(spec.revealsNote, `${base}.revealsNote`, missing);
    checkLocalizedEs(
      spec.scientificEvaluation.evidenceBasis,
      `${base}.scientificEvaluation.evidenceBasis`,
      missing
    );
    checkLocalizedEs(
      spec.scientificEvaluation.notes,
      `${base}.scientificEvaluation.notes`,
      missing
    );
  });

  mediaAssets.forEach((asset, mi) => {
    const base = `mediaAssets[${mi}]`;
    checkLocalizedEs(asset.alt, `${base}.alt`, missing);
    checkLocalizedEs(asset.caption, `${base}.caption`, missing);
    checkLocalizedEs(
      asset.legalRights.attributionText,
      `${base}.legalRights.attributionText`,
      missing
    );
    checkLocalizedEs(
      asset.legalRights.rightsNotes,
      `${base}.legalRights.rightsNotes`,
      missing
    );
    checkLocalizedEs(
      asset.scientificEvaluation.evidenceBasis,
      `${base}.scientificEvaluation.evidenceBasis`,
      missing
    );
    checkLocalizedEs(
      asset.scientificEvaluation.notes,
      `${base}.scientificEvaluation.notes`,
      missing
    );
  });

  return missing;
}

/**
 * Packages already-audited bilingual artifacts into a validated SpeciesBundle
 * without invoking any LLM runner.
 */
export function packageAuditedSpeciesBundle(
  input: PackageAuditedBundleInput,
  options: PackageAuditedBundleOptions = {}
): PackageAuditedBundleResult {
  const draft = ResearchDraftSchema.parse(input.draft);
  const mediaAssets = z.array(MediaAssetRecordSchema).parse(input.mediaAssets);
  const dossier = SeedDossierSchema.parse(input.dossier);
  const verificationReport = VerificationReportSchema.parse(
    input.verificationReport
  );
  const claimTraceability = ClaimTraceabilitySchema.parse(input.claimTraceability);
  const sourcesManifest = SourcesManifestSchema.parse(input.sourcesManifest);

  const slug = draft.speciesSlug;
  if (
    dossier.speciesSlug !== slug ||
    verificationReport.speciesSlug !== slug ||
    claimTraceability.speciesSlug !== slug ||
    sourcesManifest.speciesSlug !== slug
  ) {
    throw new Error(
      `Species slug mismatch across audited artifacts for "${slug}".`
    );
  }
  if (
    draft.summary.slug !== slug ||
    draft.story.speciesSlug !== slug ||
    draft.specimens.some((spec) => spec.speciesSlug !== slug)
  ) {
    throw new Error(
      `Inconsistent internal species ownership inside draft for "${slug}".`
    );
  }
  const snapshotId = draft.targetSnapshotId;
  if (
    dossier.targetSnapshotId !== snapshotId ||
    verificationReport.targetSnapshotId !== snapshotId ||
    claimTraceability.targetSnapshotId !== snapshotId
  ) {
    throw new Error(
      `Target snapshot mismatch across audited artifacts for "${slug}" (expected "${snapshotId}").`
    );
  }

  if (
    verificationReport.verdict !== 'pass' &&
    verificationReport.verdict !== 'pass_with_caveats'
  ) {
    throw new Error(
      `Cannot package "${slug}": verificationReport.verdict must be "pass" or "pass_with_caveats", got "${verificationReport.verdict}".`
    );
  }

  if (options.strictNoCaveats && verificationReport.verdict !== 'pass') {
    throw new Error(
      `Strict mode requires verificationReport.verdict="pass", got "${verificationReport.verdict}" for "${slug}".`
    );
  }

  const sourcesManifestDigest = computeSourcesManifestDigest(sourcesManifest);
  const verifiedSourceDigest = computeVerifiedSourceDigest(
    draft,
    sourcesManifestDigest,
    mediaAssets
  );
  if (
    input.expectedVerifiedSourceDigest !== undefined &&
    verifiedSourceDigest !== input.expectedVerifiedSourceDigest
  ) {
    throw new Error(
      `verifiedSourceDigest mismatch for "${slug}": expected "${input.expectedVerifiedSourceDigest}", got "${verifiedSourceDigest}".`
    );
  }

  const expectedDraftSha = canonicalSha256(draft);
  if (claimTraceability.draftSha256 !== expectedDraftSha) {
    throw new Error(
      `claimTraceability.draftSha256 mismatch for "${slug}": expected "${expectedDraftSha}", got "${claimTraceability.draftSha256}".`
    );
  }

  const missingEs = collectMissingSpanishPaths(
    draft.summary,
    draft.story,
    draft.specimens,
    mediaAssets
  );
  if (missingEs.length > 0) {
    throw new Error(
      `Cannot package "${slug}" without LLM localization; missing Spanish text at:\n- ${missingEs.join('\n- ')}`
    );
  }

  const evidenceDir =
    input.evidenceDir ?? path.posix.join('research', 'evidence', slug);

  const unsignedBundle: SpeciesBundle = {
    schemaVersion: 1,
    speciesSlug: slug,
    targetSnapshotId: draft.targetSnapshotId,
    targetRegionSlug: input.targetRegionSlug,
    verifiedSourceDigest,
    localizedBundleDigest: 'pending',
    verificationVerdict: verificationReport.verdict,
    locale: 'en+es',
    summary: structuredClone(draft.summary),
    story: structuredClone(draft.story),
    specimens: structuredClone(draft.specimens),
    mediaAssets: structuredClone(mediaAssets),
    evidenceDir,
  };

  const localizedBundleDigest = computeLocalizedBundleDigest(unsignedBundle);
  const bundle = SpeciesBundleSchema.parse({
    ...unsignedBundle,
    localizedBundleDigest,
  });

  return {
    bundle,
    verifiedSourceDigest,
    localizedBundleDigest,
  };
}
