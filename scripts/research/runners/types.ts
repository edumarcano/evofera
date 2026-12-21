import type {
  ModelConfig,
  PipelineStage,
  QuotaSignal,
  ReasoningEffort,
  TelemetryMeasurementSource,
  WorkerRole,
} from '../types';

export type RunnerFailureKind =
  | 'none'
  | 'auth_error'
  | 'rate_limit'
  | 'budget_exhausted'
  | 'transient_transport'
  | 'schema_error'
  | 'timeout'
  | 'unknown';

export interface HeadlessRunnerRequest {
  runId: string;
  stage: PipelineStage;
  role: WorkerRole;
  speciesSlug?: string;
  prompt: string;
  model?: string;
  reasoningEffort?: ReasoningEffort;
  timeoutMs?: number;
  outputSchemaPath?: string;
  outputSchema?: Record<string, unknown>;
}

export interface HeadlessRunnerResult {
  ok: boolean;
  failureKind: RunnerFailureKind;
  exitCode: number | null;
  durationMs: number;
  rawStdout: string;
  rawStderr: string;
  parsedOutput?: unknown;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  totalTokens: number | null;
  quotaSignal: QuotaSignal;
  measurementSource: TelemetryMeasurementSource;
  configUnchanged: boolean;
  ownerInterventionRequired: boolean;
  workspaceDir?: string;
  error?: string;
}

export interface HeadlessRunnerHealth {
  ok: boolean;
  detail: string;
}

export interface HeadlessRunner {
  readonly provider: ModelConfig['provider'];
  healthCheck(): Promise<HeadlessRunnerHealth>;
  invoke(request: HeadlessRunnerRequest): Promise<HeadlessRunnerResult>;
}

export interface InvokeWithRetryOutcome {
  result: HeadlessRunnerResult;
  attempts: number;
}

/**
 * Retries a headless runner invocation ONLY on `transient_transport` failures,
 * bounded to `maxRetries` (default 1, clamped to [0, 1]).
 * Auth errors, rate limits, schema errors, timeouts, and unknown errors never retry.
 */
export async function invokeWithRetry(
  runner: HeadlessRunner,
  request: HeadlessRunnerRequest,
  maxRetries: number = 1
): Promise<InvokeWithRetryOutcome> {
  const boundedRetries = Math.max(0, Math.min(1, Math.trunc(maxRetries)));
  let attempts = 0;

  while (true) {
    attempts += 1;
    const result = await runner.invoke(request);

    if (result.ok) {
      return { result, attempts };
    }

    const canRetry =
      result.failureKind === 'transient_transport' && attempts <= boundedRetries;
    if (!canRetry) {
      return { result, attempts };
    }
  }
}
