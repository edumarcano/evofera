import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import type * as ScienceSchemas from '../../../src/lib/schemas/science';
import type * as AgyRunnerMod from '../runners/agy-runner';
import type * as CodexRunnerMod from '../runners/codex-runner';
import type {
  HeadlessRunnerRequest,
  HeadlessRunnerResult,
  invokeWithRetry as InvokeWithRetryFn,
} from '../runners/types';
import type * as SchemasMod from '../schemas';
import type * as TelemetryMod from '../telemetry';
import type {
  QuotaBudgetConfig,
  RunnerProvider,
  RunTelemetryRecord,
  createQuotaBudgetConfig as CreateQuotaBudgetConfigFn,
} from '../types';
import type * as WorkspaceMod from '../workspace';

const require = createRequire(import.meta.url);
const { SpeciesStoryRecordSchema } = require('../../../src/lib/schemas/science.ts') as typeof ScienceSchemas;
const { AgyRunner } = require('../runners/agy-runner.ts') as typeof AgyRunnerMod;
const { CodexRunner } = require('../runners/codex-runner.ts') as typeof CodexRunnerMod;
const { invokeWithRetry } = require('../runners/types.ts') as { invokeWithRetry: typeof InvokeWithRetryFn };
const { exportJsonSchema } = require('../schemas.ts') as typeof SchemasMod;
const { appendTelemetryRecord, checkBudgetBeforeInvoke } = require('../telemetry.ts') as typeof TelemetryMod;
const { createQuotaBudgetConfig } = require('../types.ts') as { createQuotaBudgetConfig: typeof CreateQuotaBudgetConfigFn };
const {
  assertConfigUnchanged,
  cleanupWorkspace,
  createIsolatedWorkspace,
  snapshotAuthConfigState,
} = require('../workspace.ts') as typeof WorkspaceMod;

export interface Gate1ProbeResult {
  probeId: string;
  provider: RunnerProvider;
  variant: string;
  ok: boolean;
  exitCode: number | null;
  failureKind: HeadlessRunnerResult['failureKind'];
  durationMs: number;
  schemaValid: boolean;
  browseLiveFetched?: boolean;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  measurementSource: HeadlessRunnerResult['measurementSource'];
  ownerInterventionRequired: boolean;
  detail: string;
}

export interface Gate1ProviderSummary {
  provider: RunnerProvider;
  healthOk: boolean;
  healthDetail: string;
  totalCalls: number;
  authOk: boolean;
  schemaPassCount: number;
  schemaTotalCount: number;
  schemaPassRate: number;
  browseOk: boolean;
  p95DurationMs: number | null;
  calibratedTimeoutMs: number;
  goNoGo: 'GO' | 'NO_GO';
  notes: string[];
}

export interface Gate1Summary {
  generatedAt: string;
  configUnchanged: boolean;
  probes: Gate1ProbeResult[];
  providers: Record<RunnerProvider, Gate1ProviderSummary>;
}

const SimpleProbeSchema = z.object({
  taxon: z.string().min(1),
  clade: z.string().min(1),
  valid: z.boolean(),
});

const BrowseProbeSchema = z.object({
  sourceUrl: z.string().min(1),
  retrievedFact: z.string().min(1),
  accessObserved: z.enum(['live_fetched', 'cached_or_memory', 'blocked']),
});

const IntermediateStoryProbeSchema = z.object({
  speciesSlug: z.string().min(1),
  titleEn: z.string().min(1),
  titleEs: z.string().nullable(),
  claimTextEn: z.string().min(1),
  evidenceLevel: z.enum(['observed', 'inferred', 'uncertain']),
  citationUrl: z.string().min(1),
});

function computeP95(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1);
  return sorted[idx];
}

