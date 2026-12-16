import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type * as SynthesisMod from '../prompts/synthesis';
import type { SynthesisTaxonTarget } from '../prompts/synthesis';
import type * as CodexRunnerMod from '../runners/codex-runner';
import type { CodexRunnerRequest } from '../runners/codex-runner';
import type {
  HeadlessRunnerResult,
  invokeWithRetry as InvokeWithRetryFn,
} from '../runners/types';
import type * as SchemasMod from '../schemas';
import type { DoiCoverage, ResearchDraft, SeedDossier } from '../schemas';
import type * as TelemetryMod from '../telemetry';
import type {
  QuotaBudgetConfig,
  RunTelemetryRecord,
  createQuotaBudgetConfig as CreateQuotaBudgetConfigFn,
} from '../types';
import type * as WorkspaceMod from '../workspace';

const require = createRequire(import.meta.url);
const {
  StrictSynthesisDraftSchema,
  buildArmAPrompt,
  buildArmBPrompt,
  mapStrictDraftToResearchDraft,
  verifyStrictJsonSchema,
} = require('../prompts/synthesis.ts') as typeof SynthesisMod;
const { CodexRunner } = require('../runners/codex-runner.ts') as typeof CodexRunnerMod;
const { invokeWithRetry } = require('../runners/types.ts') as {
  invokeWithRetry: typeof InvokeWithRetryFn;
};
const { SeedDossierSchema, exportJsonSchema } = require('../schemas.ts') as typeof SchemasMod;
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

export interface BuildSeedDossierModule {
  buildSeedDossier: (
    taxon: SynthesisTaxonTarget
  ) =>
    | Promise<SeedDossier | { dossier: SeedDossier; diagnostics?: Record<string, unknown>; dossierPath?: string }>
    | SeedDossier
    | { dossier: SeedDossier; diagnostics?: Record<string, unknown>; dossierPath?: string };
}

export type Gate2Arm = 'armA' | 'armB';

export interface Gate2RunResult {
  speciesSlug: string;
  binomialName: string;
  targetSnapshotId: string;
  targetRegionSlug: string;
  arm: Gate2Arm;
  ok: boolean;
  dryRun?: boolean;
  exitCode: number | null;
  failureKind: HeadlessRunnerResult['failureKind'];
  durationMs: number;
  attempts: number;
  strictSchemaValid: boolean;
  researchDraftValid: boolean;
  doiCoverage: DoiCoverage | null;
  citationCount: number;
  specimenCount: number;
  chapterCount: number;
  draftPath: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  measurementSource: HeadlessRunnerResult['measurementSource'];
  error?: string;
}

export interface Gate2Summary {
  generatedAt: string;
  mode: 'live' | 'ingest_only' | 'dry_run';
  model: string;
  reasoningEffort: string;
  timeoutMs: number;
  perGateCallCap: number;
  totalSynthesisCalls: number;
  configUnchanged: boolean;
  strictSchemaIssues: string[];
  dossiers: Array<{
    speciesSlug: string;
    sourceCount: number;
    dossierPath: string;
  }>;
  runs: Gate2RunResult[];
}

export const GATE2_TAXA: readonly SynthesisTaxonTarget[] = [
  {
    speciesSlug: 'tyrannosaurus-rex',
    binomialName: 'Tyrannosaurus rex',
    targetSnapshotId: 'maastrichtian-70ma',
    targetRegionSlug: 'western-north-america',
  },
  {
    speciesSlug: 'spinosaurus-aegyptiacus',
    binomialName: 'Spinosaurus aegyptiacus',
    targetSnapshotId: 'cenomanian-95ma',
    targetRegionSlug: 'kem-kem-beds',
  },
  {
    speciesSlug: 'metriacanthosaurus-parkeri',
    binomialName: 'Metriacanthosaurus parkeri',
    targetSnapshotId: 'oxfordian-160ma',
    targetRegionSlug: 'oxford-clay',
  },
];

const DEFAULT_MODEL = 'gpt-6-luna';
const DEFAULT_REASONING_EFFORT = 'medium';
const CALIBRATED_SYNTHESIS_TIMEOUT_MS = 240_000;
const PER_GATE_CALL_CAP = 7;
const MAX_SYNTHESIS_CALLS = 6;

