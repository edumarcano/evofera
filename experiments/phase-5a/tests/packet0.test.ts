import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  invokeWithRetry,
  type HeadlessRunner,
  type HeadlessRunnerRequest,
  type HeadlessRunnerResult,
} from '../runners/types';
import {
  CandidateSpeciesBundleSchema,
  ResearchDraftSchema,
  SeedDossierSchema,
  VerificationReportSchema,
  exportJsonSchema,
} from '../schemas';
import { appendTelemetryRecord, checkBudgetBeforeInvoke } from '../telemetry';
import { createQuotaBudgetConfig, type WorkItemState } from '../types';
import {
  assertConfigUnchanged,
  cleanupWorkspace,
  createIsolatedWorkspace,
  getWorkspaceBaseDir,
  snapshotAuthConfigState,
} from '../workspace';

const tempDirsToCleanup: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirsToCleanup.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirsToCleanup.length > 0) {
    const dir = tempDirsToCleanup.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Phase 5A Packet 0 contracts', () => {
  it('exports all four Zod schemas via z.toJSONSchema() to JSON files', () => {
    const outDir = makeTempDir('evofera-p0-schemas-');
    const schemas = [
      ['seed-dossier.schema.json', SeedDossierSchema],
      ['research-draft.schema.json', ResearchDraftSchema],
      ['verification-report.schema.json', VerificationReportSchema],
      ['candidate-species-bundle.schema.json', CandidateSpeciesBundleSchema],
    ] as const;

    for (const [fileName, schema] of schemas) {
      const outPath = path.join(outDir, fileName);
      const exported = exportJsonSchema(schema, outPath);
      expect(exported.type).toBe('object');
      expect(exported.properties).toBeDefined();

      const diskParsed = JSON.parse(fs.readFileSync(outPath, 'utf8')) as Record<
        string,
        unknown
      >;
      expect(diskParsed.type).toBe('object');
      expect(z.toJSONSchema(schema)).toEqual(diskParsed);
    }
  });

  it('ResearchDraftSchema accepts persistent non-DOI HTTP(S) URLs alongside DOIs and tracks doiCoverage', () => {
    const baseDraft = {
      speciesSlug: 'albertosaurus-test',
      targetSnapshotId: 'maastrichtian-70ma',
      summary: {
        slug: 'albertosaurus-test',
        binomialName: 'Albertosaurus sarcophagus',
        cladeLabel: { en: 'Tyrannosauridae' },
        dietCategory: 'carnivore' as const,
        ageRangeMa: [71, 68] as [number, number],
        regionSlugs: ['horseshoe-canyon'],
        hook: { en: 'Apex theropod of the Horseshoe Canyon Formation.' },
        distinguishingFeature: { en: 'Lacrimal horns and slender hindlimbs.' },
        ecologicalSummary: { en: 'Top predator in coastal floodplain ecosystems.' },
        heroMediaId: 'albertosaurus-hero',
        scientificEvaluation: {
          status: 'observed' as const,
          verificationState: 'provisional' as const,
          evidenceBasis: { en: 'Museum catalog and peer-reviewed osteology.' },
          citations: [
            {
              label: 'RTMP Specimen Catalog',
              url: 'https://tyrrellmuseum.com/collections/specimen-example',
              year: 2024,
            },
          ],
        },
      },
      story: {
        speciesSlug: 'albertosaurus-test',
        subtitle: { en: 'Cretaceous floodplain predator' },
        overview: { en: 'Known from multiple bonebeds in Alberta.' },
        chapters: [
          {
            id: 'overview-chapter',
            kind: 'narrative' as const,
            title: { en: 'Overview' },
            summary: { en: 'Bonebed evidence.' },
            body: { en: 'Dry Island Buffalo Jump bonebed preserves multiple individuals.' },
            claims: [
              {
                text: { en: 'Multiple individuals are preserved in a single bonebed.' },
                evidenceLevel: 'observed' as const,
                verificationState: 'provisional' as const,
                citations: [
                  {
                    label: 'Currie 2000',
                    url: 'https://doi.org/10.1139/e00-001',
                    year: 2000,
                  },
                ],
              },
            ],
          },
        ],
      },
      specimens: [
        {
          id: 'tmp-81-10-1',
          catalogNumber: 'TMP 1981.010.0001',
          speciesSlug: 'albertosaurus-test',
          repository: 'Royal Tyrrell Museum of Palaeontology',
          localityLabel: { en: 'Red Deer River valley, Alberta' },
          formation: 'Horseshoe Canyon Formation',
          ageRangeMa: [71, 68] as [number, number],
          localityPrecision: 'formation' as const,
          coordinatesLonLat: [-112.79, 51.47] as [number, number],
          preservedMaterial: { en: 'Partial skull and postcrania' },
          reconstructedNote: { en: 'Missing distal tail.' },
          revealsNote: { en: 'Cranial proportions.' },
          scientificEvaluation: {
            status: 'observed' as const,
            verificationState: 'provisional' as const,
            evidenceBasis: { en: 'Repository specimen record.' },
            citations: [
              {
                label: 'RTMP Catalog',
                url: 'https://tyrrellmuseum.com/collections/tmp-81-10-1',
              },
            ],
          },
        },
      ],
      citations: [
        {
          label: 'RTMP Specimen Catalog (non-DOI persistent URL)',
          url: 'https://tyrrellmuseum.com/collections/tmp-81-10-1',
          year: 2024,
        },
        {
          label: 'Currie 2000 (DOI)',
          doi: '10.1139/e00-001',
          year: 2000,
        },
      ],
      doiCoverage: {
        totalCitations: 2,
        citationsWithDoi: 1,
        citationsWithNonDoiUrl: 1,
        coverageRatio: 0.5,
      },
    };

    const validResult = ResearchDraftSchema.safeParse(baseDraft);
    expect(validResult.success).toBe(true);

    const invalidCitationDraft = {
      ...baseDraft,
      citations: [{ label: 'Missing both URL and DOI', year: 2024 }],
    };
    const invalidResult = ResearchDraftSchema.safeParse(invalidCitationDraft);
    expect(invalidResult.success).toBe(false);
  });

  it('narrows WorkItemState discriminated union cleanly across lifecycle and blocked states', () => {
    const states: WorkItemState[] = [
      {
        status: 'pending',
        speciesSlug: 'albertosaurus-test',
        targetSnapshotId: 'maastrichtian-70ma',
        updatedAt: '2026-12-16T00:00:00Z',
      },
      {
        status: 'blocked_paywall',
        speciesSlug: 'albertosaurus-test',
        blockedStage: 'ingest',
        blockedUrls: ['https://example.org/paywalled.pdf'],
        reason: 'HTTP 403 paywall',
        updatedAt: '2026-12-16T00:01:00Z',
      },
      {
        status: 'blocked_snapshot_mismatch',
        speciesSlug: 'albertosaurus-test',
        expectedSnapshotId: 'maastrichtian-70ma',
        observedAgeRangeMa: [152, 148],
        reason: 'Observed age belongs to Late Jurassic 150 Ma snapshot',
        updatedAt: '2026-12-16T00:02:00Z',
      },
      {
        status: 'candidate_validated',
        speciesSlug: 'albertosaurus-test',
        targetSnapshotId: 'maastrichtian-70ma',
        bundlePath: '/tmp/bundle.json',
        validatedAt: '2026-12-16T00:03:00Z',
        updatedAt: '2026-12-16T00:03:00Z',
      },
    ];

    const blocked = states.find((s) => s.status === 'blocked_paywall');
    expect(blocked?.blockedUrls).toEqual(['https://example.org/paywalled.pdf']);

    const mismatch = states.find((s) => s.status === 'blocked_snapshot_mismatch');
    expect(mismatch?.observedAgeRangeMa).toEqual([152, 148]);
  });

  it('creates an isolated workspace outside .git and verifies config immutability', () => {
    const ws = createIsolatedWorkspace(`p0-test-${Date.now()}`);
    try {
      expect(fs.existsSync(ws.workdir)).toBe(true);
      const repoRoot = path.resolve(process.cwd());
      expect(path.resolve(ws.workdir).startsWith(repoRoot)).toBe(false);
      expect(fs.existsSync(path.join(ws.workdir, '.git'))).toBe(false);
    } finally {
      cleanupWorkspace(ws.workdir);
      expect(fs.existsSync(ws.workdir)).toBe(false);
    }

    const fakeHome = makeTempDir('evofera-p0-home-');
    const codexDir = path.join(fakeHome, '.codex');
    fs.mkdirSync(codexDir, { recursive: true });
    const configPath = path.join(codexDir, 'config.toml');
    fs.writeFileSync(configPath, 'model = "gpt-5"\n', 'utf8');

    const before = snapshotAuthConfigState(fakeHome);
    expect(() => assertConfigUnchanged(before)).not.toThrow();

    fs.writeFileSync(configPath, 'model = "mutated"\n', 'utf8');
    expect(() => assertConfigUnchanged(before)).toThrow(/mutation detected/i);
  });

  it('rejects traversal, sibling prefix, and external symlink paths in workspace helpers', () => {
    for (const badId of ['', ' ', '.', '..', '../evil', 'a/b', 'a\\b']) {
      expect(() => createIsolatedWorkspace(badId)).toThrow(/Invalid runId/i);
    }

    const baseDir = getWorkspaceBaseDir();
    expect(() => cleanupWorkspace(baseDir)).toThrow(/Refusing to clean up/i);
    expect(() => cleanupWorkspace(`${baseDir}-evil`)).toThrow(/Refusing to clean up/i);
    expect(() => cleanupWorkspace(path.join(baseDir, '..', 'outside'))).toThrow(
      /Refusing to clean up/i
    );
    expect(() => cleanupWorkspace(process.cwd())).toThrow(/Refusing to clean up/i);

    const externalTarget = makeTempDir('evofera-p0-ext-target-');
    const externalNested = path.join(externalTarget, 'nested');
    fs.mkdirSync(externalNested, { recursive: true });
    const ws = createIsolatedWorkspace(`p0-sym-${Date.now()}`);
    const linkPath = path.join(ws.workdir, 'escape');
    try {
      fs.symlinkSync(externalTarget, linkPath, 'junction');
      expect(() => cleanupWorkspace(path.join(linkPath, 'nested'))).toThrow(
        /Refusing to clean up/i
      );
      expect(fs.existsSync(externalNested)).toBe(true);
    } finally {
      if (fs.existsSync(linkPath)) {
        fs.unlinkSync(linkPath);
      }
      cleanupWorkspace(ws.workdir);
    }
  });

  it('halts budget checks on call cap, < 35% or NaN quota, and rate-limit signals', () => {
    const budget = createQuotaBudgetConfig(4);
    expect(budget.reserveThresholdPct).toBe(35);
    expect(budget.maxRetries).toBe(1);

    expect(checkBudgetBeforeInvoke(budget, 0, 80, false)).toEqual({ allowed: true });
    expect(checkBudgetBeforeInvoke(budget, 3, 35, false)).toEqual({ allowed: true });

    const capHalted = checkBudgetBeforeInvoke(budget, 4, 80, false);
    expect(capHalted).toMatchObject({ allowed: false, code: 'CALL_CAP_REACHED' });

    const quotaHalted = checkBudgetBeforeInvoke(budget, 1, 34.9, false);
    expect(quotaHalted).toMatchObject({ allowed: false, code: 'QUOTA_RESERVE_BREACH' });

    const nanHalted = checkBudgetBeforeInvoke(budget, 1, Number.NaN, false);
    expect(nanHalted).toMatchObject({ allowed: false, code: 'QUOTA_RESERVE_BREACH' });

    const rateHalted = checkBudgetBeforeInvoke(budget, 0, 90, true);
    expect(rateHalted).toMatchObject({ allowed: false, code: 'RATE_LIMITED' });
  });

  it('appends telemetry JSONL records and bounds retries to transient transport failures only', async () => {
    const telemetryDir = makeTempDir('evofera-p0-telemetry-');
    const telemetryPath = path.join(telemetryDir, 'nested', 'telemetry.jsonl');

    appendTelemetryRecord(
      {
        runId: 'run-1',
        gate: 'gate-0',
        provider: 'codex',
        model: 'gpt-5',
        reasoningEffort: 'medium',
        isolationMode: 'external_tmpdir',
        durationMs: 120,
        inputTokens: 100,
        outputTokens: 50,
        cachedTokens: 0,
        quotaSignal: { remainingPct: 80, rateLimited: false },
        measurementSource: 'measured',
        exitCode: 0,
        schemaValid: true,
        ownerInterventionRequired: false,
      },
      telemetryPath
    );

    const lines = fs.readFileSync(telemetryPath, 'utf8').trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]).runId).toBe('run-1');

    const baseRequest: HeadlessRunnerRequest = {
      runId: 'run-retry',
      gate: 'gate-0',
      stage: 'ingest',
      workdir: telemetryDir,
      prompt: 'test',
      timeoutMs: 5000,
    };

    const makeResult = (
      ok: boolean,
      failureKind: HeadlessRunnerResult['failureKind']
    ): HeadlessRunnerResult => ({
      ok,
      failureKind,
      exitCode: ok ? 0 : 1,
      durationMs: 10,
      rawStdout: '',
      rawStderr: '',
      inputTokens: null,
      outputTokens: null,
      cachedTokens: null,
      quotaSignal: { remainingPct: null, rateLimited: false },
      measurementSource: 'unavailable',
    });

    let transportCalls = 0;
    const transientRunner: HeadlessRunner = {
      provider: 'codex',
      healthCheck: async () => ({ ok: true, detail: 'ok' }),
      invoke: async () => {
        transportCalls += 1;
        return transportCalls === 1
          ? makeResult(false, 'transient_transport')
          : makeResult(true, 'none');
      },
    };
    const retryOutcome = await invokeWithRetry(transientRunner, baseRequest, 1);
    expect(retryOutcome.attempts).toBe(2);
    expect(retryOutcome.result.ok).toBe(true);

    let authCalls = 0;
    const authRunner: HeadlessRunner = {
      provider: 'antigravity',
      healthCheck: async () => ({ ok: false, detail: 'auth' }),
      invoke: async () => {
        authCalls += 1;
        return makeResult(false, 'auth');
      },
    };
    const authOutcome = await invokeWithRetry(authRunner, baseRequest, 1);
    expect(authOutcome.attempts).toBe(1);
    expect(authOutcome.result.failureKind).toBe('auth');

    let persistentCalls = 0;
    const alwaysTransientRunner: HeadlessRunner = {
      provider: 'codex',
      healthCheck: async () => ({ ok: true, detail: 'ok' }),
      invoke: async () => {
        persistentCalls += 1;
        return makeResult(false, 'transient_transport');
      },
    };
    const exhaustedOutcome = await invokeWithRetry(alwaysTransientRunner, baseRequest, 5);
    expect(exhaustedOutcome.attempts).toBe(2);
    expect(persistentCalls).toBe(2);
    expect(exhaustedOutcome.result.ok).toBe(false);
    expect(exhaustedOutcome.result.failureKind).toBe('transient_transport');
  });
});
