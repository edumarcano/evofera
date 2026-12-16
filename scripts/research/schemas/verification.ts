import { z } from 'zod';
import { EvidenceLevelSchema } from '../../../src/lib/schemas/science';
import type { VerificationVerdict } from '../types';
import { AccessStatusSchema, RetrievedContentLevelSchema } from './dossier';

const SlugSchema = z.string().regex(/^[a-z0-9-]+$/);

export const ClaimVerificationStatusSchema = z.enum([
  'verified_supported',
  'source_inaccessible',
  'overstated_certainty',
  'understated_certainty',
  'unsupported_or_contradicted',
]);

export const VerificationVerdictSchema = z.enum([
  'pass',
  'pass_with_caveats',
  'needs_revision',
  'fail',
]);

export const StrictSourceAccessCheckSchema = z.object({
  sourceId: z.string(),
  url: z.string().nullable(),
  accessStatus: AccessStatusSchema,
  retrievedContentLevel: RetrievedContentLevelSchema,
  inspected: z.boolean(),
  note: z.string().nullable(),
});

export const StrictVerificationClaimCheckSchema = z.object({
  claimPath: z.string(),
  verificationStatus: ClaimVerificationStatusSchema,
  currentEvidenceLevel: EvidenceLevelSchema,
  recommendedEvidenceLevel: EvidenceLevelSchema,
  inspectedSourceIds: z.array(z.string()),
  notes: z.string(),
});

export const StrictFollowUpRequestSchema = z.object({
  kind: z.enum(['fetch_url', 'search_source', 'verify_specimen', 'check_doi']),
  target: z.string(),
  reason: z.string(),
});

export const StrictVerificationReportSchema = z.object({
  speciesSlug: z.string(),
  targetSnapshotId: z.string(),
  verdict: VerificationVerdictSchema,
  snapshotCompatible: z.boolean(),
  geoCompatible: z.boolean(),
  sourceAccess: z.array(StrictSourceAccessCheckSchema),
  inspectedSourceIds: z.array(z.string()),
  claimChecks: z.array(StrictVerificationClaimCheckSchema),
  followUpRequests: z.array(StrictFollowUpRequestSchema).nullable(),
  blockingIssues: z.array(z.string()),
  recommendations: z.array(z.string()),
});

export type StrictVerificationReport = z.infer<typeof StrictVerificationReportSchema>;

export const VerificationReportSchema = z.object({
  speciesSlug: SlugSchema,
  targetSnapshotId: SlugSchema,
  verdict: VerificationVerdictSchema,
  snapshotCompatible: z.boolean(),
  geoCompatible: z.boolean(),
  sourceAccess: z.array(
    z.object({
      sourceId: z.string().min(1),
      url: z.string().min(1).nullable(),
      accessStatus: AccessStatusSchema,
      retrievedContentLevel: RetrievedContentLevelSchema,
      inspected: z.boolean(),
      note: z.string().min(1).nullable(),
    })
  ),
  inspectedSourceIds: z.array(z.string().min(1)),
  claimChecks: z
    .array(
      z.object({
        claimPath: z.string().min(1),
        verificationStatus: ClaimVerificationStatusSchema,
        currentEvidenceLevel: EvidenceLevelSchema,
        recommendedEvidenceLevel: EvidenceLevelSchema,
        inspectedSourceIds: z.array(z.string().min(1)),
        notes: z.string().min(1),
      })
    )
    .min(1),
  followUpRequests: z
    .array(
      z.object({
        kind: z.enum(['fetch_url', 'search_source', 'verify_specimen', 'check_doi']),
        target: z.string().min(1),
        reason: z.string().min(1),
      })
    )
    .nullable(),
  blockingIssues: z.array(z.string().min(1)),
  recommendations: z.array(z.string().min(1)),
});

export type VerificationReport = z.infer<typeof VerificationReportSchema>;