function loadBuildSeedDossier(): BuildSeedDossierModule['buildSeedDossier'] {
  const dossierModPath = path.resolve(
    path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')),
    '..',
    'ingest',
    'dossier.ts'
  );
  if (!fs.existsSync(dossierModPath)) {
    throw new Error(
      `Missing ingest dossier builder at ${dossierModPath}. Run Packet 2A or use --dry-run.`
    );
  }
  const mod = require('../ingest/dossier.ts') as BuildSeedDossierModule;
  if (typeof mod.buildSeedDossier !== 'function') {
    throw new Error('ingest/dossier.ts does not export buildSeedDossier(taxon).');
  }
  return mod.buildSeedDossier;
}

function recordSynthesisTelemetry(
  speciesSlug: string,
  arm: Gate2Arm,
  model: string,
  effort: string,
  result: HeadlessRunnerResult,
  schemaValid: boolean
): void {
  const rec: RunTelemetryRecord = {
    runId: `gate2-${speciesSlug}-${arm}-${Date.now()}`,
    gate: 'gate-2',
    stage: 'synthesize',
    provider: 'codex',
    model,
    reasoningEffort: effort,
    isolationMode: 'external_tmpdir',
    durationMs: result.durationMs,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    cachedTokens: result.cachedTokens,
    quotaSignal: result.quotaSignal,
    measurementSource: result.measurementSource,
    exitCode: result.exitCode,
    schemaValid,
    ownerInterventionRequired: result.failureKind === 'auth',
    error: result.error,
  };
  appendTelemetryRecord(rec);
}

