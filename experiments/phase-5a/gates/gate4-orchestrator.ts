import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type * as CodexRunnerMod from '../runners/codex-runner';
import type {
  HeadlessRunnerRequest,
  invokeWithRetry as InvokeWithRetryFn,
} from '../runners/types';
import type * as SchemasMod from '../schemas';
import type { ResearchDraft } from '../schemas';
import type * as TelemetryMod from '../telemetry';
import type {
  QuotaBudgetConfig,
  RunnerProvider,
  WorkItemStage,
  createQuotaBudgetConfig as CreateQuotaBudgetConfigFn,
} from '../types';
import type * as WorkspaceMod from '../workspace';

const require = createRequire(import.meta.url);
const { createJiti } = require('jiti') as {
  createJiti: (
    id: string,
    opts?: { alias?: Record<string, string> }
  ) => { import: <T>(specifier: string) => Promise<T> };
};

const jiti = createJiti(import.meta.url, {
  alias: {
    '@': path.resolve(process.cwd(), 'src'),
  },
});

const { CodexRunner } = require('../runners/codex-runner.ts') as typeof CodexRunnerMod;
const { invokeWithRetry } = require('../runners/types.ts') as {
  invokeWithRetry: typeof InvokeWithRetryFn;
};
const { exportJsonSchema } = require('../schemas.ts') as typeof SchemasMod;
const { appendTelemetryRecord, checkBudgetBeforeInvoke } = require('../telemetry.ts') as typeof TelemetryMod;
const { createQuotaBudgetConfig } = require('../types.ts') as {
  createQuotaBudgetConfig: typeof CreateQuotaBudgetConfigFn;
};
const {
  assertConfigUnchanged,
  cleanupWorkspace,
  createIsolatedWorkspace,
  snapshotAuthConfigState,
} = require('../workspace.ts') as typeof WorkspaceMod;

interface Gate4Options {
  liveDemo?: boolean;
  simulateInterrupt?: boolean;
  resumeRunId?: string;
  runsDir?: string;
}

function findLatestRunId(runsDir: string): string | null {
  if (!fs.existsSync(runsDir)) return null;
  const entries = fs
    .readdirSync(runsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(runsDir, e.name, 'state.json')))
    .map((e) => ({
      name: e.name,
      mtimeMs: fs.statSync(path.join(runsDir, e.name, 'state.json')).mtimeMs,
    }))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  return entries[0]?.name ?? null;
}

