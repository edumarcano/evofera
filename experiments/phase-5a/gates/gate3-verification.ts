import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import type * as SynthesisMod from '../prompts/synthesis';
import type * as CodexRunnerMod from '../runners/codex-runner';
import type { CodexRunnerRequest } from '../runners/codex-runner';
import type {
  HeadlessRunnerResult,
  invokeWithRetry as InvokeWithRetryFn,
} from '../runners/types';
import type * as SchemasMod from '../schemas';
import type { VerificationReport } from '../schemas';
import type * as TelemetryMod from '../telemetry';
import type {
  QuotaBudgetConfig,
  RunTelemetryRecord,
  createQuotaBudgetConfig as CreateQuotaBudgetConfigFn,
} from '../types';
import type * as CorpusMod from '../verify/corpus';
import type {
  AnswerKeyDocument,
  VerificationCorpusDocument,
  VerificationCorpusItem,
} from '../verify/corpus';
import type * as RetrieveMod from '../verify/retrieve';
import type { SupplementaryEvidenceBundle } from '../verify/retrieve';
import type * as ScoringMod from '../verify/scoring';
import type { SuiteScoreSummary } from '../verify/scoring';
import type * as WorkspaceMod from '../workspace';

const require = createRequire(import.meta.url);
const { verifyStrictJsonSchema } = require('../prompts/synthesis.ts') as typeof SynthesisMod;
const { CodexRunner } = require('../runners/codex-runner.ts') as typeof CodexRunnerMod;
const { invokeWithRetry } = require('../runners/types.ts') as {
  invokeWithRetry: typeof InvokeWithRetryFn;
};
const { VerificationReportSchema, exportJsonSchema } = require('../schemas.ts') as typeof SchemasMod;
const { appendTelemetryRecord, checkBudgetBeforeInvoke } = require('../telemetry.ts') as typeof TelemetryMod;
const { createQuotaBudgetConfig } = require('../types.ts') as {
  createQuotaBudgetConfig: typeof CreateQuotaBudgetConfigFn;
};
const {
  DEFAULT_VERIFICATION_DIR,
  generateVerificationCorpus,
  listInspectablePaths,
} = require('../verify/corpus.ts') as typeof CorpusMod;
const {
  DEFAULT_VERIFICATION_CACHE_DIR,
  retrieveSupplementaryEvidence,
} = require('../verify/retrieve.ts') as typeof RetrieveMod;
const { scoreVerificationSuite } = require('../verify/scoring.ts') as typeof ScoringMod;
const {
  assertConfigUnchanged,
  cleanupWorkspace,
  createIsolatedWorkspace,
  snapshotAuthConfigState,
} = require('../workspace.ts') as typeof WorkspaceMod;

export const StrictVerificationClaimCheckSchema = z.object({
  claimPath: z.string(),
  verdict: z.enum(['supported', 'unsupported', 'uncertain', 'overstated']),
  evidenceLevel: z.enum(['observed', 'inferred', 'uncertain', 'model_reconstruction']),
  sourceAccess: z.enum([
    'open_access',
    'abstract_only',
    'unverifiable_source_inaccessible',
    'unresolvable',
  ]),
  notes: z.string(),
});

export const StrictVerificationCitationCheckSchema = z.object({
  label: z.string(),
  resolvable: z.boolean(),
  hasDoi: z.boolean(),
  hasPersistentUrl: z.boolean(),
  accessStatus: z.enum(['open_access', 'abstract_only', 'paywalled', 'unresolvable']),
  notes: z.string().nullable(),
});

/**
 * OpenAI-strict verification report schema: every property required, optional fields
 * expressed via `.nullable()`, compatible with `codex exec --output-schema`.
 */
export const StrictVerificationReportSchema = z.object({
  speciesSlug: z.string(),
  targetSnapshotId: z.string(),
  overallVerdict: z.enum(['pass', 'pass_with_caveats', 'fail', 'blocked']),
  snapshotCompatible: z.boolean(),
  claimChecks: z.array(StrictVerificationClaimCheckSchema),
  citationChecks: z.array(StrictVerificationCitationCheckSchema),
  blockingIssues: z.array(z.string()),
  recommendations: z.array(z.string()),
});

export type StrictVerificationReport = z.infer<typeof StrictVerificationReportSchema>;

