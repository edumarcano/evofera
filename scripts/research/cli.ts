import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONTENT_REGISTRY,
  validateContentRegistryStructure,
  type ContentRegistry,
} from '../../src/content/registry';
import type { SpeciesBundle } from '../../src/lib/schemas/science';
import type { DnsLookupFn } from './ingest/primary-fetch';
import {
  DEFAULT_BUNDLES_DIR,
  DEFAULT_EVIDENCE_ROOT,
  DEFAULT_PUBLIC_DIR,
  promoteVerifiedSpecies,
  type PromoteSpeciesResult,
} from './integrate/promoter';
import { StrictImpactAssessmentSchema } from './investigate/impact';
import { getRunDir, loadRunState, saveRunStateAtomic } from './orchestrator/state';
import { CodexRunner } from './runners/codex-runner';
import type { HeadlessRunner, HeadlessRunnerHealth } from './runners/types';
import { SeedDossierSchema, type SeedDossier } from './schemas/dossier';
import { ResearchDraftSchema, type ResearchDraft } from './schemas/draft';
import {
  ClaimTraceabilitySchema,
  SourcesManifestSchema,
  type ClaimTraceability,
  type SourcesManifest,
} from './schemas/evidence';
import { StrictSpanishLocalizationSchema } from './schemas/localization';
import { toStrictOpenAiJsonSchema, verifyStrictJsonSchema } from './schemas/strict';
import {
  StrictVerificationReportSchema,
  VerificationReportSchema,
  type VerificationReport,
} from './schemas/verification';
import { StrictSynthesisDraftSchema } from './schemas/draft';
import {
  DEFAULT_AUDITS_DIR,
  DEFAULT_PIPELINE_RUNS_ROOT,
  DEFAULT_RESEARCH_CACHE_DIR,
  inspectRunStatus,
  resumeRun,
  runAddSpeciesWorkflow,
  runAuditExistingWorkflow,
  runBatchAddWorkflow,
  runInvestigatePaperWorkflow,
} from './workflows/runner';

export type CliCommand =
  | 'add'
  | 'batch'
  | 'audit'
  | 'investigate'
  | 'status'
  | 'resume'
  | 'integrate'
  | 'health';

export interface ParsedCliArgs {
  command: CliCommand;
  binomial?: string;
  slug?: string;
  snapshot?: string;
  region?: string;
  sourceUrls: string[];
  seedDossier?: string;
  maxRevisions?: number;
  maxCalls?: number;
  maxTokens?: number;
  extendCalls?: number;
  extendTokens?: number;
  strictNoCaveats?: boolean;
  promote?: boolean;
  stageOnly?: boolean;
  manifest?: string;
  concurrency?: number;
  species?: string;
  applyFix: boolean;
  url?: string;
  doi?: string;
  file?: string;
  applyUpdate: boolean;
  run?: string;
  retryFailed: boolean;
  verifyBuild: boolean;
  allowUpdate?: boolean;
  json: boolean;
}

export class CliUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CliUsageError';
  }
}

export interface HealthCheckItemResult {
  ok: boolean;
  detail: string;
}

export interface HealthCheckSummary {
  ok: boolean;
  checkedAt: string;
  checks: {
    node: HealthCheckItemResult;
    codex: HealthCheckItemResult;
    strictSchemas: HealthCheckItemResult;
    unpdf: HealthCheckItemResult;
    contentRegistry: HealthCheckItemResult;
  };
}

export interface CliRuntimeDeps {
  runner?: HeadlessRunner;
  fetchImpl?: typeof fetch;
  lookupImpl?: DnsLookupFn;
  cacheRoot?: string;
  runsRoot?: string;
  bundlesDir?: string;
  evidenceRoot?: string;
  auditDir?: string;
  publicDir?: string;
  registry?: ContentRegistry;
  codexHealthCheck?: () => Promise<HeadlessRunnerHealth>;
  verifyBuildFn?: () => { ok: boolean; detail: string };
  spawnSyncFn?: typeof spawnSync;
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
}

const VALID_COMMANDS: ReadonlySet<string> = new Set([
  'add',
  'batch',
  'audit',
  'investigate',
  'status',
  'resume',
  'integrate',
  'health',
]);

const BOOLEAN_FLAGS: ReadonlySet<string> = new Set([
  'strict-no-caveats',
  'promote',
  'stage-only',
  'apply-fix',
  'apply-update',
  'retry-failed',
  'verify-build',
  'allow-update',
  'json',
]);

