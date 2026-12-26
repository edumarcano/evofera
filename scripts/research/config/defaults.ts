import type {
  BudgetCaps,
  ModelConfig,
  PipelineConfig,
  PipelineStage,
  ReasoningEffort,
  StageTimeoutsMs,
  WorkerRole,
} from '../types';

/**
 * Phase 6 calibrated model defaults (codex runner; owner-approved after the 4-way
 * Ankylosaurus comparison and Waves C/D telemetry). Always resolved through
 * `resolveModelConfig` so options, env vars, or JSON config can override them.
 */
export const DEFAULT_MODEL_CONFIGS: Readonly<Record<WorkerRole, ModelConfig>> = {
  research: {
    provider: 'codex',
    model: 'gpt-6.3-astra',
    reasoningEffort: 'medium',
  },
  verify: {
    provider: 'codex',
    model: 'gpt-6.3-astra',
    reasoningEffort: 'medium',
  },
  localize: {
    provider: 'codex',
    model: 'gpt-6-luna',
    reasoningEffort: 'medium',
  },
};

export const DEFAULT_STAGE_TIMEOUTS_MS: Readonly<StageTimeoutsMs> = {
  ingest: 120_000,
  assess_impact: 120_000,
  synthesize: 240_000,
  provenance_check: 90_000,
  verify: 420_000,
  revise: 240_000,
  localize_es: 150_000,
  integrate: 90_000,
};

export const DEFAULT_MAX_REVISIONS = 2;
export const DEFAULT_MAX_FOLLOW_UP_ROUNDS = 1;
export const DEFAULT_MAX_FOLLOW_UP_REQUESTS = 3;
export const DEFAULT_MAX_CONCURRENCY = 2;
export const DEFAULT_MAX_RETRIES = 1;

export const DEFAULT_BUDGET_CAPS: Readonly<BudgetCaps> = {
  maxCalls: 24,
  maxTokens: 1_500_000,
};

export const DEFAULT_PIPELINE_CONFIG: Readonly<PipelineConfig> = {
  models: {
    research: { ...DEFAULT_MODEL_CONFIGS.research },
    verify: { ...DEFAULT_MODEL_CONFIGS.verify },
    localize: { ...DEFAULT_MODEL_CONFIGS.localize },
  },
  stageTimeoutsMs: { ...DEFAULT_STAGE_TIMEOUTS_MS },
  maxRevisions: DEFAULT_MAX_REVISIONS,
  maxFollowUpRounds: DEFAULT_MAX_FOLLOW_UP_ROUNDS,
  maxFollowUpRequests: DEFAULT_MAX_FOLLOW_UP_REQUESTS,
  maxConcurrency: DEFAULT_MAX_CONCURRENCY,
  maxRetries: DEFAULT_MAX_RETRIES,
  budget: { ...DEFAULT_BUDGET_CAPS },
};

const VALID_EFFORTS: ReadonlySet<ReasoningEffort> = new Set([
  'low',
  'medium',
  'high',
  'xhigh',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseReasoningEffort(value: unknown, sourceLabel: string): ReasoningEffort | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'string' && VALID_EFFORTS.has(value as ReasoningEffort)) {
    return value as ReasoningEffort;
  }
  throw new Error(
    `Invalid reasoningEffort "${String(value)}" from ${sourceLabel}; expected one of low, medium, high, xhigh.`
  );
}

function parseProvider(value: unknown, sourceLabel: string): ModelConfig['provider'] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === 'codex') {
    return 'codex';
  }
  throw new Error(
    `Unsupported provider "${String(value)}" from ${sourceLabel}; only "codex" is supported.`
  );
}

function parseModelOverrideObject(
  raw: unknown,
  sourceLabel: string
): Partial<ModelConfig> | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (!isRecord(raw)) {
    throw new Error(`Expected object override at ${sourceLabel}.`);
  }
  const provider = parseProvider(raw.provider, `${sourceLabel}.provider`);
  const reasoningEffort = parseReasoningEffort(
    raw.reasoningEffort,
    `${sourceLabel}.reasoningEffort`
  );
  let model: string | undefined;
  if (raw.model !== undefined) {
    if (typeof raw.model !== 'string' || raw.model.trim().length === 0) {
      throw new Error(`Invalid model "${String(raw.model)}" at ${sourceLabel}.model.`);
    }
    model = raw.model.trim();
  }
  return {
    ...(provider ? { provider } : {}),
    ...(model ? { model } : {}),
    ...(reasoningEffort ? { reasoningEffort } : {}),
  };
}