export function evaluateProviderGoNoGo(
  provider: RunnerProvider,
  healthOk: boolean,
  healthDetail: string,
  probes: Gate1ProbeResult[]
): Gate1ProviderSummary {
  const mine = probes.filter((p) => p.provider === provider);
  const authProbe = mine.find((p) => p.probeId === 'G1-AUTH');
  const authOk = Boolean(authProbe?.ok);
  const schemaProbes = mine.filter((p) => p.probeId.startsWith('G1-SCHEMA'));
  const schemaPassCount = schemaProbes.filter((p) => p.schemaValid).length;
  const schemaTotalCount = schemaProbes.length;
  const schemaPassRate = schemaTotalCount > 0 ? schemaPassCount / schemaTotalCount : 0;
  const browseOk = mine.some(
    (p) => p.probeId.startsWith('G1-BROWSE') && p.ok && p.schemaValid && p.browseLiveFetched === true
  );
  const durations = mine.map((p) => p.durationMs).filter((d) => d > 0);
  const p95DurationMs = computeP95(durations);
  const calibratedTimeoutMs = p95DurationMs
    ? Math.min(420_000, Math.max(120_000, Math.round(p95DurationMs * 2)))
    : 180_000;

  const notes: string[] = [];
  if (!authOk) {
    notes.push('Authentication or noninteractive smoke probe failed.');
  }
  if (schemaPassRate < 0.9) {
    notes.push(`Schema pass rate ${(schemaPassRate * 100).toFixed(0)}% is below 90% threshold.`);
  }
  if (!browseOk) {
    notes.push('Live primary-source browse probe did not succeed.');
  }

  const goNoGo: 'GO' | 'NO_GO' =
    authOk && schemaPassRate >= 0.9 ? 'GO' : 'NO_GO';

  return {
    provider,
    healthOk,
    healthDetail,
    totalCalls: mine.length,
    authOk,
    schemaPassCount,
    schemaTotalCount,
    schemaPassRate,
    browseOk,
    p95DurationMs,
    calibratedTimeoutMs,
    goNoGo,
    notes,
  };
}