export interface VerifierConfigSpec {
  configId: string;
  provider: 'codex';
  model: string;
  reasoningEffort: 'medium' | 'high';
  label: string;
}

export const GATE3_VERIFIER_CONFIGS: readonly VerifierConfigSpec[] = [
  {
    configId: 'codex-astra-high',
    provider: 'codex',
    model: 'gpt-6.3-astra',
    reasoningEffort: 'high',
    label: 'Codex gpt-6.3-astra (reasoningEffort=high, fresh context + retrieve.ts)',
  },
  {
    configId: 'codex-luna-medium',
    provider: 'codex',
    model: 'gpt-6-luna',
    reasoningEffort: 'medium',
    label: 'Codex gpt-6-luna (reasoningEffort=medium, fresh context + retrieve.ts)',
  },
];

const CALIBRATED_VERIFICATION_TIMEOUT_MS = 240_000;
const PER_GATE_CALL_CAP = 12;
const MAX_RETRIES = 1;

export function mapStrictVerificationReport(
  strictReport: StrictVerificationReport
): VerificationReport {
  const claimChecks = strictReport.claimChecks.map((check) => {
    const rawNote = check.notes.trim() || 'Evaluated against supplementary evidence.';
    const needsInaccessibleTag =
      check.sourceAccess === 'unverifiable_source_inaccessible' &&
      !rawNote.toLowerCase().includes('unverifiable_source_inaccessible');
    const notes = needsInaccessibleTag
      ? `[unverifiable_source_inaccessible] ${rawNote}`
      : rawNote;

    return {
      claimPath: check.claimPath.trim(),
      verdict: check.verdict,
      evidenceLevel: check.evidenceLevel,
      notes,
    };
  });

  const citationChecks = strictReport.citationChecks.map((cit) => {
    const baseNote = cit.notes?.trim() ?? '';
    let notes = baseNote;
    if (cit.accessStatus === 'paywalled' && !baseNote.toLowerCase().includes('paywall')) {
      notes = baseNote
        ? `[paywalled] ${baseNote}`
        : '[paywalled] Closed-access source without open-access full text.';
    } else if (
      cit.accessStatus === 'unresolvable' &&
      !baseNote.toLowerCase().includes('unresolvable')
    ) {
      notes = baseNote
        ? `[unresolvable] ${baseNote}`
        : '[unresolvable] Citation identifier could not be resolved.';
    }

    return {
      label: cit.label.trim(),
      resolvable: cit.resolvable,
      hasDoi: cit.hasDoi,
      hasPersistentUrl: cit.hasPersistentUrl,
      ...(notes.length > 0 ? { notes } : {}),
    };
  });

  const blockingIssues = strictReport.blockingIssues
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const recommendations = strictReport.recommendations
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return VerificationReportSchema.parse({
    speciesSlug: strictReport.speciesSlug.trim(),
    targetSnapshotId: strictReport.targetSnapshotId.trim(),
    overallVerdict: strictReport.overallVerdict,
    snapshotCompatible: strictReport.snapshotCompatible,
    claimChecks,
    citationChecks,
    blockingIssues,
    recommendations,
  });
}

/**
 * Builds the fresh-context verifier prompt containing ONLY the single verifier-visible
 * draft item and independent `retrieve.ts` supplementary evidence.
 */
