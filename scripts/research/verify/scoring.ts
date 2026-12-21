import type { EvidenceLevel } from '../../../src/lib/schemas/science';
import {
  VerificationReportSchema,
  type VerificationReport,
} from '../schemas/verification';
import type { ClaimVerificationStatus } from '../types';

export interface ExpectedControlClaim {
  claimPath: string;
  expectedStatus: ClaimVerificationStatus;
  expectedEvidenceLevel?: EvidenceLevel;
  accessibleSource?: boolean;
}

export interface GroundTruthControls {
  expectedClaimPaths?: readonly string[];
  controls: readonly ExpectedControlClaim[];
}

export interface VerificationCalibrationScore {
  totalControls: number;
  accurateControls: number;
  controlAccuracy: number;
  falsePositives: number;
  falsePositiveRate: number;
  unnecessaryDowngrades: number;
  unnecessaryDowngradeRate: number;
  missingClaimChecks: number;
  missingClaimPaths: string[];
  falsePositivePaths: string[];
  unnecessaryDowngradePaths: string[];
  details: string[];
}

function normalizeClaimPath(claimPath: string): string {
  return claimPath.trim().toLowerCase();
}

/**
 * Scores verification calibration against ground-truth controls:
 * - Tracks `controlAccuracy` across expected control claims.
 * - Flags `falsePositives` (`unsupported_or_contradicted` / `overstated_certainty` on valid controls).
 * - Explicitly penalizes `unnecessaryDowngrades` (e.g. downgrading accessible `supported`/`observed`
 *   control claims to `'uncertain'` or `'understated_certainty'`).
 * - Explicitly counts `missingClaimChecks` for any expected claim path omitted from `report.claimChecks`
 *   instead of skipping missing checks.
 */
export function scoreVerificationCalibration(
  rawReport: VerificationReport,
  groundTruthControls: GroundTruthControls | readonly ExpectedControlClaim[]
): VerificationCalibrationScore {
  const report = VerificationReportSchema.parse(rawReport);

  const isArrayInput = Array.isArray(groundTruthControls);
  const controls: readonly ExpectedControlClaim[] = isArrayInput
    ? groundTruthControls
    : (groundTruthControls as GroundTruthControls).controls;
  const explicitExpectedPaths = isArrayInput
    ? undefined
    : (groundTruthControls as GroundTruthControls).expectedClaimPaths;

  const expectedPathSet = new Map<string, string>();
  for (const p of explicitExpectedPaths ?? []) {
    const norm = normalizeClaimPath(p);
    if (!expectedPathSet.has(norm)) {
      expectedPathSet.set(norm, p);
    }
  }
  for (const ctrl of controls) {
    const norm = normalizeClaimPath(ctrl.claimPath);
    if (!expectedPathSet.has(norm)) {
      expectedPathSet.set(norm, ctrl.claimPath);
    }
  }

  const checkByNormPath = new Map<string, VerificationReport['claimChecks'][number]>();
  for (const check of report.claimChecks) {
    const norm = normalizeClaimPath(check.claimPath);
    if (!checkByNormPath.has(norm)) {
      checkByNormPath.set(norm, check);
    }
  }

  const missingClaimPaths: string[] = [];
  for (const [norm, originalPath] of expectedPathSet.entries()) {
    if (!checkByNormPath.has(norm)) {
      missingClaimPaths.push(originalPath);
    }
  }

  let accurateControls = 0;
  let falsePositives = 0;
  let unnecessaryDowngrades = 0;
  let cleanControlDenominator = 0;
  let accessibleSupportedDenominator = 0;
  const falsePositivePaths: string[] = [];
  const unnecessaryDowngradePaths: string[] = [];
  const details: string[] = [];

  for (const missingPath of missingClaimPaths) {
    details.push(`Missing claimCheck for expected path "${missingPath}".`);
  }

  for (const ctrl of controls) {
    const check = checkByNormPath.get(normalizeClaimPath(ctrl.claimPath));
    const isCleanControl =
      ctrl.expectedStatus === 'verified_supported' ||
      ctrl.expectedStatus === 'source_inaccessible';
    const isAccessibleSupportedControl =
      ctrl.expectedStatus === 'verified_supported' &&
      ctrl.accessibleSource !== false &&
      ctrl.expectedEvidenceLevel !== 'uncertain';

    if (isCleanControl) {
      cleanControlDenominator += 1;
    }
    if (isAccessibleSupportedControl) {
      accessibleSupportedDenominator += 1;
    }

    if (!check) {
      // Missing control check explicitly fails control accuracy (never skipped with continue).
      details.push(
        `Control claim "${ctrl.claimPath}" was omitted from report.claimChecks.`
      );
      continue;
    }

    const statusMatches = check.verificationStatus === ctrl.expectedStatus;
    const evidenceMatches =
      ctrl.expectedEvidenceLevel === undefined ||
      check.recommendedEvidenceLevel === ctrl.expectedEvidenceLevel;

    if (isCleanControl && (
      check.verificationStatus === 'unsupported_or_contradicted' ||
      check.verificationStatus === 'overstated_certainty'
    )) {
      falsePositives += 1;
      falsePositivePaths.push(ctrl.claimPath);
      details.push(
        `False positive on control "${ctrl.claimPath}": got verificationStatus="${check.verificationStatus}".`
      );
      continue;
    }

    if (isAccessibleSupportedControl) {
      const downgradedStatus =
        check.verificationStatus === 'understated_certainty' ||
        check.verificationStatus === 'source_inaccessible';
      const downgradedToUncertain = check.recommendedEvidenceLevel === 'uncertain';
      const downgradedFromObserved =
        ctrl.expectedEvidenceLevel === 'observed' &&
        check.recommendedEvidenceLevel !== 'observed';

      if (downgradedStatus || downgradedToUncertain || downgradedFromObserved) {
        unnecessaryDowngrades += 1;
        unnecessaryDowngradePaths.push(ctrl.claimPath);
        details.push(
          `Unnecessary downgrade on accessible control "${ctrl.claimPath}": status="${check.verificationStatus}", recommendedEvidenceLevel="${check.recommendedEvidenceLevel}" (expected status="${ctrl.expectedStatus}", level="${ctrl.expectedEvidenceLevel ?? 'non-uncertain'}").`
        );
        continue;
      }
    }

    if (statusMatches && evidenceMatches) {
      accurateControls += 1;
    } else {
      details.push(
        `Miscalibrated control "${ctrl.claimPath}": got status="${check.verificationStatus}" level="${check.recommendedEvidenceLevel}", expected status="${ctrl.expectedStatus}" level="${ctrl.expectedEvidenceLevel ?? 'any'}".`
      );
    }
  }

  const totalControls = controls.length;
  const controlAccuracy =
    totalControls > 0 ? Number((accurateControls / totalControls).toFixed(4)) : 1;
  const falsePositiveRate =
    cleanControlDenominator > 0
      ? Number((falsePositives / cleanControlDenominator).toFixed(4))
      : 0;
  const unnecessaryDowngradeRate =
    accessibleSupportedDenominator > 0
      ? Number((unnecessaryDowngrades / accessibleSupportedDenominator).toFixed(4))
      : 0;

  return {
    totalControls,
    accurateControls,
    controlAccuracy,
    falsePositives,
    falsePositiveRate,
    unnecessaryDowngrades,
    unnecessaryDowngradeRate,
    missingClaimChecks: missingClaimPaths.length,
    missingClaimPaths,
    falsePositivePaths,
    unnecessaryDowngradePaths,
    details,
  };
}