export type RoleModelOverrides = Partial<Record<WorkerRole, Partial<ModelConfig>>>;

export interface ResolveModelConfigOptions {
  env?: Record<string, string | undefined>;
  json?: string | Record<string, unknown>;
}

const ROLE_ENV_KEYS: Record<
  WorkerRole,
  { model: string; reasoningEffort: string }
> = {
  research: {
    model: 'EVOFERA_RESEARCH_MODEL',
    reasoningEffort: 'EVOFERA_RESEARCH_REASONING_EFFORT',
  },
  verify: {
    model: 'EVOFERA_VERIFY_MODEL',
    reasoningEffort: 'EVOFERA_VERIFY_REASONING_EFFORT',
  },
  localize: {
    model: 'EVOFERA_LOCALIZE_MODEL',
    reasoningEffort: 'EVOFERA_LOCALIZE_REASONING_EFFORT',
  },
};

function isRoleOverrideMap(
  value: Partial<ModelConfig> | RoleModelOverrides
): value is RoleModelOverrides {
  return 'research' in value || 'verify' in value || 'localize' in value;
}

function parseJsonOverrides(
  rawJson: string | Record<string, unknown> | undefined,
  sourceLabel: string
): Record<string, unknown> | undefined {
  if (rawJson === undefined) {
    return undefined;
  }
  const parsed: unknown = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
  if (!isRecord(parsed)) {
    throw new Error(`Expected JSON object in ${sourceLabel}.`);
  }
  return parsed;
}

/**
 * Resolves the effective ModelConfig for a worker role.
 * Precedence: explicit `overrides` > `options.json` > environment variables > provisional defaults.
 */
export function resolveModelConfig(
  role: WorkerRole,
  overrides?: Partial<ModelConfig> | RoleModelOverrides,
  options: ResolveModelConfigOptions = {}
): ModelConfig {
  const env = options.env ?? process.env;
  const base: ModelConfig = { ...DEFAULT_MODEL_CONFIGS[role] };

  const envJsonRaw = env.EVOFERA_MODEL_CONFIG_JSON?.trim();
  const envJson = envJsonRaw
    ? parseJsonOverrides(envJsonRaw, 'EVOFERA_MODEL_CONFIG_JSON')
    : undefined;
  const envJsonRole = envJson ? parseModelOverrideObject(envJson[role], `EVOFERA_MODEL_CONFIG_JSON.${role}`) : undefined;

  const envKeys = ROLE_ENV_KEYS[role];
  const envModel = env[envKeys.model]?.trim();
  const envEffort = parseReasoningEffort(
    env[envKeys.reasoningEffort]?.trim() || undefined,
    envKeys.reasoningEffort
  );

  const optionJson = parseJsonOverrides(options.json, 'options.json');
  const optionJsonRole = optionJson
    ? parseModelOverrideObject(
        isRecord(optionJson[role]) ? optionJson[role] : optionJson,
        `options.json.${role}`
      )
    : undefined;

  let explicitOverride: Partial<ModelConfig> | undefined;
  if (overrides) {
    if (isRoleOverrideMap(overrides)) {
      explicitOverride = parseModelOverrideObject(overrides[role], `overrides.${role}`);
    } else {
      explicitOverride = parseModelOverrideObject(overrides, `overrides`);
    }
  }

  return {
    provider:
      explicitOverride?.provider ??
      optionJsonRole?.provider ??
      envJsonRole?.provider ??
      base.provider,
    model:
      explicitOverride?.model ??
      optionJsonRole?.model ??
      (envModel && envModel.length > 0 ? envModel : undefined) ??
      envJsonRole?.model ??
      base.model,
    reasoningEffort:
      explicitOverride?.reasoningEffort ??
      optionJsonRole?.reasoningEffort ??
      envEffort ??
      envJsonRole?.reasoningEffort ??
      base.reasoningEffort,
  };
}