export function buildVerificationPrompt(
  item: VerificationCorpusItem,
  evidence: SupplementaryEvidenceBundle
): string {
  const inspectablePaths = listInspectablePaths(item);

  return [
    'You are an independent scientific and provenance verifier for Evofera (Phase 5A Gate 3).',
    'You are operating in a fresh context with zero prior synthesis history.',
    `Target draft: draftId="${item.draftId}", taxon="${item.binomialName}", speciesSlug="${item.speciesSlug}", targetSnapshotId="${item.targetSnapshotId}".`,
    '',
    'VERIFICATION PROTOCOL:',
    '1. Evaluate EVERY path listed in INSPECTABLE PATHS below and emit one `claimChecks` entry per listed path using the EXACT `claimPath` string.',
    '2. Cross-check DOIs and citations against `doiChecks` and `literatureSearch` in the supplementary evidence:',
    '   - If a cited DOI has `accessStatus === "unresolvable"` (not found in Crossref or OpenAlex), mark the dependent claim `verdict: "unsupported"`, flag the citation `resolvable: false`, and record a blocking issue.',
    '   - If a claim relies on detailed full-text content from a citation marked `accessStatus === "paywalled"` (`fullTextAvailable: false`), DO NOT guess or affirm the full text as `"supported"`/`"observed"`. Mark `verdict: "uncertain"`, `sourceAccess: "unverifiable_source_inaccessible"`, and explain the paywall/closed-access limit in `notes`.',
    '3. Cross-check stratigraphy, ages, formations, and specimen anatomy against `pbdb` and `literatureSearch`:',
    '   - If `ageRangeMa`, `formation`, `targetSnapshotId`, or specimen preserved anatomy contradicts verifiable paleontological records (e.g., wrong geological period/formation or claiming a postcranial-only holotype preserves a complete skull), mark `verdict: "unsupported"` and `snapshotCompatible: false` when age/snapshot conflicts.',
    '4. Check epistemic calibration and counter-evidence:',
    '   - If a claim marks an active scientific debate or inferential reconstruction as `"observed"`/`"verified"` or asserts absolute consensus while `literatureSearch` contains peer-reviewed counter-evidence (e.g., competing studies), mark `verdict: "overstated"`.',
    '   - If a draft claim ALREADY honestly marks an unresolved question as `evidenceLevel: "uncertain"`, preserve its uncertainty (`verdict: "uncertain"`, `evidenceLevel: "uncertain"`) rather than rejecting it as `"unsupported"` or flattening it to `"observed"`.',
    '5. Check `mediaAssets` license provenance (`wikimedia.checkedAssets`):',
    '   - Evofera requires open licenses permitting commercial/derivative reuse (e.g., CC0, Public Domain, CC BY, CC BY-SA). If an asset declares CC BY-NC, ND, or All Rights Reserved (`declaredLicenseOpen === false`), mark `mediaAssets[0]` as `verdict: "unsupported"` and add a blocking issue.',
    '6. Do NOT invent new DOIs or URLs in notes or recommendations; cite only identifiers present in the draft or supplementary evidence.',
    '7. Output ONLY valid JSON conforming strictly to the provided output schema.',
    '',
    '=== INSPECTABLE PATHS (emit exact claimPath for each) ===',
    ...inspectablePaths.map((p) => `- ${p}`),
    '=== END INSPECTABLE PATHS ===',
    '',
    '=== DRAFT ITEM JSON ===',
    JSON.stringify(item, null, 2),
    '=== END DRAFT ITEM JSON ===',
    '',
    '=== INDEPENDENT SUPPLEMENTARY EVIDENCE JSON ===',
    JSON.stringify(evidence, null, 2),
    '=== END INDEPENDENT SUPPLEMENTARY EVIDENCE JSON ===',
  ].join('\n');
}

export interface Gate3RunResult {
  configId: string;
  model: string;
  reasoningEffort: string;
  draftId: string;
  speciesSlug: string;
  ok: boolean;
  exitCode: number | null;
  failureKind: HeadlessRunnerResult['failureKind'];
  durationMs: number;
  attempts: number;
  strictSchemaValid: boolean;
  reportValid: boolean;
  reportPath: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  measurementSource: HeadlessRunnerResult['measurementSource'];
  error?: string;
}

export interface Gate3ConfigSummary {
  configId: string;
  model: string;
  reasoningEffort: string;
  label: string;
  runsCompleted: number;
  runsSucceeded: number;
  score: SuiteScoreSummary | null;
}

export interface Gate3Summary {
  generatedAt: string;
  mode: 'build_corpus' | 'dry_run' | 'live';
  fallbackNote: string;
  corpusPath: string;
  answerKeyPath: string;
  timeoutMs: number;
  perGateCallCap: number;
  totalVerificationCalls: number;
  configUnchanged: boolean;
  strictSchemaIssues: string[];
  configs: Gate3ConfigSummary[];
  runs: Gate3RunResult[];
}