export async function runGate4(options: Gate4Options = {}) {
  const engineMod = await jiti.import<typeof import('../orchestrator/engine')>(
    '../orchestrator/engine.ts'
  );
  const stateMod = await jiti.import<typeof import('../orchestrator/state')>(
    '../orchestrator/state.ts'
  );
  const bundleMod = await jiti.import<typeof import('../integrate/bundle')>(
    '../integrate/bundle.ts'
  );
  const localizeMod = await jiti.import<typeof import('../integrate/localize')>(
    '../integrate/localize.ts'
  );
  const shadowMod = await jiti.import<typeof import('../integrate/shadow-validate')>(
    '../integrate/shadow-validate.ts'
  );

  const authBefore = snapshotAuthConfigState();
  const runsDir = options.runsDir ?? stateMod.DEFAULT_RUNS_DIR;
  const corpusPath = path.resolve(
    process.cwd(),
    'tmp',
    'phase-5a',
    'verification',
    'corpus.v1.json'
  );
  const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8')) as {
    items: Array<{
      draftId: string;
      speciesSlug: string;
      targetSnapshotId: string;
      draft: ResearchDraft;
    }>;
  };

  const trexDraftRaw = corpus.items.find((i) => i.speciesSlug === 'tyrannosaurus-rex')?.draft;
  const metriDraft = corpus.items.find((i) => i.draftId === 'draft-04')?.draft;
  if (!trexDraftRaw || !metriDraft) {
    throw new Error('Required Gate 3 corpus drafts (tyrannosaurus-rex, draft-04) not found.');
  }
  // Apply Gate 3 stratigraphic repair on the faulted T. rex fixture ([155, 148] -> [68, 66])
  const trexDraft: ResearchDraft = {
    ...structuredClone(trexDraftRaw),
    specimens: trexDraftRaw.specimens.map((s) => ({
      ...s,
      ageRangeMa: [68, 66],
      formation: 'Hell Creek Formation',
    })),
  };

  // 1. Offline Shadow Registry & Snapshot Compatibility Evaluation
  const trexMediaAssets: import('../../../src/lib/schemas/science').MediaAssetRecord[] = [];
  if (trexDraft.summary.heroMediaId) {
    trexMediaAssets.push({
      id: trexDraft.summary.heroMediaId,
      kind: 'paleoart',
      src: '/media/species/tyrannosaurus-rex-5a/hero.webp',
      alt: { en: 'Tyrannosaurus rex candidate hero' },
      isConceptIllustration: false,
      legalRights: {
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
        creator: 'Wikimedia Commons Contributor',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tyrannosaurus_rex_FMNH_PR_2081.jpg',
        attributionRequired: true,
        attributionText: { en: 'Wikimedia Commons Contributor (CC BY-SA 4.0)' },
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'provisional',
        evidenceBasis: { en: 'FMNH PR 2081 specimen photograph metadata' },
        citations: [
          {
            label: 'FMNH PR 2081 specimen record',
            url: 'https://collections.fieldmuseum.org/catalogue/717021',
            year: 2003,
          },
        ],
      },
    });
  }
  const trexBundle = bundleMod.buildCandidateSpeciesBundle(trexDraft, trexMediaAssets, {
    candidateSlug: 'tyrannosaurus-rex-5a',
    withCandidateIds: true,
    verificationVerdict: 'pass_with_caveats',
  });
  const spinoDraft = corpus.items.find((i) => i.speciesSlug === 'spinosaurus-aegyptiacus')?.draft;
  const spinoBundle = spinoDraft
    ? bundleMod.buildCandidateSpeciesBundle(spinoDraft, [], {
        verificationVerdict: 'pass_with_caveats',
      })
    : null;
  const metriBundle = bundleMod.buildCandidateSpeciesBundle(metriDraft, [], {
    verificationVerdict: 'pass',
  });

  const shadowResults = {
    tyrannosaurusRex: shadowMod.validateAgainstShadowRegistry(trexBundle),
    spinosaurusAegyptiacus: spinoBundle
      ? shadowMod.validateAgainstShadowRegistry(spinoBundle)
      : null,
    metriacanthosaurusParkeri: shadowMod.validateAgainstShadowRegistry(metriBundle),
    contractsDeltaTrex: shadowMod.computeContractsDelta(trexBundle),
    contractsDeltaMetri: shadowMod.computeContractsDelta(metriBundle),
  };

  // 2. Orchestrator Run (Simulated Interrupt / Resume or Live Demo)
  const isResume = Boolean(options.resumeRunId);
  const runId =
    options.resumeRunId === 'latest'
      ? (findLatestRunId(runsDir) ?? `g4-live-${Date.now()}`)
      : (options.resumeRunId ?? `g4-${options.liveDemo ? 'live' : 'sim'}-${Date.now()}`);

  const executedStages: Array<{ speciesSlug: string; stage: WorkItemStage; provider: RunnerProvider }> = [];
  let liveCalls = 0;
  let localizationInvarianceOk: boolean | null = null;
  let localizedDraftPath: string | null = null;

  const budget: QuotaBudgetConfig = createQuotaBudgetConfig(2, {
    reserveThresholdPct: 35,
    maxRetries: 1,
    stageTimeoutsMs: { localize_es: 180_000 },
  });

  const schemaDir = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'schemas');
  const locSchemaPath = path.join(schemaDir, 'g4-localize-es.schema.json');
  exportJsonSchema(localizeMod.StrictSpanishLocalizationSchema, locSchemaPath);

  const executor: import('../orchestrator/engine').StageExecutor = async (ctx) => {
    executedStages.push({
      speciesSlug: ctx.speciesSlug,
      stage: ctx.stage,
      provider: ctx.provider,
    });
    const now = new Date().toISOString();

    if (ctx.stage === 'ingest') {
      return {
        ok: true,
        nextState: {
          status: 'ingested',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          seedDossierPath: `tmp/phase-5a/dossiers/${ctx.speciesSlug}.json`,
          sourceCount: 10,
          updatedAt: now,
        },
      };
    }

    if (ctx.stage === 'synthesize') {
      return {
        ok: true,
        nextState: {
          status: 'synthesized',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          draftPath: corpusPath,
          doiCoverageRatio: metriDraft.doiCoverage.coverageRatio,
          updatedAt: now,
        },
      };
    }

    if (ctx.stage === 'verify') {
      return {
        ok: true,
        nextState: {
          status: 'verified',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          verificationReportPath: 'tmp/phase-5a/verification/reports/codex-luna-medium/draft-04.json',
          claimCount: 4,
          updatedAt: now,
        },
      };
    }

    if (ctx.stage === 'localize_es') {
      if (options.liveDemo) {
        const decision = checkBudgetBeforeInvoke(budget, liveCalls, null, false);
        if (!decision.allowed) {
          return {
            ok: false,
            nextState: {
              status: 'failed',
              speciesSlug: ctx.speciesSlug,
              failedStage: 'localize_es',
              errorCode: decision.code,
              message: decision.reason,
              retryCount: 0,
              updatedAt: now,
            },
          };
        }

        const codex = new CodexRunner();
        const ws = createIsolatedWorkspace(`g4-loc-${Date.now()}`);
        try {
          const prompt = localizeMod.buildSpanishLocalizationPrompt(metriDraft);
          const req: HeadlessRunnerRequest & {
            ignoreUserConfig?: boolean;
            ignoreRules?: boolean;
            sandbox?: 'read-only';
          } = {
            runId: `${runId}-localize-es`,
            gate: 'gate-4',
            stage: 'localize_es',
            workdir: ws.workdir,
            prompt,
            model: 'gpt-6-luna',
            reasoningEffort: 'medium',
            timeoutMs: budget.stageTimeoutsMs.localize_es,
            outputSchemaPath: locSchemaPath,
            ignoreUserConfig: true,
            ignoreRules: true,
            sandbox: 'read-only',
          };
          const outcome = await invokeWithRetry(codex, req, budget.maxRetries);
          liveCalls += outcome.attempts;
          const res = outcome.result;
          const parsedLoc = localizeMod.StrictSpanishLocalizationSchema.safeParse(res.parsedOutput);

          appendTelemetryRecord({
            runId: req.runId,
            gate: 'gate-4',
            stage: 'localize_es',
            provider: 'codex',
            model: 'gpt-6-luna',
            reasoningEffort: 'medium',
            isolationMode: 'external_tmpdir',
            durationMs: res.durationMs,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            cachedTokens: res.cachedTokens,
            quotaSignal: res.quotaSignal,
            measurementSource: res.measurementSource,
            exitCode: res.exitCode,
            schemaValid: parsedLoc.success,
            ownerInterventionRequired: res.failureKind === 'auth',
            error: res.error,
          });

          if (!res.ok || !parsedLoc.success) {
            return {
              ok: false,
              nextState: {
                status: 'failed',
                speciesSlug: ctx.speciesSlug,
                failedStage: 'localize_es',
                errorCode: res.failureKind,
                message: res.error ?? 'Localization schema failed',
                retryCount: outcome.attempts - 1,
                updatedAt: now,
              },
            };
          }

          const localized = localizeMod.applySpanishLocalization(metriDraft, parsedLoc.data);
          localizeMod.assertLocalizationStructuralInvariance(metriDraft, localized);
          localizationInvarianceOk = true;
          localizedDraftPath = path.resolve(
            process.cwd(),
            'tmp',
            'phase-5a',
            'runs',
            runId,
            `${ctx.speciesSlug}.localized.json`
          );
          fs.mkdirSync(path.dirname(localizedDraftPath), { recursive: true });
          fs.writeFileSync(localizedDraftPath, `${JSON.stringify(localized, null, 2)}\n`, 'utf8');
        } finally {
          cleanupWorkspace(ws.workdir);
        }
      }

      return {
        ok: true,
        nextState: {
          status: 'localized',
          speciesSlug: ctx.speciesSlug,
          targetSnapshotId: ctx.targetSnapshotId,
          localizedDraftPath: localizedDraftPath ?? `tmp/phase-5a/runs/${runId}/${ctx.speciesSlug}.localized.json`,
          locale: 'es',
          updatedAt: now,
        },
      };
    }

    // integrate_candidate
    if (shadowResults.metriacanthosaurusParkeri.status === 'blocked_snapshot_mismatch') {
      return {
        ok: true,
        nextState: {
          status: 'blocked_snapshot_mismatch',
          speciesSlug: ctx.speciesSlug,
          expectedSnapshotId: ctx.targetSnapshotId,
          observedAgeRangeMa: metriDraft.summary.ageRangeMa,
          reason: shadowResults.metriacanthosaurusParkeri.reason,
          updatedAt: now,
        },
      };
    }

    return {
      ok: true,
      nextState: {
        status: 'candidate_validated',
        speciesSlug: ctx.speciesSlug,
        targetSnapshotId: ctx.targetSnapshotId,
        bundlePath: `tmp/phase-5a/runs/${runId}/${ctx.speciesSlug}.bundle.json`,
        validatedAt: now,
        updatedAt: now,
      },
    };
  };

  const engine = new engineMod.OrchestratorEngine(executor);
  const runResult = await engine.run({
    runId,
    provider: 'codex',
    maxConcurrency: 2,
    runsDir,
    resume: isResume,
    items: [
      {
        speciesSlug: metriDraft.speciesSlug,
        targetSnapshotId: metriDraft.targetSnapshotId,
      },
    ],
    ...(options.simulateInterrupt
      ? {
          simulateInterruptAfterStage: {
            speciesSlug: metriDraft.speciesSlug,
            stage: 'verify' as WorkItemStage,
          },
        }
      : {}),
  });

  assertConfigUnchanged(authBefore);

  const summary = {
    generatedAt: new Date().toISOString(),
    runId,
    mode: options.liveDemo ? (isResume ? 'live_resume' : 'live_initial') : 'simulated',
    interrupted: runResult.status === 'interrupted',
    runStatus: runResult.status,
    completedStages: runResult.state.species[metriDraft.speciesSlug]?.completedStages ?? [],
    executedStagesThisInvocation: executedStages,
    liveCalls,
    localizationInvarianceOk,
    localizedDraftPath,
    configUnchanged: true,
    shadowResults,
  };

  const summaryPath = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'gate4-summary.json');
  fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
  fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  return summary;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const liveDemo = process.argv.includes('--live-demo');
  const simulateInterrupt = process.argv.includes('--simulate-interrupt');
  const resumeIdx = process.argv.indexOf('--resume');
  const resumeRunId = resumeIdx >= 0 ? process.argv[resumeIdx + 1] : undefined;

  runGate4({ liveDemo, simulateInterrupt, resumeRunId })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}
