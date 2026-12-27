import type { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT_REGISTRY } from '../../../src/content/registry';
import { main as cliMain, parseCliArgs, runHealthCheck } from '../../../scripts/research/cli';
import type { HeadlessRunnerResult } from '../../../scripts/research/runners/types';
import type { ResearchDraft } from '../../../scripts/research/schemas/draft';
import {
  buildMediaAssetsForDraft,
  inspectRunStatus,
  resumeRun,
  runAddSpeciesWorkflow,
  runAuditExistingWorkflow,
  runBatchAddWorkflow,
  runInvestigatePaperWorkflow,
} from '../../../scripts/research/workflows/runner';
import { readCumulativeTelemetryUsage } from '../../../scripts/research/telemetry/budget';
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
    expect(sparse.promotions[0]?.registrySpeciesCount).toBe(
      CONTENT_REGISTRY.speciesSummaries.length + 1
    );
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

  it('enforces genus media safeguard in buildMediaAssetsForDraft', () => {
    const baseDossier = {
      speciesSlug: 'allosaurus-fragilis',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      ageRangeMa: [155, 145] as [number, number],
      ageStats: null,
      geoCompatibility: {
        status: 'compatible' as const,
        matchedCountries: ['US'],
        matchedFormations: ['Morrison Formation'],
        paleoWithinBounds: true,
        reason: 'Compatible.',
      },
      formations: ['Morrison Formation'],
      occurrenceLeads: [],
      specimenLeads: [
        {
          specimenId: 'usnm-4734',
          catalogNumber: 'USNM 4734',
          repository: 'USNM',
          locality: 'Garden Park',
          formation: 'Morrison Formation',
          ageRangeMa: [155, 145] as [number, number],
          coordinatesLonLat: [-105.2, 38.5] as [number, number],
          coordinateProvenance: {
            basis: 'pbdb_verified' as const,
            sourceUrl: 'https://paleobiodb.org/',
            note: 'PBDB',
          },
          sourceUrl: 'https://paleobiodb.org/',
          preservedMaterial: 'skeleton',
        },
      ],
      sources: [
        {
          id: 'src-1',
          title: 'Morrison Monograph',
          url: 'https://example.org/paper',
          oaStatus: 'open' as const,
          retrievedContentLevel: 'full_text' as const,
          pdfExtractionStatus: 'extracted_full_text' as const,
          accessStatus: 'open_access' as const,
          contentSha256: 'a'.repeat(64),
          extractedCharCount: 500,
          excerpt: 'Allosaurus fragilis Morrison Formation.',
        },
      ],
      mediaCandidates: [
        {
          id: 'species-hero',
          title: 'Allosaurus fragilis mount',
          url: 'https://commons.wikimedia.org/wiki/File:Allosaurus.jpg',
          sourceName: 'Wikimedia Commons',
          creator: 'Museum',
          license: 'CC BY 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
          kind: 'fossil_photo' as const,
          isConceptIllustration: false,
          taxonomicScope: 'species' as const,
          notes: null,
        },
        {
          id: 'genus-silhouette',
          title: 'Allosaurus silhouette',
          url: 'https://phylopic.org/images/allosaurus',
          sourceName: 'PhyloPic',
          creator: 'Artist',
          license: 'CC0 1.0',
          licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
          kind: 'silhouette' as const,
          isConceptIllustration: false,
          taxonomicScope: 'genus' as const,
          notes: null,
        },
      ],
    };

    const validDraft: ResearchDraft = {
      speciesSlug: 'allosaurus-fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      summary: {
        slug: 'allosaurus-fragilis',
        binomialName: 'Allosaurus fragilis',
        cladeLabel: { en: 'Allosauroidea' },
        regionSlugs: ['morrison-basin'],
        ageRangeMa: [155, 145],
        dietCategory: 'carnivore',
        heroMediaId: 'species-hero',
        silhouetteMediaId: 'genus-silhouette',
        hook: { en: 'Apex Morrison theropod.' },
        distinguishingFeature: { en: 'Distinctive brow horns.' },
        ecologicalSummary: { en: 'Large predator of Morrison floodplains.' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: { en: 'Morrison fossils.', es: 'Fósiles de Morrison.' },
          citations: [{ label: 'Morrison Monograph', url: 'https://example.org/paper' }],
        },
      },
      story: {
        speciesSlug: 'allosaurus-fragilis',
        subtitle: { en: 'Morrison apex predator' },
        overview: { en: 'Overview of Allosaurus fragilis.' },
        chapters: [
          {
            id: 'ch-1',
            kind: 'narrative',
            title: { en: 'Anatomy' },
            summary: { en: 'Summary' },
            body: { en: 'Detailed narrative.' },
            mediaId: 'genus-silhouette',
            claims: [
              {
                text: { en: 'Theropod anatomy.' },
                evidenceLevel: 'observed',
                verificationState: 'provisional',
                citations: [{ label: 'Morrison Monograph', url: 'https://example.org/paper' }],
              },
            ],
          },
        ],
      },
      specimens: [
        {
          id: 'usnm-4734',
          speciesSlug: 'allosaurus-fragilis',
          catalogNumber: 'USNM 4734',
          repository: 'USNM',
          localityLabel: { en: 'Garden Park' },
          formation: 'Morrison Formation',
          ageRangeMa: [155, 145] as [number, number],
          localityPrecision: 'verified_site',
          coordinatesLonLat: [-105.2, 38.5],
          mediaId: 'species-hero',
          preservedMaterial: { en: 'skeleton' },
          reconstructedNote: { en: 'Minor cranial reconstruction.' },
          revealsNote: { en: 'Reveals Morrison theropod anatomy.' },
          scientificEvaluation: {
            status: 'observed' as const,
            verificationState: 'provisional' as const,
            evidenceBasis: { en: 'PBDB', es: 'PBDB' },
            citations: [{ label: 'Morrison Monograph', url: 'https://example.org/paper' }],
          },
        },
      ],
      specimenCoordinateProvenance: [
        {
          specimenId: 'usnm-4734',
          coordinateProvenance: {
            basis: 'pbdb_verified' as const,
            sourceUrl: 'https://paleobiodb.org/',
            note: 'PBDB',
          },
        },
      ],
      citations: [{ label: 'Morrison Monograph', url: 'https://example.org/paper' }],
      doiCoverage: {
        totalCitations: 1,
        citationsWithDoi: 0,
        citationsWithNonDoiUrl: 1,
        coverageRatio: 0,
      },
    };

    const assets = buildMediaAssetsForDraft(validDraft, baseDossier);
    expect(assets.find((a) => a.id === 'species-hero')?.scientificEvaluation.status).toBe('observed');
    for (const kind of ['silhouette', 'skeletal_diagram', 'paleoart'] as const) {
      const [asset] = buildMediaAssetsForDraft(validDraft, {
        ...baseDossier,
        mediaCandidates: [
          { ...baseDossier.mediaCandidates[0]!, kind, isConceptIllustration: kind === 'paleoart' },
          baseDossier.mediaCandidates[1]!,
        ],
      });
      expect(asset).toMatchObject({
        id: 'species-hero',
        kind,
        scientificEvaluation: { status: 'model_reconstruction', verificationState: 'provisional' },
        legalRights: { license: 'CC BY 4.0' },
      });
    }
    const genusAsset = assets.find((a) => a.id === 'genus-silhouette')!;
    expect(genusAsset.scientificEvaluation.status).toBe('inferred');
    expect(genusAsset.caption?.en).toMatch(/genus-level representative/i);
    expect(genusAsset.scientificEvaluation.evidenceBasis.en).toMatch(/genus-level/i);

    const badHeroDraft = structuredClone(validDraft);
    badHeroDraft.summary.heroMediaId = 'genus-silhouette';
    expect(() => buildMediaAssetsForDraft(badHeroDraft, baseDossier)).toThrow(
      /heroMediaId/
    );

    const badSpecimenDraft = structuredClone(validDraft);
    badSpecimenDraft.specimens[0]!.mediaId = 'genus-silhouette';
    expect(() => buildMediaAssetsForDraft(badSpecimenDraft, baseDossier)).toThrow(
      /specimens\[0\]\.mediaId/
    );
  });

  it('preserves historical telemetry.jsonl usage across --extend-calls/--extend-tokens resume and rejects conflicting flags', async () => {
    const root = makeTempDir('evofera-wf-budget-extend-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const fetchImpl = createFixtureFetchImpl();

    const flakyRunner = new SimulatedPipelineRunner();

    // Override invoke for first synthesize call to return a failed HeadlessRunnerResult with token usage
    const origInvoke = flakyRunner.invoke.bind(flakyRunner);
    let firstSynthesize = true;
    flakyRunner.invoke = async (req) => {
      if (req.stage === 'synthesize' && firstSynthesize) {
        firstSynthesize = false;
        return {
          ok: false,
          failureKind: 'timeout',
          exitCode: null,
          stdout: '',
          stderr: 'timed out',
          rawStdout: '',
          rawStderr: '',
          durationMs: 120,
          inputTokens: 100,
          outputTokens: 50,
          cachedTokens: 0,
          totalTokens: 150,
          quotaSignal: { rateLimited: false, remainingPct: null },
          measurementSource: 'measured',
          configUnchanged: true,
          ownerInterventionRequired: false,
          error: 'Timed out after 120ms',
        };
      }
      return origInvoke(req);
    };

    const initial = await runAddSpeciesWorkflow({
      runId: 'budget-extend-run',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      maxCalls: 1,
      maxTokens: 1000,
      runner: flakyRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      useCache: false,
    });
    expect(initial.status).toBe('blocked');

    expect(initial.state.species['allosaurus-fragilis']?.workItem).toMatchObject({
      status: 'blocked_budget_exhausted',
      blockedStage: 'synthesize',
      reason: 'Call budget cap reached (1/1).',
    });
    const telemetryPath = path.join(runsRoot, 'budget-extend-run', 'telemetry.jsonl');
    const usageAfterFail = readCumulativeTelemetryUsage(telemetryPath);
    expect(usageAfterFail).toEqual({ calls: 1, tokens: 150 });

    // Conflicting --max-calls + --extend-calls is rejected via CLI
    let conflictStderr = '';
    const conflictCode = await cliMain(
      [
        'resume',
        '--run',
        'budget-extend-run',
        '--max-calls',
        '5',
        '--extend-calls',
        '3',
      ],
      {
        runsRoot,
        stderr: (t) => {
          conflictStderr += t;
        },
      }
    );
    expect(conflictCode).toBe(1);
    expect(conflictStderr).toMatch(/Cannot specify both --max-calls and --extend-calls/);

    // Resume via CLI with --retry-failed --extend-calls 5 --extend-tokens 50000
    let resumeStdout = '';
    let resumeStderr = '';
    const resumeCode = await cliMain(
      [
        'resume',
        '--run',
        'budget-extend-run',
        '--retry-failed',
        '--extend-calls',
        '5',
        '--extend-tokens',
        '50000',
        '--json',
      ],
      {
        runner: flakyRunner,
        fetchImpl,
        lookupImpl: publicDnsLookup,
        runsRoot,
        cacheRoot,
        bundlesDir,
        evidenceRoot,
        stdout: (t) => {
          resumeStdout += t;
        },
        stderr: (t) => {
          resumeStderr += t;
        },
      }
    );
    expect(resumeStderr).toBe('');
    expect(resumeCode).toBe(0);
    const resumedJson = JSON.parse(resumeStdout) as { status: string };
    expect(resumedJson.status).toBe('completed');

    const usageAfterResume = readCumulativeTelemetryUsage(telemetryPath);
    // 1 failed synthesize + 1 succeeded synthesize + 1 verify + 1 localize_es = 4 calls
    expect(usageAfterResume.calls).toBe(4);
    expect(usageAfterResume.tokens).toBeGreaterThan(150);

    const runConfig = JSON.parse(
      fs.readFileSync(path.join(runsRoot, 'budget-extend-run', 'run-config.json'), 'utf8')
    ) as {
      initialBudget?: { maxCalls: number; maxTokens: number };
      budget: { maxCalls: number; maxTokens: number };
      budgetExtensions?: Array<{
        extendCalls?: number;
        extendTokens?: number;
        historicalCalls: number;
        historicalTokens: number;
      }>;
    };
    expect(runConfig.initialBudget).toEqual({ maxCalls: 1, maxTokens: 1000 });
    expect(runConfig.budget).toEqual({ maxCalls: 6, maxTokens: 51000 });
    expect(runConfig.budgetExtensions).toHaveLength(1);
    expect(runConfig.budgetExtensions?.[0]?.historicalCalls).toBe(1);
    expect(runConfig.budgetExtensions?.[0]?.historicalTokens).toBe(150);
  });

  it('records telemetry on post-runner validation failure and skips truncated JSONL lines', async () => {
    const root = makeTempDir('evofera-wf-post-val-telemetry-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const fetchImpl = createFixtureFetchImpl();

    const badValidationRunner = new SimulatedPipelineRunner();
    const origInvoke = badValidationRunner.invoke.bind(badValidationRunner);
    badValidationRunner.invoke = async (req) => {
      const res = await origInvoke(req);
      if (req.stage === 'synthesize' && res.ok && res.parsedOutput) {
        const mutated = structuredClone(res.parsedOutput) as Record<string, unknown>;
        mutated.speciesSlug = 'wrong-species-slug';
        return {
          ...res,
          inputTokens: 120,
          outputTokens: 80,
          totalTokens: 200,
          parsedOutput: mutated,
        };
      }
      return res;
    };

    const res = await runAddSpeciesWorkflow({
      runId: 'post-val-telemetry-run',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      maxCalls: 5,
      maxTokens: 50000,
      runner: badValidationRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      useCache: false,
    });

    expect(res.status).toBe('partial_failure');
    const telemetryPath = path.join(runsRoot, 'post-val-telemetry-run', 'telemetry.jsonl');
    expect(readCumulativeTelemetryUsage(telemetryPath)).toEqual({
      calls: 1,
      tokens: 200,
    });

    // Defensive JSONL parse: truncated trailing line should be safely skipped
    fs.appendFileSync(telemetryPath, '{"runId":"truncated-crash-line', 'utf8');
    expect(readCumulativeTelemetryUsage(telemetryPath)).toEqual({
      calls: 1,
      tokens: 200,
    });
  });

  it.each(['none', 'retry', 'change-model'])('hands follow-up evidence to revise on %s', async (mode) => {
    const interrupt = mode !== 'none';
    const changeModel = mode === 'change-model';
    const root = makeTempDir('evofera-wf-followup-handoff-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const baseFetch = createFixtureFetchImpl();
    const followUpUrl = 'https://journal.example.org/followup-evidence';
    const followUpMarker = 'UNIQUE_FOLLOWUP_EVIDENCE_MARKER_98765';

    const fetchImpl: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === followUpUrl) {
        return new Response(
          `<html><body><p>${followUpMarker} Allosaurus Morrison evidence.</p></body></html>`,
          { status: 200, headers: { 'content-type': 'text/html' } }
        );
      }
      return baseFetch(input, init);
    };

    const runner = new SimulatedPipelineRunner();
    const origInvoke = runner.invoke.bind(runner);
    let verifyCalls = 0;
    const rounds: string[] = [];
    let revisePrompt = '';
    runner.invoke = async (req) => {
      if (req.stage === 'revise') {
        revisePrompt = req.prompt;
      }
      const res = await origInvoke(req);
      if (req.stage === 'verify' && res.ok && res.parsedOutput) {
        rounds.push(req.runId);
        if (interrupt && rounds.length === 2) {
          return { ...res, ok: false, failureKind: 'schema_error', error: 'Interrupted follow-up' };
        }
        verifyCalls += 1;
        if (verifyCalls === 1) {
          const parsed = structuredClone(res.parsedOutput) as Record<string, unknown>;
          parsed.verdict = 'needs_revision';
          parsed.followUpRequests = [
            {
              kind: 'fetch_url',
              target: followUpUrl,
              reason: 'Inspect follow-up Morrison journal paper.',
            },
          ];
          return { ...res, parsedOutput: parsed };
        }
        if (verifyCalls === 2) {
          const parsed = structuredClone(res.parsedOutput) as Record<string, unknown>;
          parsed.verdict = 'needs_revision';
          parsed.followUpRequests = null;
          parsed.blockingIssues = ['Revise based on follow-up evidence.'];
          return { ...res, parsedOutput: parsed };
        }
      }
      return res;
    };

    let res = await runAddSpeciesWorkflow({
      runId: 'followup-handoff-run',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      maxRevisions: 2,
      runner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      useCache: false,
    });

    if (interrupt) {
      expect(res.status).toBe('partial_failure');
      if (changeModel) {
        // First-write archives from an earlier attempt must not override fresh results.
        const dir = path.join(runsRoot, 'followup-handoff-run', 'artifacts', 'allosaurus-fragilis', 'revisions', 'rev-0');
        const cp = JSON.parse(fs.readFileSync(path.join(dir, 'verify-checkpoint.json'), 'utf8'));
        fs.writeFileSync(path.join(dir, 'verification-report.json'), JSON.stringify({
          ...cp.report, blockingIssues: ['STALE REPORT'],
        }));
        fs.copyFileSync(path.join(dir, 'provenance-evidence.json'), path.join(dir, 'verify-evidence.json'));
      }
      res = await resumeRun('followup-handoff-run', {
        ...(changeModel ? { modelOverrides: { verify: { model: 'different-verifier' } } } : {}),
        retryFailed: true, runner, fetchImpl, lookupImpl: publicDnsLookup,
        runsRoot, cacheRoot, bundlesDir, evidenceRoot, useCache: false,
      });
      expect(rounds[1]).toMatch(/round-1$/);
      expect(rounds[2]).toBe(changeModel ? rounds[0] : rounds[1]);
    }
    expect(res.status).toBe('completed');
    expect(res.state.species['allosaurus-fragilis']?.followUpRounds).toBe(1);
    const rev0Dir = path.join(
      runsRoot,
      'followup-handoff-run',
      'artifacts',
      'allosaurus-fragilis',
      'revisions',
      'rev-0'
    );
    const provEvidence = JSON.parse(
      fs.readFileSync(path.join(rev0Dir, 'provenance-evidence.json'), 'utf8')
    ) as { evidenceBlocks: Array<{ sourceId: string; excerpt?: string }> };
    const verifyEvidence = JSON.parse(
      fs.readFileSync(path.join(rev0Dir, 'verify-evidence.json'), 'utf8')
    ) as { evidenceBlocks: Array<{ sourceId: string; excerpt?: string }> };

    expect(
      provEvidence.evidenceBlocks.some((b) => JSON.stringify(b).includes(followUpMarker))
    ).toBe(false);
    expect(
      verifyEvidence.evidenceBlocks.some((b) => JSON.stringify(b).includes(followUpMarker))
    ).toBe(!changeModel);
    expect(revisePrompt).not.toContain('STALE REPORT');
    expect(revisePrompt).toContain('Revise based on follow-up evidence.');
    expect(revisePrompt).toContain(followUpMarker);
  });

  it('classifies map_layer as inferred in buildMediaAssetsForDraft and handles empty mediaAssets cleanly', async () => {
    const mapDossier = {
      speciesSlug: 'allosaurus-fragilis',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      ageRangeMa: [155, 145] as [number, number],
      ageStats: null,
      geoCompatibility: {
        status: 'compatible' as const,
        matchedCountries: ['US'],
        matchedFormations: ['Morrison Formation'],
        paleoWithinBounds: true,
        reason: 'Compatible.',
      },
      formations: ['Morrison Formation'],
      occurrenceLeads: [],
      specimenLeads: [],
      sources: [
        {
          id: 'src-1',
          title: 'Morrison Monograph',
          url: 'https://example.org/paper',
          oaStatus: 'open' as const,
          retrievedContentLevel: 'full_text' as const,
          pdfExtractionStatus: 'extracted_full_text' as const,
          accessStatus: 'open_access' as const,
          contentSha256: 'a'.repeat(64),
          extractedCharCount: 500,
          excerpt: 'Allosaurus fragilis Morrison Formation.',
        },
      ],
      mediaCandidates: [
        {
          id: 'range-map',
          title: 'Allosaurus distribution map',
          url: 'https://upload.wikimedia.org/allosaurus-map.png',
          sourceName: 'Wikimedia Commons',
          creator: 'Cartographer',
          license: 'CC BY 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
          kind: 'map_layer' as const,
          isConceptIllustration: false,
          taxonomicScope: 'species' as const,
          notes: 'https://commons.wikimedia.org/wiki/File:Allosaurus_distribution_map.png',
        },
      ],
    };

    const draftWithMap: ResearchDraft = {
      speciesSlug: 'allosaurus-fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      summary: {
        slug: 'allosaurus-fragilis',
        binomialName: 'Allosaurus fragilis',
        commonLabel: { en: 'Allosaurus fragilis' },
        cladeLabel: { en: 'Allosauridae' },
        dietCategory: 'carnivore',
        ageRangeMa: [155, 145],
        regionSlugs: ['morrison-basin'],
        hook: { en: 'Late Jurassic theropod.' },
        distinguishingFeature: { en: 'Lacrimal horns.' },
        ecologicalSummary: { en: 'Morrison predator.' },
        heroMediaId: 'range-map',
        scientificEvaluation: {
          status: 'inferred',
          verificationState: 'provisional',
          evidenceBasis: { en: 'Morrison literature.', es: 'Literatura de Morrison.' },
          citations: [{ label: 'Morrison Monograph', url: 'https://example.org/paper' }],
        },
      },
      story: {
        speciesSlug: 'allosaurus-fragilis',
        subtitle: { en: 'Morrison Basin evidence' },
        overview: { en: 'Overview.' },
        chapters: [],
      },
      specimens: [],
      specimenCoordinateProvenance: [],
      citations: [{ label: 'Morrison Monograph', url: 'https://example.org/paper' }],
      doiCoverage: { totalCitations: 1, citationsWithDoi: 0, citationsWithNonDoiUrl: 1, coverageRatio: 0 },
    };

    const mapAssets = buildMediaAssetsForDraft(draftWithMap, mapDossier);
    expect(mapAssets).toHaveLength(1);
    expect(mapAssets[0]).toMatchObject({
      id: 'range-map',
      kind: 'map_layer',
      scientificEvaluation: {
        status: 'inferred',
        verificationState: 'provisional',
      },
    });
    expect(mapAssets[0]!.scientificEvaluation.evidenceBasis.en).toContain('distribution/range map');

    // Run add_species end-to-end with heroMediaId: null and silhouetteMediaId: null (mediaAssets: [])
    const root = makeTempDir('evofera-wf-empty-media-');
    const runner = new SimulatedPipelineRunner();
    const origInvoke = runner.invoke.bind(runner);
    runner.invoke = async (req) => {
      const res = await origInvoke(req);
      if (req.stage === 'synthesize' && res.ok && res.parsedOutput) {
        const mutated = structuredClone(res.parsedOutput) as {
          summary: { heroMediaId: string | null; silhouetteMediaId: string | null };
          story: { chapters: Array<{ mediaId: string | null }> };
          specimens: Array<{ mediaId: string | null }>;
        };
        mutated.summary.heroMediaId = null;
        mutated.summary.silhouetteMediaId = null;
        mutated.story.chapters.forEach((c) => {
          c.mediaId = null;
        });
        mutated.specimens.forEach((s) => {
          s.mediaId = null;
        });
        return { ...res, parsedOutput: mutated };
      }
      return res;
    };

    const emptyMediaRun = await runAddSpeciesWorkflow({
      runId: 'run-empty-media',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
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

    expect(emptyMediaRun.status).toBe('completed');
    expect(emptyMediaRun.state.species['allosaurus-fragilis']?.workItem.status).toBe('integrated');
  });

  it('labels county/formation specimens as gazetteer_centroid and refreshes audit reports on resumeRun', async () => {
    const root = makeTempDir('evofera-audit-resume-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const auditDir = path.join(root, 'audits');
    const fetchImpl = createFixtureFetchImpl();

    const auditRunner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'verify') {
        return buildStrictVerificationForPrompt(req.prompt, 'needs_revision');
      }
      return undefined;
    });

    const interrupted = await runAuditExistingWorkflow({
      runId: 'audit-resume-quirks',
      species: 'tyrannosaurus-rex',
      applyFix: false,
      runner: auditRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      auditDir,
      useCache: false,
      simulateInterruptAfterStage: {
        speciesSlug: 'tyrannosaurus-rex',
        stage: 'provenance_check',
      },
    });
    expect(interrupted.status).toBe('interrupted');

    const draft = JSON.parse(
      fs.readFileSync(
        path.join(runsRoot, 'audit-resume-quirks', 'artifacts', 'tyrannosaurus-rex', 'draft.json'),
        'utf8'
      )
    ) as {
      specimenCoordinateProvenance: Array<{
        specimenId: string;
        coordinateProvenance: { basis: string; note: string | null };
      }>;
    };
    expect(draft.specimenCoordinateProvenance.length).toBeGreaterThan(0);
    for (const entry of draft.specimenCoordinateProvenance) {
      expect(entry.coordinateProvenance.basis).toBe('gazetteer_centroid');
      expect(entry.coordinateProvenance.note).toMatch(/centroid/i);
    }

    const resumed = await resumeRun('audit-resume-quirks', {
      runner: auditRunner,
      fetchImpl,
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      auditDir,
      useCache: false,
    });

    expect(resumed.status).toBe('completed');
    expect(resumed.auditMarkdownPath).toBeTruthy();
    expect(resumed.auditJsonPath).toBeTruthy();
    const md = fs.readFileSync(resumed.auditMarkdownPath!, 'utf8');
    expect(md).toContain('tyrannosaurus-rex');
    expect(md).toContain('needs_revision');
    const workItem = resumed.state.species['tyrannosaurus-rex']?.workItem;
    expect(workItem?.status).toBe('no_update_justified');
    if (workItem?.status === 'no_update_justified') {
      expect(workItem.reason).toContain('Audit completed read-only');
    }
  });
});
