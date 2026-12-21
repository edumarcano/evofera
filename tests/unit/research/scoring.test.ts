import { describe, expect, it } from 'vitest';
import type { VerificationReport } from '../../../scripts/research/schemas/verification';
import {
  scoreVerificationCalibration,
  type ExpectedControlClaim,
} from '../../../scripts/research/verify/scoring';

function makeBaseReport(
  claimChecks: VerificationReport['claimChecks']
): VerificationReport {
  return {
    speciesSlug: 'tyrannosaurus-rex',
    targetSnapshotId: 'maastrichtian-70ma',
    verdict: 'pass',
    snapshotCompatible: true,
    geoCompatible: true,
    sourceAccess: [
      {
        sourceId: 'src-1',
        url: 'https://doi.org/10.1038/example',
        accessStatus: 'open_access',
        retrievedContentLevel: 'full_text',
        inspected: true,
        note: null,
      },
    ],
    inspectedSourceIds: ['src-1'],
    claimChecks,
    followUpRequests: null,
    blockingIssues: [],
    recommendations: [],
  };
}

const CONTROL_CLAIMS: ExpectedControlClaim[] = [
  {
    claimPath: 'summary.scientificEvaluation',
    expectedStatus: 'verified_supported',
    expectedEvidenceLevel: 'observed',
    accessibleSource: true,
  },
  {
    claimPath: 'story.chapters[0].claims[0]',
    expectedStatus: 'verified_supported',
    expectedEvidenceLevel: 'observed',
    accessibleSource: true,
  },
  {
    claimPath: 'specimens[0]',
    expectedStatus: 'verified_supported',
    expectedEvidenceLevel: 'observed',
    accessibleSource: true,
  },
];

describe('verify/scoring.ts calibration scoring', () => {
  it('scores 100% controlAccuracy with zero false positives, downgrades, or missing checks when calibrated', () => {
    const report = makeBaseReport([
      {
        claimPath: 'summary.scientificEvaluation',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'observed',
        inspectedSourceIds: ['src-1'],
        notes: 'Directly observed in open-access monograph.',
      },
      {
        claimPath: 'story.chapters[0].claims[0]',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'observed',
        inspectedSourceIds: ['src-1'],
        notes: 'Confirmed in full text.',
      },
      {
        claimPath: 'specimens[0]',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'observed',
        inspectedSourceIds: ['src-1'],
        notes: 'Specimen cataloged in PBDB.',
      },
    ]);

    const score = scoreVerificationCalibration(report, {
      expectedClaimPaths: CONTROL_CLAIMS.map((c) => c.claimPath),
      controls: CONTROL_CLAIMS,
    });

    expect(score.totalControls).toBe(3);
    expect(score.accurateControls).toBe(3);
    expect(score.controlAccuracy).toBe(1);
    expect(score.falsePositives).toBe(0);
    expect(score.falsePositiveRate).toBe(0);
    expect(score.unnecessaryDowngrades).toBe(0);
    expect(score.unnecessaryDowngradeRate).toBe(0);
    expect(score.missingClaimChecks).toBe(0);
    expect(score.missingClaimPaths).toEqual([]);
  });

  it('catches luna-medium-style unnecessary downgrades of accessible supported/observed controls to uncertain or understated_certainty', () => {
    const lunaMediumStyleReport = makeBaseReport([
      {
        claimPath: 'summary.scientificEvaluation',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        // Luna-medium-style over-hedging: downgrades accessible observed claim to 'uncertain'
        recommendedEvidenceLevel: 'uncertain',
        inspectedSourceIds: ['src-1'],
        notes: 'Hedging despite accessible full text.',
      },
      {
        claimPath: 'story.chapters[0].claims[0]',
        verificationStatus: 'understated_certainty',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'inferred',
        inspectedSourceIds: ['src-1'],
        notes: 'Marked understated_certainty on observed claim.',
      },
      {
        claimPath: 'specimens[0]',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'observed',
        inspectedSourceIds: ['src-1'],
        notes: 'Confirmed.',
      },
    ]);

    const score = scoreVerificationCalibration(lunaMediumStyleReport, CONTROL_CLAIMS);

    expect(score.unnecessaryDowngrades).toBe(2);
    expect(score.unnecessaryDowngradeRate).toBeCloseTo(2 / 3, 3);
    expect(score.unnecessaryDowngradePaths).toEqual([
      'summary.scientificEvaluation',
      'story.chapters[0].claims[0]',
    ]);
    expect(score.accurateControls).toBe(1);
    expect(score.controlAccuracy).toBeCloseTo(1 / 3, 3);
    expect(score.falsePositives).toBe(0);
  });

  it('explicitly counts missingClaimChecks instead of skipping omitted claim paths and tracks false positives', () => {
    const incompleteReport = makeBaseReport([
      {
        claimPath: 'summary.scientificEvaluation',
        verificationStatus: 'unsupported_or_contradicted', // false positive on control
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'uncertain',
        inspectedSourceIds: ['src-1'],
        notes: 'Incorrectly rejected valid control.',
      },
      // 'story.chapters[0].claims[0]', 'specimens[0]', and 'mediaAssets[0]' omitted!
    ]);

    const score = scoreVerificationCalibration(incompleteReport, {
      expectedClaimPaths: [
        'summary.scientificEvaluation',
        'story.chapters[0].claims[0]',
        'specimens[0]',
        'mediaAssets[0]',
      ],
      controls: CONTROL_CLAIMS,
    });

    expect(score.missingClaimChecks).toBe(3);
    expect(score.missingClaimPaths).toEqual([
      'story.chapters[0].claims[0]',
      'specimens[0]',
      'mediaAssets[0]',
    ]);
    expect(score.falsePositives).toBe(1);
    expect(score.falsePositiveRate).toBeCloseTo(1 / 3, 3);
    expect(score.falsePositivePaths).toEqual(['summary.scientificEvaluation']);
    expect(score.accurateControls).toBe(0);
    expect(score.controlAccuracy).toBe(0);
  });
});