export interface PipelineConfigOverrides {
  models?: RoleModelOverrides;
  stageTimeoutsMs?: Partial<StageTimeoutsMs>;
  maxRevisions?: number;
  maxFollowUpRounds?: number;
  maxFollowUpRequests?: number;
  maxConcurrency?: number;
  maxRetries?: number;
  budget?: Partial<BudgetCaps>;
  env?: Record<string, string | undefined>;
  json?: string | Record<string, unknown>;
}

function readPositiveIntEnv(
  env: Record<string, string | undefined>,
  key: string
): number | undefined {
  const raw = env[key]?.trim();
  if (!raw) {
    return undefined;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid integer environment override ${key}="${raw}".`);
  }
  return parsed;
}

export function resolvePipelineConfig(
  overrides: PipelineConfigOverrides = {}
): PipelineConfig {
  const env = overrides.env ?? process.env;
  const jsonObj = parseJsonOverrides(overrides.json, 'options.json');

  const jsonStageTimeouts = isRecord(jsonObj?.stageTimeoutsMs)
    ? (jsonObj.stageTimeoutsMs as Partial<Record<PipelineStage, number>>)
    : undefined;
  const jsonBudget = isRecord(jsonObj?.budget)
    ? (jsonObj.budget as Partial<BudgetCaps>)
    : undefined;

  const envVerifyTimeoutMs = readPositiveIntEnv(env, 'EVOFERA_VERIFY_TIMEOUT_MS');

  return {
    models: {
      research: resolveModelConfig('research', overrides.models, { env, json: jsonObj }),
      verify: resolveModelConfig('verify', overrides.models, { env, json: jsonObj }),
      localize: resolveModelConfig('localize', overrides.models, { env, json: jsonObj }),
    },
    stageTimeoutsMs: {
      ...DEFAULT_STAGE_TIMEOUTS_MS,
      ...(envVerifyTimeoutMs && envVerifyTimeoutMs > 0
        ? { verify: envVerifyTimeoutMs }
        : {}),
      ...jsonStageTimeouts,
      ...overrides.stageTimeoutsMs,
    },
    maxRevisions:
      overrides.maxRevisions ??
      (typeof jsonObj?.maxRevisions === 'number' ? jsonObj.maxRevisions : undefined) ??
      readPositiveIntEnv(env, 'EVOFERA_MAX_REVISIONS') ??
      DEFAULT_MAX_REVISIONS,
    maxFollowUpRounds:
      overrides.maxFollowUpRounds ??
      (typeof jsonObj?.maxFollowUpRounds === 'number'
        ? jsonObj.maxFollowUpRounds
        : undefined) ??
      readPositiveIntEnv(env, 'EVOFERA_MAX_FOLLOW_UP_ROUNDS') ??
      DEFAULT_MAX_FOLLOW_UP_ROUNDS,
    maxFollowUpRequests:
      overrides.maxFollowUpRequests ??
      (typeof jsonObj?.maxFollowUpRequests === 'number'
        ? jsonObj.maxFollowUpRequests
        : undefined) ??
      readPositiveIntEnv(env, 'EVOFERA_MAX_FOLLOW_UP_REQUESTS') ??
      DEFAULT_MAX_FOLLOW_UP_REQUESTS,
    maxConcurrency:
      overrides.maxConcurrency ??
      (typeof jsonObj?.maxConcurrency === 'number' ? jsonObj.maxConcurrency : undefined) ??
      readPositiveIntEnv(env, 'EVOFERA_MAX_CONCURRENCY') ??
      DEFAULT_MAX_CONCURRENCY,
    maxRetries:
      overrides.maxRetries ??
      (typeof jsonObj?.maxRetries === 'number' ? jsonObj.maxRetries : undefined) ??
      readPositiveIntEnv(env, 'EVOFERA_MAX_RETRIES') ??
      DEFAULT_MAX_RETRIES,
    budget: {
      maxCalls:
        overrides.budget?.maxCalls ??
        jsonBudget?.maxCalls ??
        readPositiveIntEnv(env, 'EVOFERA_MAX_CALLS') ??
        DEFAULT_BUDGET_CAPS.maxCalls,
      maxTokens:
        overrides.budget?.maxTokens ??
        jsonBudget?.maxTokens ??
        readPositiveIntEnv(env, 'EVOFERA_MAX_TOKENS') ??
        DEFAULT_BUDGET_CAPS.maxTokens,
    },
  };
}
