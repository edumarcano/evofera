import type {
  QuotaSignal,
  RunnerProvider,
  TelemetryMeasurementSource,
  WorkItemStage,
} from '../types';

export type RunnerFailureKind =
  | 'none'
  | 'transient_transport'
  | 'auth'
  | 'schema'
  | 'timeout'
  | 'rate_limit'
  | 'unknown';

export interface HeadlessRunnerRequest {
  runId: string;
  gate: string;
  stage: WorkItemStage;
  workdir: string;
  prompt: string;
  model?: string;
  reasoningEffort?: string;
  timeoutMs: number;
  outputSchemaPath?: string;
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
  quotaSignal: QuotaSignal;
  measurementSource: TelemetryMeasurementSource;
  error?: string;
}

export interface HeadlessRunnerHealth {
  ok: boolean;
  detail: string;
}

export interface HeadlessRunner {
  readonly provider: RunnerProvider;
  healthCheck(): Promise<HeadlessRunnerHealth>;
  invoke(request: HeadlessRunnerRequest): Promise<HeadlessRunnerResult>;
}

export interface InvokeWithRetryOutcome {
  result: HeadlessRunnerResult;
  attempts: number;
}

export async function invokeWithRetry(
  runner: HeadlessRunner,
  request: HeadlessRunnerRequest,
  maxRetries: number = 1
): Promise<InvokeWithRetryOutcome> {
  const boundedRetries = Math.max(0, Math.min(1, maxRetries));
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