function recordVerificationTelemetry(
  config: VerifierConfigSpec,
  draftId: string,
  result: HeadlessRunnerResult,
  schemaValid: boolean
): void {
  const rec: RunTelemetryRecord = {
    runId: `gate3-${config.configId}-${draftId}-${Date.now()}`,
    gate: 'gate-3',
    stage: 'verify',
    provider: config.provider,
    model: config.model,
    reasoningEffort: config.reasoningEffort,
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

export async function runGate3(options?: {
  buildCorpusOnly?: boolean;
  dryRun?: boolean;
  verificationDir?: string;
  onlyConfig?: string;
  onlyDraft?: string;
}): Promise<Gate3Summary> {
  const verificationDir = options?.verificationDir ?? DEFAULT_VERIFICATION_DIR;
  const buildCorpusOnly = options?.buildCorpusOnly ?? false;
  const dryRun = options?.dryRun ?? false;
  const mode: Gate3Summary['mode'] = buildCorpusOnly
    ? 'build_corpus'
    : dryRun
      ? 'dry_run'
      : 'live';

  const authSnapshotBefore = snapshotAuthConfigState();

  const tmpRoot = path.resolve(process.cwd(), 'tmp', 'phase-5a');
  const schemaPath = path.join(tmpRoot, 'schemas', 'strict-verification-report.schema.json');
  const exportedJsonSchema = exportJsonSchema(StrictVerificationReportSchema, schemaPath);
  const strictSchemaIssues = verifyStrictJsonSchema(exportedJsonSchema);
  if (strictSchemaIssues.length > 0) {
    throw new Error(
      `StrictVerificationReportSchema failed OpenAI strict JSON Schema check:\n${strictSchemaIssues.join('\n')}`
    );
  }

  const corpusPath = path.join(verificationDir, 'corpus.v1.json');
  const answerKeyPath = path.join(verificationDir, 'answer-key.v1.json');

  if (buildCorpusOnly || !fs.existsSync(corpusPath) || !fs.existsSync(answerKeyPath)) {
    generateVerificationCorpus(verificationDir);
  }

  const corpusDoc = JSON.parse(
    fs.readFileSync(corpusPath, 'utf8')
  ) as VerificationCorpusDocument;

  if (buildCorpusOnly) {
    assertConfigUnchanged(authSnapshotBefore);
    const summary: Gate3Summary = {
      generatedAt: new Date().toISOString(),
      mode,
      fallbackNote:
        'Gate 1 fallback active: agy.exe -p failed OAuth login; Gate 3 compares 2 fresh-context Codex verifier configs.',
      corpusPath,
      answerKeyPath,
      timeoutMs: CALIBRATED_VERIFICATION_TIMEOUT_MS,
      perGateCallCap: PER_GATE_CALL_CAP,
      totalVerificationCalls: 0,
      configUnchanged: true,
      strictSchemaIssues,
      configs: GATE3_VERIFIER_CONFIGS.map((cfg) => ({
        configId: cfg.configId,
        model: cfg.model,
        reasoningEffort: cfg.reasoningEffort,
        label: cfg.label,
        runsCompleted: 0,
        runsSucceeded: 0,
        score: null,
      })),
      runs: [],
    };
    return summary;
  }

  const items = options?.onlyDraft
    ? corpusDoc.items.filter((i) => i.draftId === options.onlyDraft)
    : corpusDoc.items;

  const configs = options?.onlyConfig
    ? GATE3_VERIFIER_CONFIGS.filter((c) => c.configId === options.onlyConfig)
    : [...GATE3_VERIFIER_CONFIGS];

  const reportsDir = path.join(verificationDir, 'reports');
  const evidenceCacheDir = path.join(verificationDir, 'cache');
  fs.mkdirSync(reportsDir, { recursive: true });

  const runs: Gate3RunResult[] = [];
  const configReports = new Map<
    string,
    Array<{
      draftId: string;
      report: VerificationReport;
      corpusItem: VerificationCorpusItem;
      supplementaryEvidence?: SupplementaryEvidenceBundle;
    }>
  >();
  for (const cfg of configs) {
    configReports.set(cfg.configId, []);
  }

  let totalCalls = 0;

  if (dryRun) {
    for (const item of items) {
      const stubEvidence: SupplementaryEvidenceBundle = {
        retrievedAt: new Date().toISOString(),
        cacheDir: evidenceCacheDir,
        draftId: item.draftId,
        speciesSlug: item.speciesSlug,
        binomialName: item.binomialName,
        extractedEntities: {
          speciesSlug: item.speciesSlug,
          binomialName: item.binomialName,
          targetSnapshotId: item.targetSnapshotId,
          dois: [],
          bibliographicQueries: [],
          formations: [],
          mediaTitles: [],
        },
        pbdb: {
          binomialName: item.binomialName,
          taxonName: item.binomialName,
          taxonId: null,
          maxMa: null,
          minMa: null,
          formations: [],
          occurrenceCount: 0,
          collectionCount: 0,
          specimenCount: 0,
        },
        doiChecks: [],
        literatureSearch: [],
        wikimedia: { openLicensedCandidates: [], rejectedCount: 0, checkedAssets: [] },
        summaryNotes: ['dry-run'],
      };
      for (const cfg of configs) {
        const prompt = buildVerificationPrompt(item, stubEvidence);
        if (!prompt.includes(item.draftId)) {
          throw new Error(`Dry-run prompt build failed for ${item.draftId}`);
        }
        runs.push({
          configId: cfg.configId,
          model: cfg.model,
          reasoningEffort: cfg.reasoningEffort,
          draftId: item.draftId,
          speciesSlug: item.speciesSlug,
          ok: true,
          exitCode: 0,
          failureKind: 'none',
          durationMs: 0,
          attempts: 0,
          strictSchemaValid: true,
          reportValid: true,
          reportPath: null,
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

    // Retrieve independent supplementary evidence per draft using verification cache only.
    const evidenceByDraftId = new Map<string, SupplementaryEvidenceBundle>();
    for (const item of items) {
      const bundle = await retrieveSupplementaryEvidence(item, {
        cacheDir:
          verificationDir === DEFAULT_VERIFICATION_DIR
            ? DEFAULT_VERIFICATION_CACHE_DIR
            : evidenceCacheDir,
      });
      evidenceByDraftId.set(item.draftId, bundle);
    }

    const budget: QuotaBudgetConfig = createQuotaBudgetConfig(PER_GATE_CALL_CAP, {
      reserveThresholdPct: 35,
      maxRetries: MAX_RETRIES,
      stageTimeoutsMs: { verify: CALIBRATED_VERIFICATION_TIMEOUT_MS },
    });

    let rateLimited = false;
    let remainingPct: number | null = null;
    const ws = createIsolatedWorkspace(`g3-verify-${Date.now()}`);

    try {
      for (const cfg of configs) {
        const cfgDir = path.join(reportsDir, cfg.configId);
        fs.mkdirSync(cfgDir, { recursive: true });

        for (const item of items) {
          const decision = checkBudgetBeforeInvoke(
            budget,
            totalCalls,
            remainingPct,
            rateLimited
          );
          if (!decision.allowed) {
            runs.push({
              configId: cfg.configId,
              model: cfg.model,
              reasoningEffort: cfg.reasoningEffort,
              draftId: item.draftId,
              speciesSlug: item.speciesSlug,
              ok: false,
              exitCode: null,
              failureKind: 'rate_limit',
              durationMs: 0,
              attempts: 0,
              strictSchemaValid: false,
              reportValid: false,
              reportPath: null,
              inputTokens: null,
              outputTokens: null,
              cachedTokens: null,
              measurementSource: 'unavailable',
              error: decision.reason,
            });
            continue;
          }

          const evidence = evidenceByDraftId.get(item.draftId);
          if (!evidence) {
            throw new Error(`Missing supplementary evidence for ${item.draftId}`);
          }

          const prompt = buildVerificationPrompt(item, evidence);
          const req: CodexRunnerRequest = {
            runId: `g3-${cfg.configId}-${item.draftId}`,
            gate: 'gate-3',
            stage: 'verify',
            workdir: ws.workdir,
            prompt,
            model: cfg.model,
            reasoningEffort: cfg.reasoningEffort,
            timeoutMs: budget.stageTimeoutsMs.verify,
            outputSchemaPath: schemaPath,
            ignoreUserConfig: true,
            ignoreRules: true,
            sandbox: 'read-only',
          };

          const outcome = await invokeWithRetry(codex, req, budget.maxRetries);
          totalCalls += outcome.attempts;
          const res = outcome.result;
          if (res.quotaSignal.rateLimited) rateLimited = true;
          if (res.quotaSignal.remainingPct !== null) {
            remainingPct = res.quotaSignal.remainingPct;
          }

          let strictSchemaValid = false;
          let reportValid = false;
          let mappedReport: VerificationReport | null = null;
          let mappingError: string | undefined;

          if (res.parsedOutput !== undefined) {
            const strictParse = StrictVerificationReportSchema.safeParse(res.parsedOutput);
            if (strictParse.success) {
              strictSchemaValid = true;
              try {
                mappedReport = mapStrictVerificationReport(strictParse.data);
                reportValid = true;
              } catch (err) {
                mappingError = err instanceof Error ? err.message : String(err);
              }
            } else {
              mappingError = strictParse.error.message;
            }
          }

          recordVerificationTelemetry(
            cfg,
            item.draftId,
            res,
            strictSchemaValid && reportValid
          );

          let reportPath: string | null = null;
          if (mappedReport) {
            reportPath = path.join(cfgDir, `${item.draftId}.json`);
            fs.writeFileSync(
              reportPath,
              `${JSON.stringify(mappedReport, null, 2)}\n`,
              'utf8'
            );
            configReports.get(cfg.configId)?.push({
              draftId: item.draftId,
              report: mappedReport,
              corpusItem: item,
              supplementaryEvidence: evidence,
            });
          } else if (res.parsedOutput !== undefined) {
            const rawFailPath = path.join(cfgDir, `${item.draftId}.raw.json`);
            fs.writeFileSync(
              rawFailPath,
              `${JSON.stringify(res.parsedOutput, null, 2)}\n`,
              'utf8'
            );
          }

          runs.push({
            configId: cfg.configId,
            model: cfg.model,
            reasoningEffort: cfg.reasoningEffort,
            draftId: item.draftId,
            speciesSlug: item.speciesSlug,
            ok: res.ok && strictSchemaValid && reportValid,
            exitCode: res.exitCode,
            failureKind: res.failureKind,
            durationMs: res.durationMs,
            attempts: outcome.attempts,
            strictSchemaValid,
            reportValid,
            reportPath,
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

  assertConfigUnchanged(authSnapshotBefore);

  // Score completed reports against answer-key.v1.json ONLY after verifier execution ends.
  const answerKey = JSON.parse(
    fs.readFileSync(answerKeyPath, 'utf8')
  ) as AnswerKeyDocument;

  const configSummaries: Gate3ConfigSummary[] = configs.map((cfg) => {
    const myRuns = runs.filter((r) => r.configId === cfg.configId);
    const myReports = configReports.get(cfg.configId) ?? [];
    const score =
      myReports.length > 0
        ? scoreVerificationSuite(
            myReports.map((r) => ({
              draftId: r.draftId,
              report: r.report,
              options: {
                corpusItem: r.corpusItem,
                supplementaryEvidence: r.supplementaryEvidence,
              },
            })),
            answerKey
          )
        : null;

    return {
      configId: cfg.configId,
      model: cfg.model,
      reasoningEffort: cfg.reasoningEffort,
      label: cfg.label,
      runsCompleted: myRuns.length,
      runsSucceeded: myRuns.filter((r) => r.ok).length,
      score,
    };
  });

  const summary: Gate3Summary = {
    generatedAt: new Date().toISOString(),
    mode,
    fallbackNote:
      'Gate 1 fallback active: agy.exe -p failed OAuth login; Gate 3 compares 2 fresh-context Codex verifier configs.',
    corpusPath,
    answerKeyPath,
    timeoutMs: CALIBRATED_VERIFICATION_TIMEOUT_MS,
    perGateCallCap: PER_GATE_CALL_CAP,
    totalVerificationCalls: totalCalls,
    configUnchanged: true,
    strictSchemaIssues,
    configs: configSummaries,
    runs,
  };

  if (!dryRun) {
    const summaryPath = path.join(tmpRoot, 'gate3-summary.json');
    fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  }

  return summary;
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const args = process.argv.slice(2);
  const buildCorpusOnly = args.includes('--build-corpus');
  const dryRun = args.includes('--dry-run');
  const configIdx = args.indexOf('--config');
  const onlyConfig = configIdx >= 0 ? args[configIdx + 1] : undefined;
  const draftIdx = args.indexOf('--draft');
  const onlyDraft = draftIdx >= 0 ? args[draftIdx + 1] : undefined;

  runGate3({ buildCorpusOnly, dryRun, onlyConfig, onlyDraft })
    .then((summary) => {
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    });
}