const VALUE_FLAGS: ReadonlySet<string> = new Set([
  'binomial',
  'slug',
  'snapshot',
  'region',
  'source-url',
  'seed-dossier',
  'max-revisions',
  'max-calls',
  'max-tokens',
  'extend-calls',
  'extend-tokens',
  'manifest',
  'concurrency',
  'species',
  'url',
  'doi',
  'file',
  'run',
]);

function parsePositiveIntArg(raw: string, flagName: string): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) {
    throw new CliUsageError(
      `Invalid value "${raw}" for --${flagName}: expected a non-negative integer.`
    );
  }
  return num;
}

export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  if (argv.length === 0) {
    throw new CliUsageError(
      'Missing subcommand. Expected one of: add, batch, audit, investigate, status, resume, integrate, health.'
    );
  }

  const [rawCommand, ...rest] = argv;
  if (!VALID_COMMANDS.has(rawCommand)) {
    throw new CliUsageError(
      `Unknown subcommand "${rawCommand}". Expected one of: add, batch, audit, investigate, status, resume, integrate, health.`
    );
  }

  const parsed: ParsedCliArgs = {
    command: rawCommand as CliCommand,
    sourceUrls: [],
    applyFix: false,
    applyUpdate: false,
    retryFailed: false,
    verifyBuild: false,
    json: false,
  };

  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token.startsWith('--')) {
      throw new CliUsageError(`Unexpected positional argument "${token}".`);
    }

    const eqIdx = token.indexOf('=');
    const flagName = eqIdx >= 0 ? token.slice(2, eqIdx) : token.slice(2);
    const inlineVal = eqIdx >= 0 ? token.slice(eqIdx + 1) : undefined;

    if (BOOLEAN_FLAGS.has(flagName)) {
      const boolVal =
        inlineVal === undefined
          ? true
          : inlineVal === 'true'
            ? true
            : inlineVal === 'false'
              ? false
              : (() => {
                  throw new CliUsageError(
                    `Invalid boolean "${inlineVal}" for --${flagName}.`
                  );
                })();
      switch (flagName) {
        case 'strict-no-caveats':
          parsed.strictNoCaveats = boolVal;
          break;
        case 'promote':
          parsed.promote = boolVal;
          break;
        case 'stage-only':
          parsed.stageOnly = boolVal;
          break;
        case 'apply-fix':
          parsed.applyFix = boolVal;
          break;
        case 'apply-update':
          parsed.applyUpdate = boolVal;
          break;
        case 'retry-failed':
          parsed.retryFailed = boolVal;
          break;
        case 'verify-build':
          parsed.verifyBuild = boolVal;
          break;
        case 'allow-update':
          parsed.allowUpdate = boolVal;
          break;
        case 'json':
          parsed.json = boolVal;
          break;
      }
      continue;
    }

    if (!VALUE_FLAGS.has(flagName)) {
      throw new CliUsageError(`Unknown flag "--${flagName}".`);
    }

    const value = inlineVal !== undefined ? inlineVal : rest[++i];
    if (value === undefined || (inlineVal === undefined && value.startsWith('--'))) {
      throw new CliUsageError(`Flag "--${flagName}" requires a value.`);
    }

    switch (flagName) {
      case 'binomial':
        parsed.binomial = value;
        break;
      case 'slug':
        parsed.slug = value;
        break;
      case 'snapshot':
        parsed.snapshot = value;
        break;
      case 'region':
        parsed.region = value;
        break;
      case 'source-url':
        parsed.sourceUrls.push(value);
        break;
      case 'seed-dossier':
        parsed.seedDossier = value;
        break;
      case 'max-revisions':
        parsed.maxRevisions = parsePositiveIntArg(value, flagName);
        break;
      case 'max-calls':
        parsed.maxCalls = parsePositiveIntArg(value, flagName);
        break;
      case 'max-tokens':
        parsed.maxTokens = parsePositiveIntArg(value, flagName);
        break;
      case 'extend-calls':
        parsed.extendCalls = parsePositiveIntArg(value, flagName);
        break;
      case 'extend-tokens':
        parsed.extendTokens = parsePositiveIntArg(value, flagName);
        break;
      case 'manifest':
        parsed.manifest = value;
        break;
      case 'concurrency':
        parsed.concurrency = parsePositiveIntArg(value, flagName);
        break;
      case 'species':
        parsed.species = value;
        break;
      case 'url':
        parsed.url = value;
        break;
      case 'doi':
        parsed.doi = value;
        break;
      case 'file':
        parsed.file = value;
        break;
      case 'run':
        parsed.run = value;
        break;
    }
  }

  return parsed;
}

