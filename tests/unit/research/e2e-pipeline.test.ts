import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildContentRegistry } from '../../../src/content/registry';
import { SpeciesBundleSchema, type SpeciesBundle } from '../../../src/lib/schemas/science';
import { resumeRun, runAddSpeciesWorkflow } from '../../../scripts/research/workflows/runner';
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

describe('Phase 5B Packet 6: Offline E2E Pipeline & CLI Regression Matrix', () => {
  it('executes real Node 24 subprocess `node scripts/research/cli.mjs health --json`', () => {
    const cliEntry = path.resolve(process.cwd(), 'scripts', 'research', 'cli.mjs');
    const proc = spawnSync(process.execPath, [cliEntry, 'health', '--json'], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });

    expect(proc.status).toBe(0);
    const parsed = JSON.parse(proc.stdout) as {
      ok: boolean;
      checks: Record<string, { ok: boolean; detail: string }>;
    };
    expect(parsed.ok).toBe(true);
    expect(parsed.checks.node?.ok).toBe(true);
    expect(parsed.checks.strictSchemas?.ok).toBe(true);
    expect(parsed.checks.unpdf?.ok).toBe(true);
    expect(parsed.checks.contentRegistry?.ok).toBe(true);
  });

  it('exercises end-to-end add -> synthesize -> verify(followup) -> revise -> localize_es -> stage_only -> buildContentRegistry and crash-resume recovery', async () => {
    const root = makeTempDir('evofera-e2e-matrix-');
    const runsRoot = path.join(root, 'runs');
    const cacheRoot = path.join(root, 'cache');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');

    let verifyInvocation = 0;
    const stageCounts = new Map<string, number>();

    const matrixRunner = new SimulatedPipelineRunner((req) => {
      stageCounts.set(req.stage, (stageCounts.get(req.stage) ?? 0) + 1);
      if (req.stage === 'verify') {
        verifyInvocation += 1;
        // Round 0 of initial verify asks for 1 bounded follow-up request
        if (verifyInvocation === 1) {
          return buildStrictVerificationForPrompt(req.prompt, 'needs_revision', [
            {
              kind: 'check_doi',
              target: '10.1038/evofera-test-1',
              reason: 'Confirm independent Crossref/OpenAlex DOI resolution.',
            },
          ]);
        }
        // Round 1 of initial verify returns needs_revision -> triggers revise loop
        if (verifyInvocation === 2) {
          return buildStrictVerificationForPrompt(req.prompt, 'needs_revision', null);
        }
        // Post-revise verify returns pass_with_caveats
        return buildStrictVerificationForPrompt(req.prompt, 'pass_with_caveats', null);
      }
      return undefined;
    });

    // Phase 1: run follow-up verify -> revise -> post-revise verify -> localize_es and interrupt before integrate
    const interrupted = await runAddSpeciesWorkflow({
      runId: 'e2e-crash-resume',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      stageOnly: true,
      runner: matrixRunner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      useCache: false,
      simulateInterruptAfterStage: {
        speciesSlug: 'allosaurus-fragilis',
        stage: 'localize_es',
      },
    });

    expect(interrupted.status).toBe('interrupted');
    expect(interrupted.interruptedAtStage).toEqual({
      speciesSlug: 'allosaurus-fragilis',
      stage: 'localize_es',
    });

    // Phase 2: resumeRun completes stage_only integration with 0 duplicate stages
    const resumed = await resumeRun('e2e-crash-resume', {
      runner: matrixRunner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot,
      bundlesDir,
      evidenceRoot,
      useCache: false,
    });

    expect(resumed.status).toBe('completed');
    expect(resumed.executedStages.map((s) => s.stage)).toEqual([
      'integrate',
    ]);
    // synthesize=1, revise=1, verify=3 (round0 + followup + post-revise), localize_es=1
    expect(stageCounts.get('synthesize')).toBe(1);
    expect(stageCounts.get('revise')).toBe(1);
    expect(stageCounts.get('verify')).toBe(3);
    expect(stageCounts.get('localize_es')).toBe(1);

    expect(resumed.promotions).toHaveLength(1);
    const promo = resumed.promotions[0]!;
    expect(promo.mode).toBe('stage_only');

    const stagedBundle = SpeciesBundleSchema.parse(
      JSON.parse(fs.readFileSync(promo.bundlePath, 'utf8'))
    ) as SpeciesBundle;
    expect(stagedBundle.verificationVerdict).toBe('pass_with_caveats');
    expect(stagedBundle.locale).toBe('en+es');

    // Shadow validation with buildContentRegistry succeeds and replaces the matching species bundle cleanly
    const shadowRegistry = buildContentRegistry([stagedBundle]);
    expect(shadowRegistry.speciesSummaries).toHaveLength(7);
    expect(
      shadowRegistry.speciesSummaries.find((s) => s.slug === 'allosaurus-fragilis')
    ).toEqual(stagedBundle.summary);
  });
});