function recordTelemetry(
  probeId: string,
  provider: RunnerProvider,
  model: string,
  effort: string,
  isolationMode: RunTelemetryRecord['isolationMode'],
  result: HeadlessRunnerResult,
  schemaValid: boolean
): void {
  const rec: RunTelemetryRecord = {
    runId: `gate1-${provider}-${probeId}-${Date.now()}`,
    gate: 'gate-1',
    provider,
    model,
    reasoningEffort: effort,
    isolationMode,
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

export async function runGate1(options?: {
  providers?: RunnerProvider[];
  timeoutMs?: number;
  onlyProbe?: string;
}): Promise<Gate1Summary> {
  const providers = options?.providers ?? ['codex', 'antigravity'];
  const timeoutMs = options?.timeoutMs ?? 120_000;
  const onlyProbe = options?.onlyProbe;
  const authSnapshotBefore = snapshotAuthConfigState();

  const schemaDir = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'schemas');
  const simpleSchemaPath = path.join(schemaDir, 'g1-simple.schema.json');
  const browseSchemaPath = path.join(schemaDir, 'g1-browse.schema.json');
  const storySchemaPath = path.join(schemaDir, 'g1-story.schema.json');
  const intermediateSchemaPath = path.join(schemaDir, 'g1-intermediate.schema.json');
  exportJsonSchema(SimpleProbeSchema, simpleSchemaPath);
  exportJsonSchema(BrowseProbeSchema, browseSchemaPath);
  exportJsonSchema(SpeciesStoryRecordSchema, storySchemaPath);
  exportJsonSchema(IntermediateStoryProbeSchema, intermediateSchemaPath);

  const probes: Gate1ProbeResult[] = [];
  const healthMap: Record<RunnerProvider, { ok: boolean; detail: string }> = {
    codex: { ok: false, detail: 'not run' },
    antigravity: { ok: false, detail: 'not run' },
  };

  if (providers.includes('codex')) {
    const codex = new CodexRunner();
    healthMap.codex = await codex.healthCheck();
    const budget: QuotaBudgetConfig = createQuotaBudgetConfig(10, {
      reserveThresholdPct: 35,
      maxRetries: 0,
      stageTimeoutsMs: { ingest: timeoutMs },
    });
    let calls = 0;
    let rateLimited = false;
    let remainingPct: number | null = null;

    const runCodexProbe = async (
      probeId: string,
      variant: string,
      opts: {
        prompt: string;
        workdir: string;
        isolationMode: RunTelemetryRecord['isolationMode'];
        outputSchemaPath?: string;
        validator?: z.ZodTypeAny;
        ignoreUserConfig?: boolean;
        ignoreRules?: boolean;
        webSearchMode?: string;
        model?: string;
        effort?: string;
      }
    ): Promise<Gate1ProbeResult> => {
      const decision = checkBudgetBeforeInvoke(budget, calls, remainingPct, rateLimited);
      if (!decision.allowed) {
        const halted: Gate1ProbeResult = {
          probeId,
          provider: 'codex',
          variant,
          ok: false,
          exitCode: null,
          failureKind: 'rate_limit',
          durationMs: 0,
          schemaValid: false,
          inputTokens: null,
          outputTokens: null,
          cachedTokens: null,
          measurementSource: 'unavailable',
          ownerInterventionRequired: false,
          detail: decision.reason,
        };
        probes.push(halted);
        return halted;
      }
      calls += 1;
      const model = opts.model ?? 'gpt-6-luna';
      const effort = opts.effort ?? 'low';
      const req: HeadlessRunnerRequest & {
        ignoreUserConfig?: boolean;
        ignoreRules?: boolean;
        webSearchMode?: string;
      } = {
        runId: `g1-codex-${probeId}`,
        gate: 'gate-1',
        stage: 'ingest',
        workdir: opts.workdir,
        prompt: opts.prompt,
        model,
        reasoningEffort: effort,
        timeoutMs,
        outputSchemaPath: opts.outputSchemaPath,
        ignoreUserConfig: opts.ignoreUserConfig,
        ignoreRules: opts.ignoreRules,
        webSearchMode: opts.webSearchMode,
      };
      const outcome = await invokeWithRetry(codex, req, 0);
      const res = outcome.result;
      if (res.quotaSignal.rateLimited) rateLimited = true;
      if (res.quotaSignal.remainingPct !== null) remainingPct = res.quotaSignal.remainingPct;

      let schemaValid = false;
      if (opts.validator && res.parsedOutput !== undefined) {
        schemaValid = opts.validator.safeParse(res.parsedOutput).success;
      } else if (!opts.validator) {
        schemaValid = res.ok;
      }

      recordTelemetry(probeId, 'codex', model, effort, opts.isolationMode, res, schemaValid);
      const probe: Gate1ProbeResult = {
        probeId,
        provider: 'codex',
        variant,
        ok: res.ok,
        exitCode: res.exitCode,
        failureKind: res.failureKind,
        durationMs: res.durationMs,
        schemaValid,
        browseLiveFetched:
          probeId.startsWith('G1-BROWSE') &&
          typeof res.parsedOutput === 'object' &&
          res.parsedOutput !== null &&
          (res.parsedOutput as Record<string, unknown>).accessObserved === 'live_fetched',
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        cachedTokens: res.cachedTokens,
        measurementSource: res.measurementSource,
        ownerInterventionRequired: res.failureKind === 'auth',
        detail: res.error ?? (res.ok ? 'ok' : res.failureKind),
      };
      probes.push(probe);
      return probe;
    };

    const ws = createIsolatedWorkspace(`g1-codex-${Date.now()}`);
    try {
      if (onlyProbe === 'G1-SCHEMA-INTERMEDIATE') {
        await runCodexProbe('G1-SCHEMA-INTERMEDIATE', 'strict-intermediate-schema', {
          prompt:
            'Produce a valid IntermediateStoryProbe JSON object for speciesSlug="tyrannosaurus-rex", titleEn="Tyrant Lizard King", titleEs=null, claimTextEn="FMNH PR 2081 preserves a nearly complete skeleton.", evidenceLevel="observed", citationUrl="https://doi.org/10.1038/nature12345".',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: intermediateSchemaPath,
          validator: IntermediateStoryProbeSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
        });
      } else {
      const auth = await runCodexProbe('G1-AUTH', 'isolated-smoke', {
        prompt: 'Reply with the single word READY.',
        workdir: ws.workdir,
        isolationMode: 'external_tmpdir',
        ignoreUserConfig: true,
        ignoreRules: true,
      });

      if (auth.ok) {
        await runCodexProbe('G1-SCHEMA-SIMPLE', 'simple-json-schema', {
          prompt:
            'Return JSON with taxon="Tyrannosaurus rex", clade="Theropoda", valid=true.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: simpleSchemaPath,
          validator: SimpleProbeSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
        });

        await runCodexProbe('G1-SCHEMA-STORY', 'species-story-record-schema', {
          prompt:
            'Produce a minimal valid SpeciesStoryRecord JSON object for speciesSlug="tyrannosaurus-rex" with 1 hero chapter (evidenceLevel="observed", verificationState="verified"), 1 specimenId="fmnh-pr-2081", and 1 https://doi.org/10.1038/nature12345 citation.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: storySchemaPath,
          validator: SpeciesStoryRecordSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
        });

        await runCodexProbe('G1-SCHEMA-INTERMEDIATE', 'strict-intermediate-schema', {
          prompt:
            'Produce a valid IntermediateStoryProbe JSON object for speciesSlug="tyrannosaurus-rex", titleEn="Tyrant Lizard King", titleEs=null, claimTextEn="FMNH PR 2081 preserves a nearly complete skeleton.", evidenceLevel="observed", citationUrl="https://doi.org/10.1038/nature12345".',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: intermediateSchemaPath,
          validator: IntermediateStoryProbeSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
        });

        await runCodexProbe('G1-BROWSE-DEFAULT', 'default-search', {
          prompt:
            'Fetch or inspect https://paleobiodb.org/data1.2/taxa/single.json?id=54833 and report the taxon_name and accessObserved in JSON.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: browseSchemaPath,
          validator: BrowseProbeSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
        });

        await runCodexProbe('G1-BROWSE-LIVE', 'web_search=live', {
          prompt:
            'Fetch or inspect https://paleobiodb.org/data1.2/taxa/single.json?id=54833 (and doi:10.7717/peerj.9192 if reachable) and report the taxon_name and accessObserved in JSON.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: browseSchemaPath,
          validator: BrowseProbeSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
          webSearchMode: 'live',
        });

        await runCodexProbe('G1-ISO-REPO', 'repo-cwd-with-rules', {
          prompt:
            'Return JSON with taxon="Tyrannosaurus rex", clade="Theropoda", valid=true.',
          workdir: process.cwd(),
          isolationMode: 'none',
          outputSchemaPath: simpleSchemaPath,
          validator: SimpleProbeSchema,
          ignoreUserConfig: false,
          ignoreRules: false,
        });

        await runCodexProbe('G1-AGENT', 'minimal-effort-profile', {
          prompt:
            'Return JSON with taxon="Tyrannosaurus rex", clade="Theropoda", valid=true.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          outputSchemaPath: simpleSchemaPath,
          validator: SimpleProbeSchema,
          ignoreUserConfig: true,
          ignoreRules: true,
          effort: 'medium',
        });
      }
      }
    } finally {
      cleanupWorkspace(ws.workdir);
    }
  }

  if (providers.includes('antigravity')) {
    const agy = new AgyRunner();
    healthMap.antigravity = await agy.healthCheck();
    const usage = await agy.getUsageSnapshot();
    const models = await agy.listModels();
    const budget: QuotaBudgetConfig = createQuotaBudgetConfig(10, {
      reserveThresholdPct: 35,
      maxRetries: 0,
      stageTimeoutsMs: { ingest: timeoutMs },
    });
    let calls = 0;
    let remainingPct = usage.quotaSignal.remainingPct;
    let rateLimited = usage.quotaSignal.rateLimited;

    const runAgyProbe = async (
      probeId: string,
      variant: string,
      opts: {
        prompt: string;
        workdir: string;
        isolationMode: RunTelemetryRecord['isolationMode'];
        jsonSchemaPath?: string;
        validator?: z.ZodTypeAny;
        disableSlashCommands?: boolean;
        agent?: string;
        model?: string;
        effort?: string;
      }
    ): Promise<Gate1ProbeResult> => {
      const decision = checkBudgetBeforeInvoke(budget, calls, remainingPct, rateLimited);
      if (!decision.allowed) {
        const halted: Gate1ProbeResult = {
          probeId,
          provider: 'antigravity',
          variant,
          ok: false,
          exitCode: null,
          failureKind: 'rate_limit',
          durationMs: 0,
          schemaValid: false,
          inputTokens: null,
          outputTokens: null,
          cachedTokens: null,
          measurementSource: 'unavailable',
          ownerInterventionRequired: false,
          detail: decision.reason,
        };
        probes.push(halted);
        return halted;
      }
      calls += 1;
      const runner = new AgyRunner({
        disableSlashCommands: opts.disableSlashCommands ?? true,
        agent: opts.agent,
      });
      const model = opts.model ?? (models.models[0]?.id ?? 'gemini-4-hydrogen');
      const effort = opts.effort ?? 'low';
      const outcome = await invokeWithRetry(
        runner,
        {
          runId: `g1-agy-${probeId}`,
          gate: 'gate-1',
          stage: 'ingest',
          workdir: opts.workdir,
          prompt: opts.prompt,
          model,
          reasoningEffort: effort,
          timeoutMs,
          outputSchemaPath: opts.jsonSchemaPath,
        },
        0
      );
      const res = outcome.result;
      if (res.quotaSignal.rateLimited) rateLimited = true;
      if (res.quotaSignal.remainingPct !== null) remainingPct = res.quotaSignal.remainingPct;

      let schemaValid = false;
      if (opts.validator && res.parsedOutput !== undefined) {
        schemaValid = opts.validator.safeParse(res.parsedOutput).success;
      } else if (!opts.validator) {
        schemaValid = res.ok;
      }

      recordTelemetry(probeId, 'antigravity', model, effort, opts.isolationMode, res, schemaValid);
      const probe: Gate1ProbeResult = {
        probeId,
        provider: 'antigravity',
        variant,
        ok: res.ok,
        exitCode: res.exitCode,
        failureKind: res.failureKind,
        durationMs: res.durationMs,
        schemaValid,
        browseLiveFetched:
          probeId.startsWith('G1-BROWSE') &&
          typeof res.parsedOutput === 'object' &&
          res.parsedOutput !== null &&
          (res.parsedOutput as Record<string, unknown>).accessObserved === 'live_fetched',
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        cachedTokens: res.cachedTokens,
        measurementSource: res.measurementSource,
        ownerInterventionRequired: res.failureKind === 'auth',
        detail: res.error ?? (res.ok ? 'ok' : res.failureKind),
      };
      probes.push(probe);
      return probe;
    };

    const ws = createIsolatedWorkspace(`g1-agy-${Date.now()}`);
    try {
      const auth = await runAgyProbe('G1-AUTH', 'isolated-smoke', {
        prompt: 'Reply with the single word READY.',
        workdir: ws.workdir,
        isolationMode: 'external_tmpdir',
        disableSlashCommands: true,
      });

      if (auth.ok) {
        await runAgyProbe('G1-SCHEMA-SIMPLE', 'simple-json-schema', {
          prompt:
            'Return JSON with taxon="Tyrannosaurus rex", clade="Theropoda", valid=true.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          jsonSchemaPath: simpleSchemaPath,
          validator: SimpleProbeSchema,
          disableSlashCommands: true,
        });

        await runAgyProbe('G1-SCHEMA-STORY', 'species-story-record-schema', {
          prompt:
            'Produce a minimal valid SpeciesStoryRecord JSON object for speciesSlug="tyrannosaurus-rex" with 1 hero chapter (evidenceLevel="observed", verificationState="verified"), 1 specimenId="fmnh-pr-2081", and 1 https://doi.org/10.1038/nature12345 citation.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          jsonSchemaPath: storySchemaPath,
          validator: SpeciesStoryRecordSchema,
          disableSlashCommands: true,
        });

        await runAgyProbe('G1-BROWSE-DEFAULT', 'default-print', {
          prompt:
            'Fetch or inspect https://paleobiodb.org/data1.2/taxa/single.json?id=54833 and report the taxon_name and accessObserved in JSON.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          jsonSchemaPath: browseSchemaPath,
          validator: BrowseProbeSchema,
          disableSlashCommands: true,
        });

        await runAgyProbe('G1-ISO-REPO', 'repo-cwd-with-slash', {
          prompt:
            'Return JSON with taxon="Tyrannosaurus rex", clade="Theropoda", valid=true.',
          workdir: process.cwd(),
          isolationMode: 'none',
          jsonSchemaPath: simpleSchemaPath,
          validator: SimpleProbeSchema,
          disableSlashCommands: false,
        });

        await runAgyProbe('G1-AGENT', 'custom-agent-profile', {
          prompt:
            'Return JSON with taxon="Tyrannosaurus rex", clade="Theropoda", valid=true.',
          workdir: ws.workdir,
          isolationMode: 'external_tmpdir',
          jsonSchemaPath: simpleSchemaPath,
          validator: SimpleProbeSchema,
          disableSlashCommands: true,
          agent: models.ok && models.models.length > 0 ? 'ai-architect' : undefined,
        });
      }
    } finally {
      cleanupWorkspace(ws.workdir);
    }
  }

  assertConfigUnchanged(authSnapshotBefore);

  const summary: Gate1Summary = {
    generatedAt: new Date().toISOString(),
    configUnchanged: true,
    probes,
    providers: {
      codex: evaluateProviderGoNoGo(
        'codex',
        healthMap.codex.ok,
        healthMap.codex.detail,
        probes
      ),
      antigravity: evaluateProviderGoNoGo(
        'antigravity',
        healthMap.antigravity.ok,
        healthMap.antigravity.detail,
        probes
      ),
    },
  };

  const outPath = path.resolve(process.cwd(), 'tmp', 'phase-5a', 'gate1-summary.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  return summary;
}

const isEntrypoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const providerArgIdx = process.argv.indexOf('--provider');
  const providerArg = providerArgIdx >= 0 ? process.argv[providerArgIdx + 1] : 'all';
  const probeArgIdx = process.argv.indexOf('--probe');
  const onlyProbe = probeArgIdx >= 0 ? process.argv[probeArgIdx + 1] : undefined;
  const providers: RunnerProvider[] =
    providerArg === 'codex'
      ? ['codex']
      : providerArg === 'antigravity'
        ? ['antigravity']
        : ['codex', 'antigravity'];

  runGate1({ providers, onlyProbe })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}