export async function runHealthCheck(
  deps: Pick<CliRuntimeDeps, 'codexHealthCheck' | 'registry'> = {}
): Promise<HealthCheckSummary> {
  const nodeVersion = process.versions.node;
  const nodeMajor = Number(nodeVersion.split('.')[0] ?? 0);
  const nodeCheck: HealthCheckItemResult = {
    ok: Number.isInteger(nodeMajor) && nodeMajor >= 24,
    detail: `Node ${nodeVersion} (requires >= 24.0.0)`,
  };

  let codexCheck: HealthCheckItemResult;
  try {
    const health = deps.codexHealthCheck
      ? await deps.codexHealthCheck()
      : await new CodexRunner().healthCheck();
    codexCheck = {
      ok: health.ok,
      detail: health.detail,
    };
  } catch (err) {
    codexCheck = {
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  let strictSchemasCheck: HealthCheckItemResult;
  try {
    const schemas = [
      ['StrictSynthesisDraftSchema', StrictSynthesisDraftSchema],
      ['StrictVerificationReportSchema', StrictVerificationReportSchema],
      ['StrictSpanishLocalizationSchema', StrictSpanishLocalizationSchema],
      ['StrictImpactAssessmentSchema', StrictImpactAssessmentSchema],
    ] as const;
    for (const [name, schema] of schemas) {
      const exported = toStrictOpenAiJsonSchema(schema);
      const verified = verifyStrictJsonSchema(exported);
      if (!verified.valid) {
        throw new Error(`${name}: ${verified.errors.join('; ')}`);
      }
    }
    strictSchemasCheck = {
      ok: true,
      detail: `Verified ${schemas.length} strict OpenAI JSON Schemas`,
    };
  } catch (err) {
    strictSchemasCheck = {
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  let unpdfCheck: HealthCheckItemResult;
  try {
    const mod = (await import('unpdf')) as Record<string, unknown>;
    const hasApi =
      typeof mod.extractText === 'function' ||
      typeof mod.getDocumentProxy === 'function';
    unpdfCheck = hasApi
      ? { ok: true, detail: 'unpdf loaded cleanly' }
      : { ok: false, detail: 'unpdf missing extractText/getDocumentProxy exports' };
  } catch (err) {
    unpdfCheck = {
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  let registryCheck: HealthCheckItemResult;
  try {
    const registry = deps.registry ?? CONTENT_REGISTRY;
    validateContentRegistryStructure(registry);
    registryCheck = {
      ok: true,
      detail: `Validated ${registry.speciesSummaries.length} species, ${registry.specimens.length} specimens`,
    };
  } catch (err) {
    registryCheck = {
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  const checks = {
    node: nodeCheck,
    codex: codexCheck,
    strictSchemas: strictSchemasCheck,
    unpdf: unpdfCheck,
    contentRegistry: registryCheck,
  };

  return {
    ok: Object.values(checks).every((c) => c.ok),
    checkedAt: new Date().toISOString(),
    checks,
  };
}

const DEFAULT_REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..'
);

export function defaultVerifyBuild(options: {
  repoRoot?: string;
  spawnSyncFn?: typeof spawnSync;
} = {}): { ok: boolean; detail: string } {
  const repoRoot = options.repoRoot ?? DEFAULT_REPO_ROOT;
  const runSpawnSync = options.spawnSyncFn ?? spawnSync;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=512',
    RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || '1',
  };
  const tscBin = path.resolve(repoRoot, 'node_modules/typescript/bin/tsc');
  const tscRes = runSpawnSync(
    process.execPath,
    ['--max-old-space-size=512', tscBin, '--noEmit'],
    { cwd: repoRoot, encoding: 'utf8', env }
  );
  if (tscRes.status !== 0) {
    const detailText = tscRes.stderr || tscRes.stdout || tscRes.error?.message || '';
    return {
      ok: false,
      detail: `tsc failed (exit ${String(tscRes.status)}): ${detailText}`,
    };
  }
  const nextBin = path.resolve(repoRoot, 'node_modules/next/dist/bin/next');
  const buildRes = runSpawnSync(process.execPath, [nextBin, 'build'], {
    cwd: repoRoot,
    encoding: 'utf8',
    env,
  });
  if (buildRes.status !== 0) {
    const detailText = buildRes.stderr || buildRes.stdout || buildRes.error?.message || '';
    return {
      ok: false,
      detail: `next build failed (exit ${String(buildRes.status)}): ${detailText}`,
    };
  }
  return { ok: true, detail: 'tsc and static next build succeeded' };
}

function runIntegrateCommand(
  args: ParsedCliArgs,
  deps: CliRuntimeDeps
): {
  ok: boolean;
  promotions: PromoteSpeciesResult[];
  buildVerification?: { ok: boolean; detail: string };
} {
  if (!args.run) {
    throw new CliUsageError('integrate requires --run <runId>.');
  }
  const runsRoot = deps.runsRoot ?? DEFAULT_PIPELINE_RUNS_ROOT;
  const runDir = getRunDir(args.run, runsRoot);
  const state = loadRunState(args.run, runsRoot);

  const artifactsRoot = path.join(runDir, 'artifacts');
  const stagedRoot = path.join(runDir, 'staged');

  let targetSlugs: string[] = [];
  if (args.species) {
    targetSlugs = [args.species];
  } else if (state) {
    targetSlugs = Object.keys(state.species);
  } else if (fs.existsSync(artifactsRoot)) {
    targetSlugs = fs
      .readdirSync(artifactsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  } else if (fs.existsSync(stagedRoot)) {
    targetSlugs = fs
      .readdirSync(stagedRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
  }

  if (targetSlugs.length === 0) {
    throw new Error(`No species artifacts found for run "${args.run}".`);
  }

  const promotions: PromoteSpeciesResult[] = [];
  for (const slug of targetSlugs) {
    const baseDir = fs.existsSync(path.join(artifactsRoot, slug, 'bundle.json'))
      ? path.join(artifactsRoot, slug)
      : path.join(stagedRoot, slug);
    const bundlePath = path.join(baseDir, 'bundle.json');
    if (!fs.existsSync(bundlePath)) {
      throw new Error(`Missing bundle.json for "${slug}" at "${bundlePath}".`);
    }

    const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as SpeciesBundle;
    const dossier = SeedDossierSchema.parse(
      JSON.parse(fs.readFileSync(path.join(baseDir, 'seed-dossier.json'), 'utf8'))
    ) as SeedDossier;
    const claimTraceability = ClaimTraceabilitySchema.parse(
      JSON.parse(fs.readFileSync(path.join(baseDir, 'claim-traceability.json'), 'utf8'))
    ) as ClaimTraceability;
    const verificationReport = VerificationReportSchema.parse(
      JSON.parse(fs.readFileSync(path.join(baseDir, 'verification-report.json'), 'utf8'))
    ) as VerificationReport;
    const sourcesManifest = SourcesManifestSchema.parse(
      JSON.parse(fs.readFileSync(path.join(baseDir, 'sources-manifest.json'), 'utf8'))
    ) as SourcesManifest;
    const draftPath = path.join(artifactsRoot, slug, 'draft.json');
    const draft = fs.existsSync(draftPath)
      ? (ResearchDraftSchema.parse(
          JSON.parse(fs.readFileSync(draftPath, 'utf8'))
        ) as ResearchDraft)
      : undefined;

    const promo = promoteVerifiedSpecies(
      {
        bundle,
        dossier,
        claimTraceability,
        verificationReport,
        sourcesManifest,
        draft,
      },
      {
        mode: args.stageOnly ? 'stage_only' : 'live',
        stageDir: path.join(stagedRoot, slug),
        runId: args.run,
        runsRoot,
        bundlesDir: deps.bundlesDir ?? DEFAULT_BUNDLES_DIR,
        evidenceRoot: deps.evidenceRoot ?? DEFAULT_EVIDENCE_ROOT,
        publicDir: deps.publicDir ?? DEFAULT_PUBLIC_DIR,
        strictNoCaveats: args.strictNoCaveats,
        allowUpdate: args.allowUpdate,
      }
    );
    promotions.push(promo);

    if (state && state.species[slug] && !args.stageOnly) {
      const now = new Date().toISOString();
      state.species[slug].workItem = {
        status: 'integrated',
        speciesSlug: slug,
        targetSnapshotId: bundle.targetSnapshotId,
        bundlePath: promo.bundlePath,
        verifiedSourceDigest: promo.verifiedSourceDigest,
        localizedBundleDigest: promo.localizedBundleDigest,
        integratedAt: now,
        updatedAt: now,
      };
      if (!state.species[slug].completedStages.includes('integrate')) {
        state.species[slug].completedStages.push('integrate');
      }
      state.species[slug].stageDigests.integrate =
        `${promo.verifiedSourceDigest}:${promo.localizedBundleDigest}`;
    }
  }

  if (state && !args.stageOnly) {
    saveRunStateAtomic(state, runsRoot);
  }

  let buildVerification: { ok: boolean; detail: string } | undefined;
  if (args.verifyBuild && !args.stageOnly) {
    buildVerification = deps.verifyBuildFn
      ? deps.verifyBuildFn()
      : defaultVerifyBuild({ spawnSyncFn: deps.spawnSyncFn });
    if (!buildVerification.ok) {
      return { ok: false, promotions, buildVerification };
    }
  }

  return { ok: true, promotions, buildVerification };
}

function writeOutput(
  stdout: (text: string) => void,
  asJson: boolean,
  payload: unknown,
  humanLines: string[]
): void {
  if (asJson) {
    stdout(`${JSON.stringify(payload, null, 2)}\n`);
  } else {
    stdout(`${humanLines.join('\n')}\n`);
  }
}

export async function main(
  argv: readonly string[],
  deps: CliRuntimeDeps = {}
): Promise<number> {
  const stdout = deps.stdout ?? ((text: string) => process.stdout.write(text));
  const stderr = deps.stderr ?? ((text: string) => process.stderr.write(text));

  let args: ParsedCliArgs;
  try {
    args = parseCliArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr(`${message}\n`);
    return 1;
  }

  const sharedOpts = {
    runId: args.run,
    runner: deps.runner,
    fetchImpl: deps.fetchImpl,
    lookupImpl: deps.lookupImpl,
    cacheRoot: deps.cacheRoot ?? DEFAULT_RESEARCH_CACHE_DIR,
    runsRoot: deps.runsRoot ?? DEFAULT_PIPELINE_RUNS_ROOT,
    bundlesDir: deps.bundlesDir,
    evidenceRoot: deps.evidenceRoot,
    auditDir: deps.auditDir ?? DEFAULT_AUDITS_DIR,
    publicDir: deps.publicDir,
    registry: deps.registry,
    maxRevisions: args.maxRevisions,
    maxCalls: args.maxCalls,
    maxTokens: args.maxTokens,
    ...(args.strictNoCaveats !== undefined
      ? { strictNoCaveats: args.strictNoCaveats }
      : {}),
    ...(args.promote !== undefined ? { promote: args.promote } : {}),
    ...(args.stageOnly !== undefined ? { stageOnly: args.stageOnly } : {}),
    ...(args.allowUpdate !== undefined ? { allowUpdate: args.allowUpdate } : {}),
  };

  try {
    if (
      args.command !== 'resume' &&
      (args.extendCalls !== undefined || args.extendTokens !== undefined)
    ) {
      throw new CliUsageError(
        '--extend-calls and --extend-tokens are only valid with the resume command.'
      );
    }
    if (args.command !== 'add' && args.seedDossier !== undefined) {
      throw new CliUsageError('--seed-dossier is only valid with the add command.');
    }
    switch (args.command) {
      case 'health': {
        const result = await runHealthCheck({
          codexHealthCheck: deps.codexHealthCheck,
          registry: deps.registry,
        });
        writeOutput(stdout, args.json, result, [
          `Evofera research health: ${result.ok ? 'OK' : 'FAILED'}`,
          ...Object.entries(result.checks).map(
            ([name, check]) => `- ${name}: ${check.ok ? 'OK' : 'FAIL'} (${check.detail})`
          ),
        ]);
        return result.ok ? 0 : 1;
      }

      case 'add': {
        if (!args.binomial || !args.snapshot || !args.region) {
          throw new CliUsageError(
            'add requires --binomial <name>, --snapshot <id>, and --region <slug>.'
          );
        }
        if (args.seedDossier !== undefined && args.seedDossier.trim().length === 0) {
          throw new CliUsageError('Flag "--seed-dossier" requires a non-empty path.');
        }
        if (args.seedDossier && args.sourceUrls.length > 0) {
          throw new CliUsageError(
            'Cannot combine --seed-dossier with --source-url.'
          );
        }
        const res = await runAddSpeciesWorkflow({
          ...sharedOpts,
          binomialName: args.binomial,
          speciesSlug: args.slug,
          targetSnapshotId: args.snapshot,
          targetRegionSlug: args.region,
          sourceUrls: args.sourceUrls.length > 0 ? args.sourceUrls : undefined,
          seedDossierPath: args.seedDossier,
        });
        writeOutput(stdout, args.json, res, [
          `Run ${res.runId} (${res.workflow}): ${res.status}`,
          `State: ${res.statePath}`,
        ]);
        return res.status === 'completed' ? 0 : 1;
      }

      case 'batch': {
        if (!args.manifest) {
          throw new CliUsageError('batch requires --manifest <path>.');
        }
        const res = await runBatchAddWorkflow({
          ...sharedOpts,
          manifestPath: args.manifest,
          maxConcurrency: args.concurrency,
        });
        writeOutput(stdout, args.json, res, [
          `Run ${res.runId} (${res.workflow}): ${res.status}`,
          `State: ${res.statePath}`,
        ]);
        return res.status === 'completed' ? 0 : 1;
      }

      case 'audit': {
        const res = await runAuditExistingWorkflow({
          ...sharedOpts,
          species: args.species ?? 'all',
          applyFix: args.applyFix,
        });
        writeOutput(stdout, args.json, res, [
          `Audit ${res.runId}: ${res.status}`,
          `Audit JSON: ${res.auditJsonPath ?? 'n/a'}`,
          `Audit MD: ${res.auditMarkdownPath ?? 'n/a'}`,
        ]);
        return res.status === 'completed' ? 0 : 1;
      }

      case 'investigate': {
        if (!args.url && !args.doi && !args.file) {
          throw new CliUsageError(
            'investigate requires one of --url <url>, --doi <doi>, or --file <path>.'
          );
        }
        const res = await runInvestigatePaperWorkflow({
          ...sharedOpts,
          url: args.url,
          doi: args.doi,
          filePath: args.file,
          speciesSlug: args.species,
          applyUpdate: args.applyUpdate,
        });
        writeOutput(stdout, args.json, res, [
          `Investigation ${res.runId}: ${res.status}`,
          `Update warranted: ${res.impactAssessment?.updateWarranted ? 'yes' : 'no'}`,
          `Audit JSON: ${res.auditJsonPath ?? 'n/a'}`,
        ]);
        return res.status === 'completed' ? 0 : 1;
      }

      case 'status': {
        if (!args.run) {
          throw new CliUsageError('status requires --run <runId>.');
        }
        const status = inspectRunStatus(args.run, {
          runsRoot: sharedOpts.runsRoot,
        });
        writeOutput(stdout, args.json, status, [
          `Run ${status.runId} (${status.workflow})`,
          `Counts: ${JSON.stringify(status.countsByStatus)}`,
        ]);
        return 0;
      }

      case 'resume': {
        if (!args.run) {
          throw new CliUsageError('resume requires --run <runId>.');
        }
        if (args.maxCalls !== undefined && args.extendCalls !== undefined) {
          throw new CliUsageError(
            'Cannot specify both --max-calls and --extend-calls on resume.'
          );
        }
        if (args.maxTokens !== undefined && args.extendTokens !== undefined) {
          throw new CliUsageError(
            'Cannot specify both --max-tokens and --extend-tokens on resume.'
          );
        }
        const res = await resumeRun(args.run, {
          ...sharedOpts,
          retryFailed: args.retryFailed,
          extendCalls: args.extendCalls,
          extendTokens: args.extendTokens,
        });
        writeOutput(stdout, args.json, res, [
          `Resumed ${res.runId}: ${res.status}`,
          `Executed stages: ${res.executedStages.length}`,
        ]);
        return res.status === 'completed' ? 0 : 1;
      }

      case 'integrate': {
        const res = runIntegrateCommand(args, deps);
        writeOutput(stdout, args.json, res, [
          `Integrated ${res.promotions.length} bundle(s)`,
          ...(res.buildVerification ? [`Build verification: ${res.buildVerification.detail}`] : []),
        ]);
        return res.ok ? 0 : 1;
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    stderr(`${message}\n`);
    return 1;
  }
}