export function mapStrictVerificationReport(
  strictReport: StrictVerificationReport
): VerificationReport {
  const validated = StrictVerificationReportSchema.parse(strictReport);
  return VerificationReportSchema.parse({
    speciesSlug: validated.speciesSlug.trim(),
    targetSnapshotId: validated.targetSnapshotId.trim(),
    verdict: validated.verdict,
    snapshotCompatible: validated.snapshotCompatible,
    geoCompatible: validated.geoCompatible,
    sourceAccess: validated.sourceAccess.map((entry) => ({
      sourceId: entry.sourceId.trim(),
      url: entry.url && entry.url.trim().length > 0 ? entry.url.trim() : null,
      accessStatus: entry.accessStatus,
      retrievedContentLevel: entry.retrievedContentLevel,
      inspected: entry.inspected,
      note: entry.note && entry.note.trim().length > 0 ? entry.note.trim() : null,
    })),
    inspectedSourceIds: validated.inspectedSourceIds
      .map((id) => id.trim())
      .filter((id) => id.length > 0),
    claimChecks: validated.claimChecks.map((check) => ({
      claimPath: check.claimPath.trim(),
      verificationStatus: check.verificationStatus,
      currentEvidenceLevel: check.currentEvidenceLevel,
      recommendedEvidenceLevel: check.recommendedEvidenceLevel,
      inspectedSourceIds: check.inspectedSourceIds
        .map((id) => id.trim())
        .filter((id) => id.length > 0),
      notes: check.notes.trim() || 'Evaluated against retrieved evidence.',
    })),
    followUpRequests: validated.followUpRequests
      ? validated.followUpRequests.map((req) => ({
          kind: req.kind,
          target: req.target.trim(),
          reason: req.reason.trim(),
        }))
      : null,
    blockingIssues: validated.blockingIssues
      .map((issue) => issue.trim())
      .filter((issue) => issue.length > 0),
    recommendations: validated.recommendations
      .map((rec) => rec.trim())
      .filter((rec) => rec.length > 0),
  });
}

export interface ProvenanceSummary {
  passed: boolean;
  totalCitations: number;
  groundedCitations: number;
  ungroundedCitations: number;
  coordinateErrors: number;
  licenseErrors?: number;
  expectedClaimCount?: number;
  expectedClaimPaths?: string[];
  snapshotCompatible: boolean;
  geoCompatible: boolean;
  notes?: string[];
}

export interface CaveatsEligibilityOptions {
  expectedClaimPaths?: readonly string[];
  expectedClaimCount?: number;
  licenseErrors?: number;
}

export type CaveatsRuleName =
  | 'no_unsupported_or_miscalibrated_claims'
  | 'minimum_inspected_accessible_sources'
  | 'inaccessible_claims_not_observed'
  | 'provenance_integrity';

export interface CaveatsRuleEvaluation {
  rule: CaveatsRuleName;
  passed: boolean;
  reason: string;
}

export interface CaveatsEligibilityResult {
  eligible: boolean;
  effectiveVerdict: VerificationVerdict;
  rules: readonly [
    CaveatsRuleEvaluation,
    CaveatsRuleEvaluation,
    CaveatsRuleEvaluation,
    CaveatsRuleEvaluation,
  ];
  reasons: string[];
}

/**
 * Enforces all 4 strict `pass_with_caveats` eligibility rules:
 * 1. No `unsupported_or_contradicted`, `overstated_certainty`, or `understated_certainty` claims,
 *    100% expected claim-check coverage (when expectedClaimPaths/expectedClaimCount provided),
 *    and no blocking issues or snapshot/geo incompatibilities in the report.
 * 2. At least one accessible primary source was inspected with retrieved text (`full_text` or `abstract`).
 * 3. Every `source_inaccessible` claim is hedged (neither current nor recommended evidence level is `observed`).
 * 4. Provenance integrity holds (`provenanceSummary.passed`, zero ungrounded citations, zero coordinate errors,
 *    zero license errors, and snapshot + geo compatibility confirmed).
 */
