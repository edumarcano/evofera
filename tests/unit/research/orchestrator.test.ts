import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OrchestratorEngine,
  type StageExecutionContext,
  type StageExecutionOutcome,
} from '../../../scripts/research/orchestrator/engine';
import {
  createInitialRunState,
  getFailureSummaryPath,
  getRunDir,
  getRunStatePath,
  loadFailureSummary,
  loadRunState,
  saveRunStateAtomic,
} from '../../../scripts/research/orchestrator/state';
import {
  evaluateCaveatsEligibility,
  type ProvenanceSummary,
  type VerificationReport,
} from '../../../scripts/research/schemas/verification';
import { BudgetTracker } from '../../../scripts/research/telemetry/budget';
import type { WorkItemState } from '../../../scripts/research/types';

function makeSuccessOutcome(
  ctx: StageExecutionContext,
  overrides: {
    verifiedSourceDigest?: string;
    localizedBundleDigest?: string;
    verdict?: 'pass' | 'pass_with_caveats' | 'needs_revision' | 'fail';
  } = {}
): StageExecutionOutcome {
  const now = new Date().toISOString();
  const vDigest = overrides.verifiedSourceDigest ?? ctx.verifiedSourceDigest ?? 'src-digest-1';
  const lDigest =
    overrides.localizedBundleDigest ?? ctx.localizedBundleDigest ?? 'loc-digest-1';

  let nextState: WorkItemState;
  switch (ctx.stage) {
    case 'ingest':
      nextState = {
        status: 'ingested',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        seedDossierPath: `/tmp/${ctx.speciesSlug}/dossier.json`,
        sourceCount: 4,
        updatedAt: now,
      };
      break;
    case 'assess_impact':
      nextState = {
        status: 'impact_assessed',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        impactAssessmentPath: `/tmp/${ctx.speciesSlug}/impact.json`,
        updateJustified: true,
        updatedAt: now,
      };
      break;
    case 'synthesize':
      nextState = {
        status: 'synthesized',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        draftPath: `/tmp/${ctx.speciesSlug}/draft.json`,
        verifiedSourceDigest: vDigest,
        updatedAt: now,
      };
      return { ok: true, nextState, verifiedSourceDigest: vDigest, durationMs: 2 };
    case 'provenance_check':
      nextState = {
        status: 'provenance_checked',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        draftPath: `/tmp/${ctx.speciesSlug}/draft.json`,
        provenanceReportPath: `/tmp/${ctx.speciesSlug}/provenance.json`,
        verifiedSourceDigest: vDigest,
        updatedAt: now,
      };
      return { ok: true, nextState, verifiedSourceDigest: vDigest, durationMs: 2 };
    case 'verify':
      nextState = {
        status: 'verified',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        verificationReportPath: `/tmp/${ctx.speciesSlug}/verify.json`,
        verdict: overrides.verdict ?? 'pass',
        revisionCount: ctx.revisionCount,
        verifiedSourceDigest: vDigest,
        updatedAt: now,
      };
      return { ok: true, nextState, verifiedSourceDigest: vDigest, durationMs: 2 };
    case 'revise':
      nextState = {
        status: 'synthesized',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        draftPath: `/tmp/${ctx.speciesSlug}/draft.revised.json`,
        verifiedSourceDigest: vDigest,
        updatedAt: now,
      };
      return { ok: true, nextState, verifiedSourceDigest: vDigest, durationMs: 2 };
    case 'localize_es':
      nextState = {
        status: 'localized',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        localizedBundlePath: `/tmp/${ctx.speciesSlug}/bundle.es.json`,
        verifiedSourceDigest: vDigest,
        localizedBundleDigest: lDigest,
        updatedAt: now,
      };
      return {
        ok: true,
        nextState,
        verifiedSourceDigest: vDigest,
        localizedBundleDigest: lDigest,
        durationMs: 2,
      };
    case 'integrate':
      nextState = {
        status: 'integrated',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        bundlePath: `/tmp/${ctx.speciesSlug}/bundle.json`,
        verifiedSourceDigest: vDigest,
        localizedBundleDigest: lDigest,
        integratedAt: now,
        updatedAt: now,
      };
      return {
        ok: true,
        nextState,
        verifiedSourceDigest: vDigest,
        localizedBundleDigest: lDigest,
        durationMs: 2,
      };
  }

  return { ok: true, nextState, durationMs: 2 };
}

