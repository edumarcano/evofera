import type { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { main as cliMain, parseCliArgs, runHealthCheck } from '../../../scripts/research/cli';
import type { HeadlessRunnerResult } from '../../../scripts/research/runners/types';
import {
  inspectRunStatus,
  resumeRun,
  runAddSpeciesWorkflow,
  runAuditExistingWorkflow,
  runBatchAddWorkflow,
  runInvestigatePaperWorkflow,
} from '../../../scripts/research/workflows/runner';
import {
  buildStrictVerificationForPrompt,
  createFixtureFetchImpl,
  publicDnsLookup,
  SimulatedPipelineRunner,
} from './test-helpers';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Phase 5B Packet 5 & 6: Workflows & CLI Offline Suite', () => {
  it('runs add_species end-to-end (stage_only) and handles geo-blocks & sparse taxa', async () => {
    const root = makeTempDir('evofera-wf-add-');
    const runner = new SimulatedPipelineRunner();
    const fetchImpl = createFixtureFetchImpl();

    // 1. Happy path add_species -> stage_only
    const happy = await runAddSpeciesWorkflow({
      runId: 'run-add-happy',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      runner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      useCache: false,
    });

    expect(happy.state.species['allosaurus-fragilis']?.workItem).toMatchObject({
      status: 'integrated',
    });
    expect(happy.status).toBe('completed');
    expect(happy.promotions).toHaveLength(1);
    expect(happy.promotions[0]?.mode).toBe('stage_only');
    expect(fs.existsSync(path.join(root, 'bundles'))).toBe(false);

    // 2. Geo-block: snapshot mismatch (Velociraptor 75-71 Ma vs 68-66 Ma WNA)
    const beforeCalls = runner.requests.length;
    const snapMismatch = await runAddSpeciesWorkflow({
      runId: 'run-add-snap-mismatch',
      binomialName: 'Velociraptor mongoliensis',
      targetSnapshotId: 'maastrichtian-70ma',
      targetRegionSlug: 'western-north-america',
      runner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      useCache: false,
    });
    expect(snapMismatch.status).toBe('blocked');
    expect(snapMismatch.state.species['velociraptor-mongoliensis']?.workItem.status).toBe(
      'blocked_snapshot_mismatch'
    );
    expect(runner.requests.length).toBe(beforeCalls);

    // 3. Geo-block: region/country conflict (Giganotosaurus Argentina vs WNA)
    const geoMismatch = await runAddSpeciesWorkflow({
      runId: 'run-add-geo-mismatch',
      binomialName: 'Giganotosaurus carolinii',
      targetSnapshotId: 'maastrichtian-70ma',
      targetRegionSlug: 'western-north-america',
      runner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      useCache: false,
    });
    expect(geoMismatch.status).toBe('blocked');
    expect(geoMismatch.state.species['giganotosaurus-carolinii']?.workItem.status).toBe(
      'blocked_geo_incompatibility'
    );
    expect(runner.requests.length).toBe(beforeCalls);

    // 4. Sparse taxon (1 PBDB occurrence -> insufficient_evidence -> still synthesizes with specimens: [])
    const sparse = await runAddSpeciesWorkflow({
      runId: 'run-add-sparse',
      binomialName: 'Alioramus altai',
      targetSnapshotId: 'maastrichtian-70ma',
      targetRegionSlug: 'western-north-america',
      stageOnly: true,
      runner,
      fetchImpl: createFixtureFetchImpl({ sparseTaxon: true }),
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      useCache: false,
    });
    expect(sparse.status).toBe('completed');
    expect(sparse.promotions[0]?.registrySpeciesCount).toBe(8);
  });

  it('enforces bounded concurrency <= 2 and isolates blocked/failed taxa in batch_add', async () => {
    const root = makeTempDir('evofera-wf-batch-');
    const manifestPath = path.join(root, 'manifest.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        items: [
          {
            binomialName: 'Allosaurus fragilis',
            targetSnapshotId: 'late-jurassic-150ma',
            targetRegionSlug: 'morrison-basin',
          },
          {
            binomialName: 'Alioramus altai',
            targetSnapshotId: 'maastrichtian-70ma',
            targetRegionSlug: 'western-north-america',
          },
          {
            binomialName: 'Velociraptor mongoliensis',
            targetSnapshotId: 'maastrichtian-70ma',
            targetRegionSlug: 'western-north-america',
          },
        ],
      }),
      'utf8'
    );

    const runner = new SimulatedPipelineRunner();
    const res = await runBatchAddWorkflow({
      runId: 'run-batch-partial',
      manifestPath,
      maxConcurrency: 8,
      stageOnly: true,
      runner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      useCache: false,
    });

    expect(runner.maxActiveCount).toBeLessThanOrEqual(2);
    expect(res.status).toBe('blocked');
    expect(res.failureSummaryPath).toBeDefined();
    expect(res.state.species['allosaurus-fragilis']?.workItem.status).toBe('integrated');
    expect(res.state.species['alioramus-altai']?.workItem.status).toBe('integrated');
    expect(res.state.species['velociraptor-mongoliensis']?.workItem.status).toBe(
      'blocked_snapshot_mismatch'
    );
  });

  it('audits existing registry species (read-only vs --apply-fix) and investigates papers', async () => {
    const root = makeTempDir('evofera-wf-audit-');
    const fetchImpl = createFixtureFetchImpl();

    // 1. Read-only audit_existing with needs_revision finding -> stops without revise/localize/integrate
    const auditRunner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'verify') {
        return buildStrictVerificationForPrompt(req.prompt, 'needs_revision');
      }
      return undefined;
    });

    const readOnlyAudit = await runAuditExistingWorkflow({
      runId: 'audit-trex-readonly',
      species: 'tyrannosaurus-rex',
      applyFix: false,
      runner: auditRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      auditDir: path.join(root, 'audits'),
      useCache: false,
    });

    expect(readOnlyAudit.status).toBe('completed');
    expect(readOnlyAudit.promotions).toHaveLength(0);
    expect(fs.existsSync(readOnlyAudit.auditJsonPath!)).toBe(true);
    expect(fs.existsSync(readOnlyAudit.auditMarkdownPath!)).toBe(true);
    expect(auditRunner.requests.map((r) => r.stage)).toEqual(['verify']);

    // 1b. audit_existing with applyFix: true -> enters revise -> verify -> localize_es -> stage_only
    let auditVerifyCalls = 0;
    const fixAuditRunner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'verify') {
        auditVerifyCalls += 1;
        return buildStrictVerificationForPrompt(
          req.prompt,
          auditVerifyCalls === 1 ? 'needs_revision' : 'pass'
        );
      }
      return undefined;
    });
    const fixAudit = await runAuditExistingWorkflow({
      runId: 'audit-trex-apply-fix',
      species: 'tyrannosaurus-rex',
      applyFix: true,
      runner: fixAuditRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      auditDir: path.join(root, 'audits'),
      useCache: false,
    });
    expect(fixAudit.status).toBe('completed');
    expect(fixAudit.promotions).toHaveLength(1);
    expect(fixAudit.promotions[0]?.mode).toBe('stage_only');
    expect(fixAuditRunner.requests.map((r) => r.stage)).toEqual([
      'verify',
      'revise',
      'verify',
      'localize_es',
    ]);

    // 2. investigate_paper -> no_update_justified
    const noUpdateRes = await runInvestigatePaperWorkflow({
      runId: 'investigate-no-update',
      text: 'Minor commentary repeating established Hell Creek tyrannosaur observations.',
      speciesSlug: 'tyrannosaurus-rex',
      runner: new SimulatedPipelineRunner(),
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      auditDir: path.join(root, 'audits'),
    });
    expect(noUpdateRes.impactAssessment?.updateWarranted).toBe(false);
    expect(noUpdateRes.state.species['tyrannosaurus-rex']?.workItem.status).toBe(
      'no_update_justified'
    );
    expect(noUpdateRes.promotions).toHaveLength(0);

    // 3. investigate_paper with updateWarranted + applyUpdate -> revise -> verify -> localize_es -> stage_only
    const paperFile = path.join(root, 'new-paper.txt');
    fs.writeFileSync(
      paperFile,
      'New empirical Hell Creek specimen USNM 555000 measurements adjust Tyrannosaurus rex bite force range.',
      'utf8'
    );
    const updateRunner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'assess_impact') {
        return {
          updateWarranted: true,
          affectedSpeciesSlugs: ['tyrannosaurus-rex'],
          rationale: 'New specimen measurement refines bite-force evidence.',
          affectedChapters: ['bite-mechanics'],
          suggestedActions: ['Update bite-force claim in Tyrannosaurus rex story.'],
        };
      }
      return undefined;
    });

    const applyUpdateRes = await runInvestigatePaperWorkflow({
      runId: 'investigate-apply-update',
      filePath: paperFile,
      speciesSlug: 'tyrannosaurus-rex',
      applyUpdate: true,
      runner: updateRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      auditDir: path.join(root, 'audits'),
      useCache: false,
    });
    expect(applyUpdateRes.status).toBe('completed');
    expect(applyUpdateRes.impactAssessment?.updateWarranted).toBe(true);
    expect(applyUpdateRes.promotions).toHaveLength(1);
    expect(applyUpdateRes.promotions[0]?.mode).toBe('stage_only');
  });

  it('recovers failed stages via resumeRun (--retry-failed) with zero duplicate completed stages', async () => {
    const root = makeTempDir('evofera-wf-resume-');
    let failLocalizeOnce = true;
    const stageCounts = new Map<string, number>();

    const flakyRunner = new SimulatedPipelineRunner((req) => {
      stageCounts.set(req.stage, (stageCounts.get(req.stage) ?? 0) + 1);
      if (req.stage === 'localize_es' && failLocalizeOnce) {
        failLocalizeOnce = false;
        return {
          ok: false,
          failureKind: 'schema_error',
          exitCode: 1,
          durationMs: 5,
          rawStdout: '',
          rawStderr: 'Simulated localize failure',
          inputTokens: 100,
          outputTokens: 0,
          cachedTokens: 0,
          totalTokens: 100,
          quotaSignal: { remainingPct: null, rateLimited: false },
          measurementSource: 'measured',
          configUnchanged: true,
          ownerInterventionRequired: false,
          error: 'Simulated localize failure',
        } satisfies HeadlessRunnerResult;
      }
      return undefined;
    });

    const failedRun = await runAddSpeciesWorkflow({
      runId: 'run-retry-failed',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      runner: flakyRunner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      useCache: false,
    });

    expect(failedRun.status).toBe('partial_failure');
    expect(failedRun.state.species['allosaurus-fragilis']?.workItem.status).toBe('failed');

    const statusSummary = inspectRunStatus('run-retry-failed', {
      runsRoot: path.join(root, 'runs'),
    });
    expect(statusSummary.countsByStatus.failed).toBe(1);

    const resumed = await resumeRun('run-retry-failed', {
      retryFailed: true,
      runner: flakyRunner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      useCache: false,
    });

    expect(resumed.status).toBe('completed');
    expect(stageCounts.get('synthesize')).toBe(1);
    expect(stageCounts.get('verify')).toBe(1);
    expect(stageCounts.get('localize_es')).toBe(2);
    expect(resumed.promotions).toHaveLength(1);
  });

  it('parses CLI flags accurately and runs health + add commands via cli.ts', async () => {
    const parsed = parseCliArgs([
      'add',
      '--binomial',
      'Allosaurus fragilis',
      '--snapshot',
      'late-jurassic-150ma',
      '--region',
      'morrison-basin',
      '--source-url',
      'https://example.org/a',
      '--source-url=https://example.org/b',
      '--max-revisions',
      '2',
      '--strict-no-caveats',
      '--stage-only',
      '--json',
    ]);
    expect(parsed.command).toBe('add');
    expect(parsed.sourceUrls).toEqual(['https://example.org/a', 'https://example.org/b']);
    expect(parsed.strictNoCaveats).toBe(true);
    expect(parsed.stageOnly).toBe(true);
    expect(parsed.json).toBe(true);

    const health = await runHealthCheck({
      codexHealthCheck: async () => ({ ok: true, detail: 'mock codex 0.1.0' }),
    });
    expect(health.ok).toBe(true);
    expect(health.checks.strictSchemas.ok).toBe(true);
    expect(health.checks.contentRegistry.ok).toBe(true);

    const root = makeTempDir('evofera-cli-main-');
    let stdoutBuf = '';
    const exitCode = await cliMain(
      [
        'add',
        '--run',
        'cli-run-1',
        '--binomial',
        'Allosaurus fragilis',
        '--snapshot',
        'late-jurassic-150ma',
        '--region',
        'morrison-basin',
        '--stage-only',
        '--json',
      ],
      {
        runner: new SimulatedPipelineRunner(),
        fetchImpl: createFixtureFetchImpl(),
        lookupImpl: publicDnsLookup,
        runsRoot: path.join(root, 'runs'),
        cacheRoot: path.join(root, 'cache'),
        bundlesDir: path.join(root, 'bundles'),
        evidenceRoot: path.join(root, 'evidence'),
        stdout: (t) => {
          stdoutBuf += t;
        },
        stderr: () => {},
      }
    );

    expect(exitCode).toBe(0);
    const jsonOut = JSON.parse(stdoutBuf) as { status: string; runId: string };
    expect(jsonOut.runId).toBe('cli-run-1');
    expect(jsonOut.status).toBe('completed');
  });

  it('invokes process.execPath against non-.cmd next binary in cliMain integrate --verify-build', async () => {
    const root = makeTempDir('evofera-cli-verify-build-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const publicDir = path.join(root, 'public');

    const staged = await runAddSpeciesWorkflow({
      runId: 'cli-verify-build-run',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      publicDir,
      useCache: false,
    });
    expect(staged.status).toBe('completed');

    const spawnCalls: Array<{
      command: string;
      args: readonly string[];
      env: NodeJS.ProcessEnv | undefined;
    }> = [];
    const fakeSpawnSync = ((command: string, args: readonly string[], options?: { env?: NodeJS.ProcessEnv }) => {
      spawnCalls.push({ command, args, env: options?.env });
      return {
        pid: 1234,
        output: [null, '', ''],
        stdout: '',
        stderr: '',
        status: 0,
        signal: null,
      };
    }) as unknown as typeof spawnSync;

    let stdoutBuf = '';
    const exitCode = await cliMain(
      ['integrate', '--run', 'cli-verify-build-run', '--verify-build', '--json'],
      {
        runsRoot,
        bundlesDir,
        evidenceRoot,
        publicDir,
        spawnSyncFn: fakeSpawnSync,
        stdout: (t) => {
          stdoutBuf += t;
        },
        stderr: () => {},
      }
    );

    expect(exitCode).toBe(0);
    const out = JSON.parse(stdoutBuf) as {
      ok: boolean;
      buildVerification?: { ok: boolean; detail: string };
    };
    expect(out.ok).toBe(true);
    expect(out.buildVerification?.ok).toBe(true);
    expect(spawnCalls).toHaveLength(2);

    const tscCall = spawnCalls[0]!;
    expect(tscCall.command).toBe(process.execPath);
    expect(tscCall.command.toLowerCase().endsWith('.cmd')).toBe(false);
    expect(tscCall.args[1]).toBe(
      path.resolve(process.cwd(), 'node_modules/typescript/bin/tsc')
    );
    expect(tscCall.args[2]).toBe('--noEmit');

    const nextCall = spawnCalls[1]!;
    const expectedNextBin = path.resolve(process.cwd(), 'node_modules/next/dist/bin/next');
    expect(nextCall.command).toBe(process.execPath);
    expect(nextCall.command.toLowerCase().endsWith('.cmd')).toBe(false);
    expect(nextCall.args).toEqual([expectedNextBin, 'build']);
    expect(fs.existsSync(expectedNextBin)).toBe(true);
    expect(nextCall.env?.NODE_OPTIONS).toBeTruthy();
    expect(nextCall.env?.RAYON_NUM_THREADS).toBeTruthy();
  });

  it('preserves persistedConfig flags when cliMain resume omits boolean flags', async () => {
    const omittedParsed = parseCliArgs(['resume', '--run', 'r1', '--retry-failed']);
    expect(omittedParsed.strictNoCaveats).toBeUndefined();
    expect(omittedParsed.promote).toBeUndefined();
    expect(omittedParsed.stageOnly).toBeUndefined();
    expect(omittedParsed.allowUpdate).toBeUndefined();

    const root = makeTempDir('evofera-cli-preserve-flags-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');

    let failLocalizeOnce = true;
    const flakyRunner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'localize_es' && failLocalizeOnce) {
        failLocalizeOnce = false;
        return {
          ok: false,
          failureKind: 'schema_error',
          exitCode: 1,
          durationMs: 5,
          rawStdout: '',
          rawStderr: 'Simulated localize failure',
          inputTokens: 100,
          outputTokens: 0,
          cachedTokens: 0,
          totalTokens: 100,
          quotaSignal: { remainingPct: null, rateLimited: false },
          measurementSource: 'measured',
          configUnchanged: true,
          ownerInterventionRequired: false,
          error: 'Simulated localize failure',
        } satisfies HeadlessRunnerResult;
      }
      return undefined;
    });

    const addExit = await cliMain(
      [
        'add',
        '--run',
        'cli-preserve-flags-run',
        '--binomial',
        'Allosaurus fragilis',
        '--snapshot',
        'late-jurassic-150ma',
        '--region',
        'morrison-basin',
        '--stage-only',
        '--strict-no-caveats',
        '--json',
      ],
      {
        runner: flakyRunner,
        fetchImpl: createFixtureFetchImpl(),
        lookupImpl: publicDnsLookup,
        runsRoot,
        cacheRoot,
        bundlesDir,
        evidenceRoot,
        stdout: () => {},
        stderr: () => {},
      }
    );
    expect(addExit).toBe(1);

    let resumeStdout = '';
    const resumeExit = await cliMain(
      ['resume', '--run', 'cli-preserve-flags-run', '--retry-failed', '--json'],
      {
        runner: flakyRunner,
        fetchImpl: createFixtureFetchImpl(),
        lookupImpl: publicDnsLookup,
        runsRoot,
        cacheRoot,
        bundlesDir,
        evidenceRoot,
        stdout: (t) => {
          resumeStdout += t;
        },
        stderr: () => {},
      }
    );
    expect(resumeExit).toBe(0);

    const resumeOut = JSON.parse(resumeStdout) as {
      status: string;
      promotions: Array<{ mode: string }>;
    };
    expect(resumeOut.status).toBe('completed');
    expect(resumeOut.promotions).toHaveLength(1);
    expect(resumeOut.promotions[0]?.mode).toBe('stage_only');
    expect(fs.existsSync(bundlesDir)).toBe(false);

    const persistedConfig = JSON.parse(
      fs.readFileSync(path.join(runsRoot, 'cli-preserve-flags-run', 'run-config.json'), 'utf8')
    ) as {
      stageOnly: boolean;
      strictNoCaveats: boolean;
      promote: boolean;
      allowUpdate: boolean;
    };
    expect(persistedConfig.stageOnly).toBe(true);
    expect(persistedConfig.strictNoCaveats).toBe(true);
    expect(persistedConfig.promote).toBe(false);
    expect(persistedConfig.allowUpdate).toBe(false);
  });

  it('includes revise stage when resuming an interrupted investigate_paper --apply-update run', async () => {
    const root = makeTempDir('evofera-wf-investigate-resume-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const auditDir = path.join(root, 'audits');
    const paperFile = path.join(root, 'paper.txt');
    fs.writeFileSync(
      paperFile,
      'New empirical Hell Creek specimen USNM 555000 measurements refine Tyrannosaurus rex bite force.',
      'utf8'
    );

    const runner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'assess_impact') {
        return {
          updateWarranted: true,
          affectedSpeciesSlugs: ['tyrannosaurus-rex'],
          rationale: 'New specimen measurement refines bite-force evidence.',
          affectedChapters: ['bite-mechanics'],
          suggestedActions: ['Update bite-force claim in Tyrannosaurus rex story.'],
        };
      }
      return undefined;
    });

    const interrupted = await runInvestigatePaperWorkflow({
      runId: 'investigate-resume-revise',
      filePath: paperFile,
      speciesSlug: 'tyrannosaurus-rex',
      applyUpdate: true,
      runner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      auditDir,
      useCache: false,
      simulateInterruptAfterStage: {
        speciesSlug: 'tyrannosaurus-rex',
        stage: 'assess_impact',
      },
    });
    expect(interrupted.status).toBe('interrupted');

    const resumed = await resumeRun('investigate-resume-revise', {
      runner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      auditDir,
      useCache: false,
    });

    expect(resumed.status).toBe('completed');
    expect(resumed.executedStages.map((s) => s.stage)).toEqual([
      'revise',
      'provenance_check',
      'verify',
      'localize_es',
      'integrate',
    ]);
    expect(resumed.promotions).toHaveLength(1);
    expect(resumed.promotions[0]?.mode).toBe('stage_only');
  });
});