export async function runGate2(options?: {
  model?: string;
  ingestOnly?: boolean;
  dryRun?: boolean;
  onlyTaxon?: string;
  onlyArm?: 'A' | 'B';
}): Promise<Gate2Summary> {
  const model = options?.model ?? DEFAULT_MODEL;
  const reasoningEffort = DEFAULT_REASONING_EFFORT;
  const ingestOnly = options?.ingestOnly ?? false;
  const dryRun = options?.dryRun ?? false;
  const mode: Gate2Summary['mode'] = dryRun
    ? 'dry_run'
    : ingestOnly
      ? 'ingest_only'
      : 'live';

  const authSnapshotBefore = snapshotAuthConfigState();

  const tmpRoot = path.resolve(process.cwd(), 'tmp', 'phase-5a');
  const schemaPath = path.join(tmpRoot, 'schemas', 'strict-synthesis-draft.schema.json');
  const dossiersDir = path.join(tmpRoot, 'dossiers');
  const draftsDir = path.join(tmpRoot, 'drafts');
  fs.mkdirSync(dossiersDir, { recursive: true });
  fs.mkdirSync(draftsDir, { recursive: true });

  const exportedJsonSchema = exportJsonSchema(StrictSynthesisDraftSchema, schemaPath);
  const strictSchemaIssues = verifyStrictJsonSchema(exportedJsonSchema);
  if (strictSchemaIssues.length > 0) {
    throw new Error(
      `StrictSynthesisDraftSchema failed OpenAI strict JSON Schema check:\n${strictSchemaIssues.join('\n')}`
    );
  }

  const taxa = options?.onlyTaxon
    ? GATE2_TAXA.filter((t) => t.speciesSlug === options.onlyTaxon)
    : [...GATE2_TAXA];

  const dossiersSummary: Gate2Summary['dossiers'] = [];
  const dossierBySlug = new Map<string, SeedDossier>();

  if (!dryRun) {
    const buildSeedDossier = loadBuildSeedDossier();
    for (const taxon of taxa) {
      const rawResult = await Promise.resolve(buildSeedDossier(taxon));
      const candidateDossier =
        rawResult && typeof rawResult === 'object' && 'dossier' in rawResult
          ? rawResult.dossier
          : rawResult;
      const dossier = SeedDossierSchema.parse(candidateDossier);
      const dossierPath = path.join(dossiersDir, `${taxon.speciesSlug}.json`);
      fs.writeFileSync(dossierPath, `${JSON.stringify(dossier, null, 2)}\n`, 'utf8');
      dossierBySlug.set(taxon.speciesSlug, dossier);
      dossiersSummary.push({
        speciesSlug: taxon.speciesSlug,
        sourceCount: dossier.sources.length,
        dossierPath,
      });
    }
  }

  const runs: Gate2RunResult[] = [];
  let synthesisCalls = 0;

  if (!ingestOnly) {
    const arms: Gate2Arm[] =
      options?.onlyArm === 'A'
        ? ['armA']
        : options?.onlyArm === 'B'
          ? ['armB']
          : ['armA', 'armB'];

    if (dryRun) {
      for (const taxon of taxa) {
        const stubDossier: SeedDossier = {
          speciesSlug: taxon.speciesSlug,
          binomialName: taxon.binomialName,
          targetSnapshotId: taxon.targetSnapshotId,
          targetRegionSlug: taxon.targetRegionSlug,
          ageRangeMa: [100, 90],
          formations: ['Dry-Run Formation'],
          sources: [
            {
              id: 'dry-run-source',
              title: 'Dry Run Source',
              url: 'https://example.org/dry-run',
              accessStatus: 'open_access',
              excerpt: 'Dry run excerpt.',
            },
          ],
        };
        for (const arm of arms) {
          const prompt =
            arm === 'armA'
              ? buildArmAPrompt(JSON.stringify(stubDossier, null, 2), taxon)
              : buildArmBPrompt(taxon);
          if (!prompt || prompt.length < 100) {
            throw new Error(`Dry-run prompt generation failed for ${taxon.speciesSlug} ${arm}`);
          }
          runs.push({
            speciesSlug: taxon.speciesSlug,
            binomialName: taxon.binomialName,
            targetSnapshotId: taxon.targetSnapshotId,
            targetRegionSlug: taxon.targetRegionSlug,
            arm,
            ok: true,
            dryRun: true,
            exitCode: 0,
            failureKind: 'none',
            durationMs: 0,
            attempts: 0,
            strictSchemaValid: true,
            researchDraftValid: true,
            doiCoverage: null,
            citationCount: 0,
            specimenCount: 0,
            chapterCount: 0,
            draftPath: null,
            inputTokens: null,
            outputTokens: null,
            cachedTokens: null,
            measurementSource: 'unavailable',
          });
        }
      }
    } else {
      const codex = new CodexRunner();
      const health = await codex.healthCheck();
      if (!health.ok) {
        throw new Error(`Codex healthCheck failed: ${health.detail}`);
      }

      const budget: QuotaBudgetConfig = createQuotaBudgetConfig(PER_GATE_CALL_CAP, {
        reserveThresholdPct: 35,
        maxRetries: 1,
        stageTimeoutsMs: { synthesize: CALIBRATED_SYNTHESIS_TIMEOUT_MS },
      });

      let rateLimited = false;
      let remainingPct: number | null = null;
      const ws = createIsolatedWorkspace(`g2-codex-${Date.now()}`);

      try {
        for (const taxon of taxa) {
          for (const arm of arms) {
            if (synthesisCalls >= MAX_SYNTHESIS_CALLS) {
              runs.push({
                speciesSlug: taxon.speciesSlug,
                binomialName: taxon.binomialName,
                targetSnapshotId: taxon.targetSnapshotId,
                targetRegionSlug: taxon.targetRegionSlug,
                arm,
                ok: false,
                exitCode: null,
                failureKind: 'rate_limit',
                durationMs: 0,
                attempts: 0,
                strictSchemaValid: false,
                researchDraftValid: false,
                doiCoverage: null,
                citationCount: 0,
                specimenCount: 0,
                chapterCount: 0,
                draftPath: null,
                inputTokens: null,
                outputTokens: null,
                cachedTokens: null,
                measurementSource: 'unavailable',
                error: `Synthesis call cap reached (${synthesisCalls}/${MAX_SYNTHESIS_CALLS}).`,
              });
              continue;
            }

            const decision = checkBudgetBeforeInvoke(
              budget,
              synthesisCalls,
              remainingPct,
              rateLimited
            );
            if (!decision.allowed) {
              runs.push({
                speciesSlug: taxon.speciesSlug,
                binomialName: taxon.binomialName,
                targetSnapshotId: taxon.targetSnapshotId,
                targetRegionSlug: taxon.targetRegionSlug,
                arm,
                ok: false,
                exitCode: null,
                failureKind: 'rate_limit',
                durationMs: 0,
                attempts: 0,
                strictSchemaValid: false,
                researchDraftValid: false,
                doiCoverage: null,
                citationCount: 0,
                specimenCount: 0,
                chapterCount: 0,
                draftPath: null,
                inputTokens: null,
                outputTokens: null,
                cachedTokens: null,
                measurementSource: 'unavailable',
                error: decision.reason,
              });
              continue;
            }

            const dossier = dossierBySlug.get(taxon.speciesSlug);
            if (arm === 'armA' && !dossier) {
              throw new Error(`Missing SeedDossier for ${taxon.speciesSlug}`);
            }

            const prompt =
              arm === 'armA'
                ? buildArmAPrompt(JSON.stringify(dossier, null, 2), taxon)
                : buildArmBPrompt(taxon);

            const req: CodexRunnerRequest = {
              runId: `g2-${taxon.speciesSlug}-${arm}`,
              gate: 'gate-2',
              stage: 'synthesize',
              workdir: ws.workdir,
              prompt,
              model,
              reasoningEffort,
              timeoutMs: budget.stageTimeoutsMs.synthesize,
              outputSchemaPath: schemaPath,
              ignoreUserConfig: true,
              ignoreRules: true,
              sandbox: 'read-only',
              ...(arm === 'armB' ? { webSearchMode: 'live' } : {}),
            };

            const outcome = await invokeWithRetry(codex, req, budget.maxRetries);
            synthesisCalls += outcome.attempts;
            const res = outcome.result;
            if (res.quotaSignal.rateLimited) rateLimited = true;
            if (res.quotaSignal.remainingPct !== null) {
              remainingPct = res.quotaSignal.remainingPct;
            }

            let strictSchemaValid = false;
            let researchDraftValid = false;
            let mappedDraft: ResearchDraft | null = null;
            let mappingError: string | undefined;

            if (res.parsedOutput !== undefined) {
              const strictParse = StrictSynthesisDraftSchema.safeParse(res.parsedOutput);
              if (strictParse.success) {
                strictSchemaValid = true;
                try {
                  mappedDraft = mapStrictDraftToResearchDraft(strictParse.data);
                  researchDraftValid = true;
                } catch (err) {
                  mappingError = err instanceof Error ? err.message : String(err);
                }
              } else {
                mappingError = strictParse.error.message;
              }
            }

            recordSynthesisTelemetry(
              taxon.speciesSlug,
              arm,
              model,
              reasoningEffort,
              res,
              strictSchemaValid && researchDraftValid
            );

            let draftPath: string | null = null;
            if (mappedDraft) {
              draftPath = path.join(draftsDir, `${taxon.speciesSlug}.${arm}.json`);
              fs.writeFileSync(
                draftPath,
                `${JSON.stringify(mappedDraft, null, 2)}\n`,
                'utf8'
              );
            } else if (res.parsedOutput !== undefined) {
              const rawFailPath = path.join(draftsDir, `${taxon.speciesSlug}.${arm}.raw.json`);
              fs.writeFileSync(
                rawFailPath,
                `${JSON.stringify(res.parsedOutput, null, 2)}\n`,
                'utf8'
              );
            }

            runs.push({
              speciesSlug: taxon.speciesSlug,
              binomialName: taxon.binomialName,
              targetSnapshotId: taxon.targetSnapshotId,
              targetRegionSlug: taxon.targetRegionSlug,
              arm,
              ok: res.ok && strictSchemaValid && researchDraftValid,
              exitCode: res.exitCode,
              failureKind: res.failureKind,
              durationMs: res.durationMs,
              attempts: outcome.attempts,
              strictSchemaValid,
              researchDraftValid,
              doiCoverage: mappedDraft?.doiCoverage ?? null,
              citationCount: mappedDraft?.citations.length ?? 0,
              specimenCount: mappedDraft?.specimens.length ?? 0,
              chapterCount: mappedDraft?.story.chapters.length ?? 0,
              draftPath,
              inputTokens: res.inputTokens,
              outputTokens: res.outputTokens,
              cachedTokens: res.cachedTokens,
              measurementSource: res.measurementSource,
              error: res.error ?? mappingError,
            });
          }
        }
      } finally {
        cleanupWorkspace(ws.workdir);
      }
    }
  }

  assertConfigUnchanged(authSnapshotBefore);

  const summary: Gate2Summary = {
    generatedAt: new Date().toISOString(),
    mode,
    model,
    reasoningEffort,
    timeoutMs: CALIBRATED_SYNTHESIS_TIMEOUT_MS,
    perGateCallCap: PER_GATE_CALL_CAP,
    totalSynthesisCalls: synthesisCalls,
    configUnchanged: true,
    strictSchemaIssues,
    dossiers: dossiersSummary,
    runs,
  };

  const summaryPath = path.join(tmpRoot, 'gate2-summary.json');
  fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  return summary;
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const args = process.argv.slice(2);
  const ingestOnly = args.includes('--ingest-only');
  const dryRun = args.includes('--dry-run');
  const modelIdx = args.indexOf('--model');
  const model = modelIdx >= 0 ? args[modelIdx + 1] : undefined;
  const taxonIdx = args.indexOf('--taxon');
  const onlyTaxon = taxonIdx >= 0 ? args[taxonIdx + 1] : undefined;
  const armIdx = args.indexOf('--arm');
  const armRaw = armIdx >= 0 ? args[armIdx + 1] : undefined;
  const onlyArm = armRaw === 'A' || armRaw === 'B' ? armRaw : undefined;

  runGate2({ model, ingestOnly, dryRun, onlyTaxon, onlyArm })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}