export function evaluateCaveatsEligibility(
  report: VerificationReport,
  provenanceSummary: ProvenanceSummary,
  options?: CaveatsEligibilityOptions
): CaveatsEligibilityResult {
  const expectedClaimPaths =
    options?.expectedClaimPaths ?? provenanceSummary.expectedClaimPaths;
  const expectedClaimCount =
    options?.expectedClaimCount ?? provenanceSummary.expectedClaimCount;
  const licenseErrors =
    options?.licenseErrors ?? provenanceSummary.licenseErrors ?? 0;

  const checkedClaimPaths = new Set(report.claimChecks.map((c) => c.claimPath));
  const missingClaimPaths = expectedClaimPaths
    ? expectedClaimPaths.filter((p) => !checkedClaimPaths.has(p))
    : [];
  const claimCountSufficient =
    expectedClaimCount === undefined ||
    (report.claimChecks.length >= expectedClaimCount &&
      checkedClaimPaths.size >= expectedClaimCount);
  const claimCoverageComplete = missingClaimPaths.length === 0 && claimCountSufficient;

  const badStatusClaims = report.claimChecks.filter(
    (c) =>
      c.verificationStatus === 'unsupported_or_contradicted' ||
      c.verificationStatus === 'overstated_certainty' ||
      c.verificationStatus === 'understated_certainty'
  );
  const rule1Passed =
    report.snapshotCompatible &&
    report.geoCompatible &&
    report.blockingIssues.length === 0 &&
    badStatusClaims.length === 0 &&
    claimCoverageComplete;
  const rule1: CaveatsRuleEvaluation = {
    rule: 'no_unsupported_or_miscalibrated_claims',
    passed: rule1Passed,
    reason: rule1Passed
      ? 'All expected claims are checked and supported or hedged inaccessible with zero blocking issues.'
      : `Disallowed verification issues found: blockingIssues=${report.blockingIssues.length}, miscalibratedOrUnsupported=${badStatusClaims.length}, missingClaimPaths=${missingClaimPaths.length}, checkedClaims=${checkedClaimPaths.size}, expectedClaimCount=${expectedClaimCount ?? 'unspecified'}, snapshotCompatible=${report.snapshotCompatible}, geoCompatible=${report.geoCompatible}.`,
  };

  const inspectedIds = new Set(report.inspectedSourceIds);
  const accessibleInspectedSources = report.sourceAccess.filter(
    (src) =>
      src.inspected &&
      inspectedIds.has(src.sourceId) &&
      (src.retrievedContentLevel === 'full_text' ||
        src.retrievedContentLevel === 'abstract')
  );
  const rule2Passed =
    inspectedIds.size > 0 && accessibleInspectedSources.length > 0;
  const rule2: CaveatsRuleEvaluation = {
    rule: 'minimum_inspected_accessible_sources',
    passed: rule2Passed,
    reason: rule2Passed
      ? `${accessibleInspectedSources.length} inspected source(s) had accessible content.`
      : 'At least one accessible source with retrieved content must be inspected.',
  };

  const unhedgedInaccessibleClaims = report.claimChecks.filter(
    (c) =>
      c.verificationStatus === 'source_inaccessible' &&
      (c.currentEvidenceLevel === 'observed' ||
        c.recommendedEvidenceLevel === 'observed')
  );
  const rule3Passed = unhedgedInaccessibleClaims.length === 0;
  const rule3: CaveatsRuleEvaluation = {
    rule: 'inaccessible_claims_not_observed',
    passed: rule3Passed,
    reason: rule3Passed
      ? 'No source_inaccessible claim retains observed certainty.'
      : `${unhedgedInaccessibleClaims.length} source_inaccessible claim(s) still claim observed certainty.`,
  };

  const rule4Passed =
    provenanceSummary.passed &&
    provenanceSummary.ungroundedCitations === 0 &&
    provenanceSummary.coordinateErrors === 0 &&
    licenseErrors === 0 &&
    provenanceSummary.snapshotCompatible &&
    provenanceSummary.geoCompatible &&
    provenanceSummary.totalCitations > 0 &&
    provenanceSummary.groundedCitations === provenanceSummary.totalCitations;
  const rule4: CaveatsRuleEvaluation = {
    rule: 'provenance_integrity',
    passed: rule4Passed,
    reason: rule4Passed
      ? 'All citations, specimen coordinates, and media licenses passed provenance checks.'
      : `Provenance gate failed (passed=${provenanceSummary.passed}, ungrounded=${provenanceSummary.ungroundedCitations}, coordErrors=${provenanceSummary.coordinateErrors}, licenseErrors=${licenseErrors}, snapshotCompatible=${provenanceSummary.snapshotCompatible}, geoCompatible=${provenanceSummary.geoCompatible}).`,
  };

  const rules = [rule1, rule2, rule3, rule4] as const;
  const failedRules = rules.filter((r) => !r.passed);
  const eligible =
    (report.verdict === 'pass' || report.verdict === 'pass_with_caveats') &&
    failedRules.length === 0;

  let effectiveVerdict: VerificationVerdict;
  if (report.verdict === 'fail') {
    effectiveVerdict = 'fail';
  } else if (report.verdict === 'needs_revision') {
    effectiveVerdict = 'needs_revision';
  } else if (eligible) {
    const hasInaccessible = report.claimChecks.some(
      (c) => c.verificationStatus === 'source_inaccessible'
    );
    effectiveVerdict =
      report.verdict === 'pass' && !hasInaccessible ? 'pass' : 'pass_with_caveats';
  } else {
    const hasHardFail =
      !report.snapshotCompatible ||
      !report.geoCompatible ||
      !provenanceSummary.snapshotCompatible ||
      !provenanceSummary.geoCompatible ||
      provenanceSummary.ungroundedCitations > 0 ||
      report.claimChecks.some(
        (c) => c.verificationStatus === 'unsupported_or_contradicted'
      );
    effectiveVerdict = hasHardFail ? 'fail' : 'needs_revision';
  }

  return {
    eligible,
    effectiveVerdict,
    rules,
    reasons: failedRules.map((r) => r.reason),
  };
}