describe('Phase 5B Packet 2A: State Persistence, OrchestratorEngine, Caveats & BudgetTracker', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'evofera-5b-orch-'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('persists state.json via atomic write-temp-fsync-rename with zero leftover temp files', () => {
    const fsyncSpy = vi.spyOn(fs, 'fsyncSync');
    const renameSpy = vi.spyOn(fs, 'renameSync');

    const initial = createInitialRunState({
      runId: 'run-atomic-5b',
      items: [
        {
          speciesSlug: 'tyrannosaurus-rex',
          targetSnapshotId: 'maastrichtian-70ma',
          targetRegionSlug: 'western-north-america',
        },
      ],
    });

    const statePath = saveRunStateAtomic(initial, tmpDir);
    expect(statePath).toBe(getRunStatePath('run-atomic-5b', tmpDir));
    expect(fsyncSpy).toHaveBeenCalledTimes(1);
    expect(renameSpy).toHaveBeenCalledTimes(1);

    const files = fs.readdirSync(getRunDir('run-atomic-5b', tmpDir));
    expect(files).toEqual(['state.json']);

    const loaded = loadRunState('run-atomic-5b', tmpDir);
    expect(loaded?.runId).toBe('run-atomic-5b');
    expect(loaded?.species['tyrannosaurus-rex']?.verifiedSourceDigest).toBeNull();
    expect(loaded?.species['tyrannosaurus-rex']?.localizedBundleDigest).toBeNull();
  });

  it('resumes after crash with 0 duplicate stage calls when dual digests match', async () => {
    const counts = new Map<string, number>();

    const engine = new OrchestratorEngine(async (ctx) => {
      const key = `${ctx.speciesSlug}:${ctx.stage}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: 'sha-verified-v1',
        localizedBundleDigest: 'sha-localized-v1',
      });
    });

    const first = await engine.run({
      runId: 'run-crash-resume',
      maxConcurrency: 1,
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
        { speciesSlug: 'triceratops-horridus', targetSnapshotId: 'maastrichtian-70ma' },
      ],
      simulateInterruptAfterStage: {
        speciesSlug: 'tyrannosaurus-rex',
        stage: 'localize_es',
      },
    });

    expect(first.status).toBe('interrupted');
    expect(
      first.state.species['tyrannosaurus-rex']?.completedStages
    ).toEqual(['ingest', 'synthesize', 'provenance_check', 'verify', 'localize_es']);
    expect(first.state.species['tyrannosaurus-rex']?.verifiedSourceDigest).toBe(
      'sha-verified-v1'
    );
    expect(first.state.species['tyrannosaurus-rex']?.localizedBundleDigest).toBe(
      'sha-localized-v1'
    );

    const resumed = await engine.run({
      runId: 'run-crash-resume',
      resume: true,
      maxConcurrency: 2,
      runsDir: tmpDir,
    });

    expect(resumed.status).toBe('completed');
    for (const slug of ['tyrannosaurus-rex', 'triceratops-horridus']) {
      for (const stage of [
        'ingest',
        'synthesize',
        'provenance_check',
        'verify',
        'localize_es',
        'integrate',
      ]) {
        expect(counts.get(`${slug}:${stage}`)).toBe(1);
      }
      expect(resumed.state.species[slug]?.workItem.status).toBe('integrated');
    }
  });

  it('invalidates localizedBundleDigest and downstream stages on revise and blocks after maxRevisions', async () => {
    const executed: string[] = [];
    let verifyCalls = 0;

    const revisingEngine = new OrchestratorEngine(async (ctx) => {
      executed.push(ctx.stage);
      if (ctx.stage === 'synthesize') {
        return makeSuccessOutcome(ctx, { verifiedSourceDigest: 'digest-v1' });
      }
      if (ctx.stage === 'verify') {
        verifyCalls += 1;
        return makeSuccessOutcome(ctx, {
          verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v1',
          verdict: verifyCalls === 1 ? 'needs_revision' : 'pass',
        });
      }
      if (ctx.stage === 'revise') {
        return makeSuccessOutcome(ctx, { verifiedSourceDigest: 'digest-v2' });
      }
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v2',
        localizedBundleDigest: `loc-${ctx.verifiedSourceDigest ?? 'digest-v2'}`,
      });
    });

    const reviseResult = await revisingEngine.run({
      runId: 'run-revise-ok',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'spinosaurus-aegyptiacus', targetSnapshotId: 'cenomanian-95ma' },
      ],
    });

    expect(reviseResult.status).toBe('completed');
    expect(executed).toEqual([
      'ingest',
      'synthesize',
      'provenance_check',
      'verify',
      'revise',
      'provenance_check',
      'verify',
      'localize_es',
      'integrate',
    ]);
    const rec = reviseResult.state.species['spinosaurus-aegyptiacus']!;
    expect(rec.revisionCount).toBe(1);
    expect(rec.verifiedSourceDigest).toBe('digest-v2');
    expect(rec.localizedBundleDigest).toBe('loc-digest-v2');

    // Now test dual-digest invalidation across crash-resume when verifiedSourceDigest changes.
    const resumeCounts = new Map<string, number>();
    const preLocalizeEngine = new OrchestratorEngine(async (ctx) => {
      resumeCounts.set(ctx.stage, (resumeCounts.get(ctx.stage) ?? 0) + 1);
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: 'digest-a',
        localizedBundleDigest: 'loc-a',
      });
    });

    await preLocalizeEngine.run({
      runId: 'run-digest-invalidate',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'velociraptor-mongoliensis', targetSnapshotId: 'maastrichtian-70ma' },
      ],
      simulateInterruptAfterStage: {
        speciesSlug: 'velociraptor-mongoliensis',
        stage: 'localize_es',
      },
    });

    // Simulate a revised source digest persisted to disk before resume.
    const loaded = loadRunState('run-digest-invalidate', tmpDir)!;
    loaded.species['velociraptor-mongoliensis']!.verifiedSourceDigest = 'digest-b';
    saveRunStateAtomic(loaded, tmpDir);

    const postInvalidateResume = await preLocalizeEngine.run({
      runId: 'run-digest-invalidate',
      resume: true,
      runsDir: tmpDir,
    });

    expect(postInvalidateResume.status).toBe('completed');
    expect(resumeCounts.get('ingest')).toBe(1);
    // verify and localize_es had stageDigests='digest-a', so changing verifiedSourceDigest to 'digest-b' invalidates them!
    expect(resumeCounts.get('localize_es')).toBe(2);
    expect(resumeCounts.get('integrate')).toBe(1);

    // Exhaust maxRevisions=2 -> blocked_verification_failed + failure-summary.json
    const alwaysReviseEngine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'verify') {
        return makeSuccessOutcome(ctx, { verdict: 'needs_revision' });
      }
      if (ctx.stage === 'revise') {
        return makeSuccessOutcome(ctx, {
          verifiedSourceDigest: `rev-${ctx.revisionCount}`,
        });
      }
      return makeSuccessOutcome(ctx);
    });

    const exhausted = await alwaysReviseEngine.run({
      runId: 'run-revise-exhausted',
      maxRevisions: 2,
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'metriacanthosaurus-parkeri', targetSnapshotId: 'oxfordian-160ma' },
      ],
    });

    expect(exhausted.status).toBe('blocked');
    expect(
      exhausted.state.species['metriacanthosaurus-parkeri']?.workItem.status
    ).toBe('blocked_verification_failed');
    expect(loadFailureSummary('run-revise-exhausted', tmpDir)?.entries[0]?.status).toBe(
      'blocked_verification_failed'
    );
  });

  it('runs runRevisionCycle on resume when interrupted after verify returned needs_revision and guards localize_es/integrate', async () => {
    const firstRunStages: string[] = [];
    let verifyCalls = 0;

    const firstEngine = new OrchestratorEngine(async (ctx) => {
      firstRunStages.push(ctx.stage);
      if (ctx.stage === 'synthesize') {
        return makeSuccessOutcome(ctx, { verifiedSourceDigest: 'digest-v1' });
      }
      if (ctx.stage === 'verify') {
        verifyCalls += 1;
        return makeSuccessOutcome(ctx, {
          verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v1',
          verdict: verifyCalls === 1 ? 'needs_revision' : 'pass',
        });
      }
      if (ctx.stage === 'revise') {
        return makeSuccessOutcome(ctx, { verifiedSourceDigest: 'digest-v2' });
      }
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v2',
        localizedBundleDigest: `loc-${ctx.verifiedSourceDigest ?? 'digest-v2'}`,
      });
    });

    const interruptedRun = await firstEngine.run({
      runId: 'run-interrupt-after-needs-revision',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
      simulateInterruptAfterStage: {
        speciesSlug: 'tyrannosaurus-rex',
        stage: 'verify',
      },
    });

    expect(interruptedRun.status).toBe('interrupted');
    expect(firstRunStages).toEqual([
      'ingest',
      'synthesize',
      'provenance_check',
      'verify',
    ]);
    expect(interruptedRun.state.species['tyrannosaurus-rex']?.workItem).toMatchObject({
      status: 'verified',
      verdict: 'needs_revision',
    });

    const resumedStages: string[] = [];
    const resumeEngine = new OrchestratorEngine(async (ctx) => {
      resumedStages.push(ctx.stage);
      if (ctx.stage === 'verify') {
        verifyCalls += 1;
        return makeSuccessOutcome(ctx, {
          verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v2',
          verdict: 'pass',
        });
      }
      if (ctx.stage === 'revise') {
        return makeSuccessOutcome(ctx, { verifiedSourceDigest: 'digest-v2' });
      }
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v2',
        localizedBundleDigest: `loc-${ctx.verifiedSourceDigest ?? 'digest-v2'}`,
      });
    });

    const resumed = await resumeEngine.run({
      runId: 'run-interrupt-after-needs-revision',
      resume: true,
      runsDir: tmpDir,
    });

    expect(resumed.status).toBe('completed');
    // Must NOT skip straight to localize_es: must run revise -> provenance_check -> verify -> localize_es -> integrate
    expect(resumedStages).toEqual([
      'revise',
      'provenance_check',
      'verify',
      'localize_es',
      'integrate',
    ]);
    expect(resumed.state.species['tyrannosaurus-rex']?.revisionCount).toBe(1);
    expect(resumed.state.species['tyrannosaurus-rex']?.workItem.status).toBe('integrated');

    // Also verify revisionCount is NOT pre-incremented if revise fails
    const failedReviseEngine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'verify') {
        return makeSuccessOutcome(ctx, { verdict: 'needs_revision' });
      }
      if (ctx.stage === 'revise') {
        return {
          ok: false,
          failureKind: 'schema_error',
          nextState: {
            status: 'failed',
            speciesSlug: ctx.speciesSlug,
            failedStage: 'revise',
            errorCode: 'SCHEMA_ERROR',
            message: 'Revise output failed schema validation.',
            retryCount: 0,
            ownerInterventionRequired: false,
            updatedAt: new Date().toISOString(),
          },
        };
      }
      return makeSuccessOutcome(ctx);
    });

    const failedRevise = await failedReviseEngine.run({
      runId: 'run-revise-failed-count',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    expect(failedRevise.status).toBe('partial_failure');
    expect(failedRevise.state.species['tyrannosaurus-rex']?.revisionCount).toBe(0);

    // Guard check: localize_es refuses to run without passing verification verdict
    const unverifiedState = createInitialRunState({
      runId: 'run-guard-localize',
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    unverifiedState.species['tyrannosaurus-rex']!.workItem = {
      status: 'verified',
      speciesSlug: 'tyrannosaurus-rex',
      targetSnapshotId: 'maastrichtian-70ma',
      verificationReportPath: '/tmp/verify.json',
      verdict: 'needs_revision',
      revisionCount: 0,
      verifiedSourceDigest: 'digest-v1',
      updatedAt: new Date().toISOString(),
    };
    saveRunStateAtomic(unverifiedState, tmpDir);

    let localizeCalled = false;
    const guardEngine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'localize_es' || ctx.stage === 'integrate') {
        localizeCalled = true;
      }
      return makeSuccessOutcome(ctx);
    });

    const guarded = await guardEngine.run({
      runId: 'run-guard-localize',
      resume: true,
      stages: ['localize_es', 'integrate'],
      runsDir: tmpDir,
    });
    expect(localizeCalled).toBe(false);
    expect(guarded.status).toBe('blocked');
    expect(guarded.state.species['tyrannosaurus-rex']?.workItem.status).toBe(
      'blocked_verification_failed'
    );
  });

  it('enforces all 4 strict pass_with_caveats eligibility rules via evaluateCaveatsEligibility', () => {
    const baseReport: VerificationReport = {
      speciesSlug: 'spinosaurus-aegyptiacus',
      targetSnapshotId: 'cenomanian-95ma',
      verdict: 'pass_with_caveats',
      snapshotCompatible: true,
      geoCompatible: true,
      sourceAccess: [
        {
          sourceId: 'ibrahim-2014',
          url: 'https://doi.org/10.1126/science.1258750',
          accessStatus: 'open_access',
          retrievedContentLevel: 'full_text',
          inspected: true,
          note: null,
        },
        {
          sourceId: 'paywalled-1996',
          url: 'https://example.org/paywalled',
          accessStatus: 'paywalled',
          retrievedContentLevel: 'metadata_only',
          inspected: false,
          note: 'Paywall prevented full text verification.',
        },
      ],
      inspectedSourceIds: ['ibrahim-2014'],
      claimChecks: [
        {
          claimPath: 'story.chapters[0].claims[0]',
          verificationStatus: 'verified_supported',
          currentEvidenceLevel: 'observed',
          recommendedEvidenceLevel: 'observed',
          inspectedSourceIds: ['ibrahim-2014'],
          notes: 'Verified against Ibrahim et al. 2014.',
        },
        {
          claimPath: 'story.chapters[1].claims[0]',
          verificationStatus: 'source_inaccessible',
          currentEvidenceLevel: 'uncertain',
          recommendedEvidenceLevel: 'uncertain',
          inspectedSourceIds: ['paywalled-1996'],
          notes: 'Source paywalled; claim remains marked uncertain.',
        },
      ],
      followUpRequests: null,
      blockingIssues: [],
      recommendations: ['Keep aquatic locomotion caveat explicit.'],
    };

    const validProvenance: ProvenanceSummary = {
      passed: true,
      totalCitations: 2,
      groundedCitations: 2,
      ungroundedCitations: 0,
      coordinateErrors: 0,
      snapshotCompatible: true,
      geoCompatible: true,
    };

    const passing = evaluateCaveatsEligibility(baseReport, validProvenance);
    expect(passing.eligible).toBe(true);
    expect(passing.effectiveVerdict).toBe('pass_with_caveats');
    expect(passing.rules.every((r) => r.passed)).toBe(true);

    // Rule 1 violation: overstated certainty
    const overstated = structuredClone(baseReport);
    overstated.claimChecks[0]!.verificationStatus = 'overstated_certainty';
    const r1 = evaluateCaveatsEligibility(overstated, validProvenance);
    expect(r1.eligible).toBe(false);
    expect(r1.rules[0].passed).toBe(false);
    expect(r1.effectiveVerdict).toBe('needs_revision');

    // Rule 2 violation: zero accessible inspected sources
    const noInspected = structuredClone(baseReport);
    noInspected.inspectedSourceIds = [];
    const r2 = evaluateCaveatsEligibility(noInspected, validProvenance);
    expect(r2.eligible).toBe(false);
    expect(r2.rules[1].passed).toBe(false);

    // Rule 3 violation: source_inaccessible claim still labeled 'observed'
    const unhedged = structuredClone(baseReport);
    unhedged.claimChecks[1]!.currentEvidenceLevel = 'observed';
    const r3 = evaluateCaveatsEligibility(unhedged, validProvenance);
    expect(r3.eligible).toBe(false);
    expect(r3.rules[2].passed).toBe(false);

    // Rule 4 violation: provenance integrity failure (ungrounded citation)
    const r4 = evaluateCaveatsEligibility(baseReport, {
      ...validProvenance,
      passed: false,
      groundedCitations: 1,
      ungroundedCitations: 1,
    });
    expect(r4.eligible).toBe(false);
    expect(r4.rules[3].passed).toBe(false);
    expect(r4.effectiveVerdict).toBe('fail');

    // Partial claim-check coverage (1 of 3 expected claims) must be rejected
    const partialCoverageReport = structuredClone(baseReport);
    partialCoverageReport.claimChecks = [baseReport.claimChecks[0]!];
    const partialByCount = evaluateCaveatsEligibility(partialCoverageReport, {
      ...validProvenance,
      expectedClaimCount: 3,
    });
    expect(partialByCount.eligible).toBe(false);
    expect(partialByCount.rules[0].passed).toBe(false);
    expect(partialByCount.effectiveVerdict).toBe('needs_revision');

    const partialByPaths = evaluateCaveatsEligibility(partialCoverageReport, {
      ...validProvenance,
      expectedClaimPaths: [
        'story.chapters[0].claims[0]',
        'story.chapters[1].claims[0]',
        'story.chapters[2].claims[0]',
      ],
    });
    expect(partialByPaths.eligible).toBe(false);
    expect(partialByPaths.rules[0].passed).toBe(false);

    // Media licenseErrors > 0 must be rejected
    const licenseFailed = evaluateCaveatsEligibility(baseReport, {
      ...validProvenance,
      licenseErrors: 1,
    });
    expect(licenseFailed.eligible).toBe(false);
    expect(licenseFailed.rules[3].passed).toBe(false);

    // Abstract-only retrieved content still satisfies minimum_inspected_accessible_sources
    const abstractReport = structuredClone(baseReport);
    abstractReport.sourceAccess[0]!.retrievedContentLevel = 'abstract';
    const abstractPassing = evaluateCaveatsEligibility(abstractReport, validProvenance);
    expect(abstractPassing.eligible).toBe(true);
    expect(abstractPassing.rules[1].passed).toBe(true);
  });

  it('enforces BudgetTracker caps, appends telemetry.jsonl, retries transient_transport once, and halts on auth_error / blocked_budget_exhausted with failure-summary.json', async () => {
    const telemetryPath = path.join(tmpDir, 'telemetry.jsonl');
    const tracker = new BudgetTracker({
      maxCalls: 3,
      maxTokens: 1_000,
      telemetryPath,
    });

    expect(tracker.canInvoke()).toEqual({ allowed: true });

    const call1 = tracker.recordCall({
      runId: 'run-budget',
      stage: 'ingest',
      role: 'research',
      speciesSlug: 'tyrannosaurus-rex',
      provider: 'codex',
      model: 'gpt-6-luna',
      reasoningEffort: 'high',
      isolationMode: 'external_tmpdir',
      durationMs: 100,
      inputTokens: 400,
      outputTokens: 200,
      cachedTokens: 0,
      totalTokens: 600,
      quotaSignal: { remainingPct: null, rateLimited: false },
      measurementSource: 'measured',
      exitCode: 0,
      schemaValid: true,
      configUnchanged: true,
      ownerInterventionRequired: false,
    });
    expect(call1.budgetStatus).toEqual({ allowed: true });

    const call2 = tracker.recordCall({
      runId: 'run-budget',
      stage: 'synthesize',
      role: 'research',
      speciesSlug: 'tyrannosaurus-rex',
      provider: 'codex',
      model: 'gpt-6-luna',
      reasoningEffort: 'high',
      isolationMode: 'external_tmpdir',
      durationMs: 120,
      inputTokens: 300,
      outputTokens: 150,
      cachedTokens: 0,
      totalTokens: 450,
      quotaSignal: { remainingPct: null, rateLimited: false },
      measurementSource: 'measured',
      exitCode: 0,
      schemaValid: true,
      configUnchanged: true,
      ownerInterventionRequired: false,
    });
    expect(call2.budgetStatus).toMatchObject({
      allowed: false,
      status: 'blocked_budget_exhausted',
      code: 'TOKEN_CAP_REACHED',
    });

    const limited = new BudgetTracker({ maxCalls: 1, telemetryPath: path.join(tmpDir, 'limited.jsonl') });
    expect(limited.recordCall({
      ...call2.entry, quotaSignal: { remainingPct: 0, rateLimited: true },
    }).budgetStatus).toMatchObject({ status: 'blocked_rate_limit', code: 'RATE_LIMITED' });
    expect(new BudgetTracker({ maxCalls: 1, initialCalls: 1 }).canInvoke()).toMatchObject({
      status: 'blocked_budget_exhausted', code: 'CALL_CAP_REACHED',
    });

    const lines = fs.readFileSync(telemetryPath, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]!).totalTokens).toBe(600);

    // Orchestrator halted immediately by BudgetTracker cap -> blocked_budget_exhausted + failure-summary.json
    let stagesAttemptedAfterCap = 0;
    const capEngine = new OrchestratorEngine(async (ctx) => {
      stagesAttemptedAfterCap += 1;
      return makeSuccessOutcome(ctx);
    });
    const capBlocked = await capEngine.run({
      runId: 'run-budget-halted',
      runsDir: tmpDir,
      budgetTracker: tracker,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    expect(stagesAttemptedAfterCap).toBe(0);
    expect(capBlocked.status).toBe('blocked');
    expect(capBlocked.state.species['tyrannosaurus-rex']?.workItem.status).toBe(
      'blocked_budget_exhausted'
    );
    expect(
      fs.existsSync(getFailureSummaryPath('run-budget-halted', tmpDir))
    ).toBe(true);

    // A verifier can finish a saved round without invoking another worker.
    const resumedStages: string[] = [];
    const resumed = await new OrchestratorEngine(async (ctx) => {
      resumedStages.push(ctx.stage);
      return makeSuccessOutcome(ctx);
    }).run({
      runId: 'run-budget-checkpoint',
      runsDir: tmpDir,
      budgetTracker: tracker,
      verifyChecksBudgetPerCall: true,
      stages: ['verify', 'localize_es'],
      items: [{ speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' }],
    });
    expect(resumedStages).toEqual(['verify']);
    expect(resumed.state.species['tyrannosaurus-rex']?.workItem).toMatchObject({
      status: 'blocked_budget_exhausted', blockedStage: 'localize_es',
    });

    // Retry transient_transport once in engine, then succeed
    let synthesizeAttempts = 0;
    const retryEngine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'synthesize') {
        synthesizeAttempts += 1;
        if (synthesizeAttempts === 1) {
          return {
            ok: false,
            failureKind: 'transient_transport',
            nextState: {
              status: 'failed',
              speciesSlug: ctx.speciesSlug,
              failedStage: 'synthesize',
              errorCode: 'ECONNRESET',
              message: 'Socket hang up',
              retryCount: 0,
              ownerInterventionRequired: false,
              updatedAt: new Date().toISOString(),
            },
          };
        }
      }
      return makeSuccessOutcome(ctx);
    });

    const retryResult = await retryEngine.run({
      runId: 'run-transient-retry',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    expect(retryResult.status).toBe('completed');
    expect(synthesizeAttempts).toBe(2);

    // Halt immediately on auth_error (ownerInterventionRequired: true) with 0 retries
    let authAttempts = 0;
    let secondSpeciesRan = false;
    const authEngine = new OrchestratorEngine(async (ctx) => {
      if (ctx.speciesSlug === 'triceratops-horridus') {
        secondSpeciesRan = true;
      }
      if (ctx.stage === 'synthesize') {
        authAttempts += 1;
        return {
          ok: false,
          failureKind: 'auth_error',
          ownerInterventionRequired: true,
          nextState: {
            status: 'failed',
            speciesSlug: ctx.speciesSlug,
            failedStage: 'synthesize',
            errorCode: 'AUTH_ERROR',
            message: '401 Unauthorized',
            retryCount: 0,
            ownerInterventionRequired: true,
            updatedAt: new Date().toISOString(),
          },
        };
      }
      return makeSuccessOutcome(ctx);
    });

    const authHalted = await authEngine.run({
      runId: 'run-auth-halt',
      maxConcurrency: 1,
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
        { speciesSlug: 'triceratops-horridus', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    expect(authAttempts).toBe(1);
    expect(secondSpeciesRan).toBe(false);
    expect(authHalted.status).toBe('blocked');
    expect(authHalted.state.ownerInterventionRequired).toBe(true);
    const authSummary = loadFailureSummary('run-auth-halt', tmpDir);
    expect(authSummary?.ownerInterventionRequired).toBe(true);
    expect(authSummary?.entries[0]?.status).toBe('failed');
  });

  it('enforces hard provenance gating with 0 verify calls before revise and blocks at maxRevisions', async () => {
    let verifyCalls = 0;
    let reviseCalls = 0;
    const executed: string[] = [];

    const gatedEngine = new OrchestratorEngine(async (ctx) => {
      executed.push(`${ctx.stage}:rev${ctx.revisionCount}`);
      if (ctx.stage === 'provenance_check') {
        return {
          ok: false,
          requiresRevision: true,
          verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v0',
          nextState: {
            status: 'provenance_checked',
            speciesSlug: ctx.speciesSlug,
            targetSnapshotId: ctx.targetSnapshotId,
            draftPath: 'draft.json',
            provenanceReportPath: 'provenance-report.json',
            verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v0',
            updatedAt: new Date().toISOString(),
          },
        };
      }
      if (ctx.stage === 'revise') {
        reviseCalls += 1;
        return makeSuccessOutcome(ctx, {
          verifiedSourceDigest: `digest-rev-${reviseCalls}`,
        });
      }
      if (ctx.stage === 'verify') {
        verifyCalls += 1;
      }
      return makeSuccessOutcome(ctx);
    });

    const blocked = await gatedEngine.run({
      runId: 'run-provenance-gate-block',
      runsDir: tmpDir,
      maxRevisions: 1,
      items: [
        { speciesSlug: 'ankylosaurus-magniventris', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });

    expect(verifyCalls).toBe(0);
    expect(reviseCalls).toBe(1);
    expect(executed).toEqual([
      'ingest:rev0',
      'synthesize:rev0',
      'provenance_check:rev0',
      'revise:rev0',
      'provenance_check:rev1',
    ]);
    expect(blocked.status).toBe('blocked');
    const rec = blocked.state.species['ankylosaurus-magniventris']!;
    expect(rec.workItem.status).toBe('blocked_verification_failed');
    expect(rec.revisionCount).toBe(1);
    expect(rec.completedStages).not.toContain('provenance_check');
  });

  it('persists followUpRoundsByRevision across interrupted/failed verify and passes priorFollowUpRoundsUsed on resume', async () => {
    const seenPriorRounds: number[] = [];
    let attempt = 0;

    const engine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'verify') {
        attempt += 1;
        seenPriorRounds.push(ctx.priorFollowUpRoundsUsed ?? -1);
        if (attempt === 1) {
          return {
            ok: false,
            failureKind: 'rate_limit',
            ownerInterventionRequired: true,
            followUpRoundsExecuted: 1,
            nextState: {
              status: 'blocked_rate_limit',
              speciesSlug: ctx.speciesSlug,
              blockedStage: 'verify',
              reason: 'Rate limited after follow-up round.',
              ownerInterventionRequired: true,
              updatedAt: new Date().toISOString(),
            },
          };
        }
        return makeSuccessOutcome(ctx, {
          verdict: 'pass',
          verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v0',
        });
      }
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v0',
        localizedBundleDigest: 'loc-v0',
      });
    });

    const first = await engine.run({
      runId: 'run-followup-persist',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'triceratops-horridus', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    expect(first.status).toBe('blocked');
    expect(first.state.species['triceratops-horridus']?.followUpRounds).toBe(1);
    expect(
      first.state.species['triceratops-horridus']?.followUpRoundsByRevision
    ).toEqual({ 0: 1 });

    // Clear blocked_rate_limit workItem like retryFailed does and resume
    first.state.species['triceratops-horridus']!.workItem = {
      status: 'provenance_checked',
      speciesSlug: 'triceratops-horridus',
      targetSnapshotId: 'maastrichtian-70ma',
      draftPath: 'draft.json',
      provenanceReportPath: 'provenance-report.json',
      verifiedSourceDigest: 'digest-v0',
      updatedAt: new Date().toISOString(),
    };
    const { saveRunStateAtomic } = await import(
      '../../../scripts/research/orchestrator/state'
    );
    saveRunStateAtomic(first.state, tmpDir);

    const resumed = await engine.run({
      runId: 'run-followup-persist',
      resume: true,
      runsDir: tmpDir,
    });
    expect(resumed.status).toBe('completed');
    expect(seenPriorRounds).toEqual([0, 1]);
  });

  it('resumes with --retry-failed after revise hits blocked_rate_limit following needs_revision', async () => {
    let verifyCount = 0;
    let reviseCount = 0;
    const resumedStages: string[] = [];
    let isResumed = false;

    const engine = new OrchestratorEngine(async (ctx) => {
      if (isResumed) {
        resumedStages.push(ctx.stage);
      }
      if (ctx.stage === 'verify') {
        verifyCount += 1;
        return makeSuccessOutcome(ctx, {
          verdict: verifyCount === 1 ? 'needs_revision' : 'pass',
          verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v0',
        });
      }
      if (ctx.stage === 'revise') {
        reviseCount += 1;
        if (reviseCount === 1) {
          return {
            ok: false,
            failureKind: 'rate_limit',
            ownerInterventionRequired: true,
            nextState: {
              status: 'blocked_rate_limit',
              speciesSlug: ctx.speciesSlug,
              blockedStage: 'revise',
              reason: 'Rate limited during revise.',
              ownerInterventionRequired: true,
              updatedAt: new Date().toISOString(),
            },
          };
        }
        return makeSuccessOutcome(ctx, {
          verifiedSourceDigest: 'digest-v1',
        });
      }
      return makeSuccessOutcome(ctx, {
        verifiedSourceDigest: ctx.verifiedSourceDigest ?? 'digest-v0',
        localizedBundleDigest: 'loc-v1',
      });
    });

    const first = await engine.run({
      runId: 'run-retry-revise-deadlock',
      runsDir: tmpDir,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });
    expect(first.status).toBe('blocked');
    expect(first.state.species['tyrannosaurus-rex']?.workItem.status).toBe(
      'blocked_rate_limit'
    );
    expect(first.state.species['tyrannosaurus-rex']?.verificationVerdict).toBe(
      'needs_revision'
    );

    // Simulate resume --retry-failed resetting workItem to pending
    first.state.species['tyrannosaurus-rex']!.workItem = {
      status: 'pending',
      speciesSlug: 'tyrannosaurus-rex',
      targetSnapshotId: 'maastrichtian-70ma',
      updatedAt: new Date().toISOString(),
    };
    first.state.ownerInterventionRequired = false;
    delete first.state.haltedReason;
    const { saveRunStateAtomic } = await import(
      '../../../scripts/research/orchestrator/state'
    );
    saveRunStateAtomic(first.state, tmpDir);

    isResumed = true;
    const resumed = await engine.run({
      runId: 'run-retry-revise-deadlock',
      resume: true,
      runsDir: tmpDir,
    });
    expect(resumed.status).toBe('completed');
    expect(resumed.state.species['tyrannosaurus-rex']?.workItem.status).toBe(
      'integrated'
    );
    expect(resumed.state.species['tyrannosaurus-rex']?.verificationVerdict).toBe(
      'pass'
    );
    expect(resumedStages).toEqual([
      'revise',
      'provenance_check',
      'verify',
      'localize_es',
      'integrate',
    ]);
  });

  it('persists final-call output and continues into zero-LLM integrate on exact call-budget exhaustion, while blocking subsequent LLM calls', async () => {
    const tracker = new BudgetTracker({
      maxCalls: 3,
      maxTokens: 100_000,
      telemetryPath: path.join(tmpDir, 'exact-call-telemetry.jsonl'),
    });
    const outputFile = path.join(tmpDir, 'localized-bundle.json');
    const makeCallTelemetry = (ctx: StageExecutionContext) => ({
      runId: ctx.runId,
      stage: ctx.stage,
      role: (ctx.stage === 'verify'
        ? 'verify'
        : ctx.stage === 'localize_es'
          ? 'localize'
          : 'research') as 'research' | 'verify' | 'localize',
      speciesSlug: ctx.speciesSlug,
      provider: 'codex' as const,
      model: 'gpt-6-luna',
      reasoningEffort: 'medium' as const,
      isolationMode: 'external_tmpdir' as const,
      durationMs: 10,
      inputTokens: 60,
      outputTokens: 40,
      cachedTokens: 0,
      totalTokens: 100,
      quotaSignal: { remainingPct: null, rateLimited: false },
      measurementSource: 'measured' as const,
      exitCode: 0,
      schemaValid: true,
      configUnchanged: true,
      ownerInterventionRequired: false,
    });

    const engine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'localize_es') {
        fs.writeFileSync(outputFile, JSON.stringify({ localized: true }), 'utf8');
      }
      const isLlmStage =
        ctx.stage === 'synthesize' ||
        ctx.stage === 'verify' ||
        ctx.stage === 'localize_es';
      return {
        ...makeSuccessOutcome(ctx, {
          verdict: 'pass',
          verifiedSourceDigest: 'digest-v1',
          localizedBundleDigest: 'loc-v1',
        }),
        ...(isLlmStage ? { telemetry: makeCallTelemetry(ctx) } : {}),
      };
    });

    const result = await engine.run({
      runId: 'run-exact-call-budget',
      runsDir: tmpDir,
      budgetTracker: tracker,
      maxConcurrency: 1,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
        { speciesSlug: 'triceratops-horridus', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });

    expect(fs.existsSync(outputFile)).toBe(true);
    expect(result.state.species['tyrannosaurus-rex']?.workItem.status).toBe('integrated');
    expect(result.state.species['tyrannosaurus-rex']?.localizedBundleDigest).toBe('loc-v1');
    expect(result.state.species['triceratops-horridus']?.workItem.status).toBe(
      'blocked_budget_exhausted'
    );
    expect(tracker.getUsage().calls).toBe(3);
  });

  it('persists final-call output and continues into zero-LLM integrate on exact token-budget exhaustion', async () => {
    const tracker = new BudgetTracker({
      maxCalls: 10,
      maxTokens: 300,
      telemetryPath: path.join(tmpDir, 'exact-token-telemetry.jsonl'),
    });
    const outputFile = path.join(tmpDir, 'token-localized-bundle.json');
    const makeCallTelemetry = (ctx: StageExecutionContext) => ({
      runId: ctx.runId,
      stage: ctx.stage,
      role: (ctx.stage === 'verify'
        ? 'verify'
        : ctx.stage === 'localize_es'
          ? 'localize'
          : 'research') as 'research' | 'verify' | 'localize',
      speciesSlug: ctx.speciesSlug,
      provider: 'codex' as const,
      model: 'gpt-6-luna',
      reasoningEffort: 'medium' as const,
      isolationMode: 'external_tmpdir' as const,
      durationMs: 10,
      inputTokens: 60,
      outputTokens: 40,
      cachedTokens: 0,
      totalTokens: 100,
      quotaSignal: { remainingPct: null, rateLimited: false },
      measurementSource: 'measured' as const,
      exitCode: 0,
      schemaValid: true,
      configUnchanged: true,
      ownerInterventionRequired: false,
    });

    const engine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'localize_es') {
        fs.writeFileSync(outputFile, JSON.stringify({ localized: true }), 'utf8');
      }
      const isLlmStage =
        ctx.stage === 'synthesize' ||
        ctx.stage === 'verify' ||
        ctx.stage === 'localize_es';
      return {
        ...makeSuccessOutcome(ctx, {
          verdict: 'pass',
          verifiedSourceDigest: 'digest-v1',
          localizedBundleDigest: 'loc-v1',
        }),
        ...(isLlmStage ? { telemetry: makeCallTelemetry(ctx) } : {}),
      };
    });

    const result = await engine.run({
      runId: 'run-exact-token-budget',
      runsDir: tmpDir,
      budgetTracker: tracker,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });

    expect(result.status).toBe('completed');
    expect(fs.existsSync(outputFile)).toBe(true);
    expect(result.state.species['tyrannosaurus-rex']?.workItem.status).toBe('integrated');
    expect(tracker.getUsage().tokens).toBe(300);
  });

  it('preserves real validation failure error when the final allowed call fails at the call budget cap', async () => {
    const tracker = new BudgetTracker({
      maxCalls: 3,
      maxTokens: 100_000,
      telemetryPath: path.join(tmpDir, 'failure-mask-telemetry.jsonl'),
    });
    const makeCallTelemetry = (ctx: StageExecutionContext) => ({
      runId: ctx.runId,
      stage: ctx.stage,
      role: (ctx.stage === 'verify'
        ? 'verify'
        : ctx.stage === 'localize_es'
          ? 'localize'
          : 'research') as 'research' | 'verify' | 'localize',
      speciesSlug: ctx.speciesSlug,
      provider: 'codex' as const,
      model: 'gpt-6-luna',
      reasoningEffort: 'medium' as const,
      isolationMode: 'external_tmpdir' as const,
      durationMs: 10,
      inputTokens: 60,
      outputTokens: 40,
      cachedTokens: 0,
      totalTokens: 100,
      quotaSignal: { remainingPct: null, rateLimited: false },
      measurementSource: 'measured' as const,
      exitCode: 0,
      schemaValid: true,
      configUnchanged: true,
      ownerInterventionRequired: false,
    });

    const engine = new OrchestratorEngine(async (ctx) => {
      if (ctx.stage === 'localize_es') {
        return {
          ok: false,
          failureKind: 'schema_error',
          ownerInterventionRequired: false,
          telemetry: makeCallTelemetry(ctx),
          nextState: {
            status: 'failed',
            speciesSlug: ctx.speciesSlug,
            failedStage: 'localize_es',
            errorCode: 'SCHEMA_ERROR',
            message: 'Localization semantic parity violation: missing Spanish field.',
            retryCount: 0,
            ownerInterventionRequired: false,
            updatedAt: new Date().toISOString(),
          },
        };
      }
      const isLlmStage = ctx.stage === 'synthesize' || ctx.stage === 'verify';
      return {
        ...makeSuccessOutcome(ctx, {
          verdict: 'pass',
          verifiedSourceDigest: 'digest-v1',
        }),
        ...(isLlmStage ? { telemetry: makeCallTelemetry(ctx) } : {}),
      };
    });

    const result = await engine.run({
      runId: 'run-failure-preservation',
      runsDir: tmpDir,
      budgetTracker: tracker,
      items: [
        { speciesSlug: 'tyrannosaurus-rex', targetSnapshotId: 'maastrichtian-70ma' },
      ],
    });

    expect(result.status).toBe('partial_failure');
    const wi = result.state.species['tyrannosaurus-rex']?.workItem;
    expect(wi?.status).toBe('failed');
    if (wi?.status === 'failed') {
      expect(wi.message).toContain('Localization semantic parity violation');
    }
    expect(tracker.getUsage().calls).toBe(3);
  });
});
