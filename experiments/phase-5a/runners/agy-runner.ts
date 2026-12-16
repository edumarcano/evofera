import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { QuotaSignal, TelemetryMeasurementSource } from '../types';
import type {
  HeadlessRunner,
  HeadlessRunnerHealth,
  HeadlessRunnerRequest,
  HeadlessRunnerResult,
  RunnerFailureKind,
} from './types';

export const DEFAULT_AGY_BIN = 'C:\\Users\\eduma\\.gemini\\bin\\agy.exe';

export type AgyMode = 'accept-edits' | 'auto' | 'plan';
export type AgyEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface AgyRunnerOptions {
  binPath?: string;
  commandPrefixArgs?: string[];
  disableSlashCommands?: boolean;
  sandbox?: boolean;
  mode?: AgyMode;
  agent?: string;
  transientSettings?: Record<string, unknown>;
  utilityTimeoutMs?: number;
}

export interface BuildAgyPrintArgsOptions {
  prompt: string;
  model?: string;
  effort?: AgyEffort | string;
  agent?: string;
  mode?: AgyMode;
  sandbox?: boolean;
  disableSlashCommands?: boolean;
  jsonSchema?: string;
  settingsPath?: string;
  extraArgs?: string[];
}

export interface ParsedAgyStreamResult {
  ok: boolean;
  failureKind: RunnerFailureKind;
  parsedOutput?: unknown;
  finalText?: string;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  quotaSignal: QuotaSignal;
  measurementSource: TelemetryMeasurementSource;
  events: Record<string, unknown>[];
  error?: string;
}

export interface AgyUsageSnapshot {
  ok: boolean;
  failureKind: RunnerFailureKind;
  quotaSignal: QuotaSignal;
  raw?: unknown;
  error?: string;
}

export interface AgyModelInfo {
  id: string;
  label?: string;
}

export interface AgyModelsListResult {
  ok: boolean;
  failureKind: RunnerFailureKind;
  models: AgyModelInfo[];
  error?: string;
}

const AUTH_ERROR_PATTERN =
  /please sign in|not signed in|authentication required|unauthenticated|unauthorized|login required|invalid[_ ]credentials/i;
const RATE_LIMIT_PATTERN =
  /\b429\b|rate[_ -]?limit|too many requests|quota exceeded|resource_exhausted/i;
const TRANSIENT_TRANSPORT_PATTERN =
  /econnreset|etimedout|enotfound|eai_again|socket hang up|network error|\b502\b|\b503\b|\b504\b/i;
const SCHEMA_ERROR_PATTERN =
  /json[- ]schema|schema validation|invalid_json/i;

export function buildAgyPrintArgs(options: BuildAgyPrintArgsOptions): string[] {
  const args: string[] = ['-p', options.prompt, '--output-format', 'stream-json'];

  if (options.model) {
    args.push('--model', options.model);
  }
  if (options.effort) {
    args.push('--effort', options.effort);
  }
  if (options.agent) {
    args.push('--agent', options.agent);
  }
  if (options.mode) {
    args.push('--mode', options.mode);
  }
  if (options.sandbox) {
    args.push('--sandbox');
  }
  if (options.disableSlashCommands ?? true) {
    args.push('--disable-slash-commands');
  }
  if (options.jsonSchema) {
    args.push('--json-schema', options.jsonSchema);
  }
  if (options.settingsPath) {
    args.push('--settings', options.settingsPath);
  }
  if (options.extraArgs && options.extraArgs.length > 0) {
    args.push(...options.extraArgs);
  }

  return args;
}

function classifyFailureKind(
  combinedText: string,
  exitCode: number | null,
  hasErrorEvent: boolean
): { failureKind: RunnerFailureKind; rateLimited: boolean } {
  const rateLimited = RATE_LIMIT_PATTERN.test(combinedText);

  if (AUTH_ERROR_PATTERN.test(combinedText)) {
    return { failureKind: 'auth', rateLimited };
  }
  if (rateLimited) {
    return { failureKind: 'rate_limit', rateLimited: true };
  }
  if (TRANSIENT_TRANSPORT_PATTERN.test(combinedText)) {
    return { failureKind: 'transient_transport', rateLimited };
  }
  if (SCHEMA_ERROR_PATTERN.test(combinedText)) {
    return { failureKind: 'schema', rateLimited };
  }
  if (hasErrorEvent || (exitCode !== null && exitCode !== 0)) {
    return { failureKind: 'unknown', rateLimited };
  }
  return { failureKind: 'none', rateLimited };
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function extractTextFromContent(content: unknown): string | undefined {
  if (typeof content === 'string') {
    return content;
  }
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const block of content) {
      if (block && typeof block === 'object') {
        const record = block as Record<string, unknown>;
        if (typeof record.text === 'string') {
          parts.push(record.text);
        }
      }
    }
    return parts.length > 0 ? parts.join('') : undefined;
  }
  return undefined;
}

function extractUsageFromObject(
  source: Record<string, unknown>
): { inputTokens: number | null; outputTokens: number | null; cachedTokens: number | null } | null {
  const candidates = [
    source.usage,
    source.token_usage,
    source.usageMetadata,
    source.message && typeof source.message === 'object'
      ? (source.message as Record<string, unknown>).usage
      : undefined,
  ];

  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') {
      continue;
    }
    const usage = candidate as Record<string, unknown>;
    const inputTokens =
      asFiniteNumber(usage.input_tokens) ??
      asFiniteNumber(usage.inputTokens) ??
      asFiniteNumber(usage.prompt_tokens) ??
      asFiniteNumber(usage.promptTokenCount);
    const outputTokens =
      asFiniteNumber(usage.output_tokens) ??
      asFiniteNumber(usage.outputTokens) ??
      asFiniteNumber(usage.completion_tokens) ??
      asFiniteNumber(usage.candidatesTokenCount);
    const cachedTokens =
      asFiniteNumber(usage.cache_read_input_tokens) ??
      asFiniteNumber(usage.cached_tokens) ??
      asFiniteNumber(usage.cachedTokens) ??
      asFiniteNumber(usage.cachedContentTokenCount);

    if (inputTokens !== null || outputTokens !== null || cachedTokens !== null) {
      return { inputTokens, outputTokens, cachedTokens };
    }
  }

  return null;
}

function tryParseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: false };
  }
}

export function parseAgyStreamJson(
  stdout: string,
  stderr = '',
  exitCode: number | null = 0
): ParsedAgyStreamResult {
  const events: Record<string, unknown>[] = [];
  const nonJsonLines: string[] = [];
  const deltaChunks: string[] = [];

  let finalText: string | undefined;
  let structuredOutput: unknown;
  let hasStructuredOutput = false;
  let inputTokens: number | null = null;
  let outputTokens: number | null = null;
  let cachedTokens: number | null = null;
  let hasErrorEvent = false;
  const errorMessages: string[] = [];

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    const parsedLine = tryParseJson(line);
    if (!parsedLine.ok || !parsedLine.value || typeof parsedLine.value !== 'object' || Array.isArray(parsedLine.value)) {
      nonJsonLines.push(line);
      continue;
    }

    const event = parsedLine.value as Record<string, unknown>;
    events.push(event);

    const usage = extractUsageFromObject(event);
    if (usage) {
      if (usage.inputTokens !== null) inputTokens = usage.inputTokens;
      if (usage.outputTokens !== null) outputTokens = usage.outputTokens;
      if (usage.cachedTokens !== null) cachedTokens = usage.cachedTokens;
    }

    if (event.type === 'error' || event.is_error === true) {
      hasErrorEvent = true;
      const msg =
        (typeof event.error === 'string' && event.error) ||
        (event.error && typeof event.error === 'object' && typeof (event.error as Record<string, unknown>).message === 'string'
          ? ((event.error as Record<string, unknown>).message as string)
          : undefined) ||
        (typeof event.message === 'string' && event.message) ||
        (typeof event.result === 'string' && event.result) ||
        undefined;
      if (msg) {
        errorMessages.push(msg);
      }
    }

    if (event.structured_output !== undefined) {
      structuredOutput = event.structured_output;
      hasStructuredOutput = true;
    }

    if (event.type === 'result') {
      if (typeof event.result === 'string') {
        finalText = event.result;
      } else if (event.result !== undefined && event.result !== null) {
        structuredOutput = event.result;
        hasStructuredOutput = true;
      } else if (typeof event.response === 'string') {
        finalText = event.response;
      }
    } else if (event.type === 'assistant' || event.role === 'assistant') {
      const msgObj =
        event.message && typeof event.message === 'object'
          ? (event.message as Record<string, unknown>)
          : event;
      const text = extractTextFromContent(msgObj.content) ?? (typeof msgObj.text === 'string' ? msgObj.text : undefined);
      if (text !== undefined) {
        finalText = text;
      }
    } else if (event.type === 'content_block_delta') {
      const delta = event.delta;
      if (delta && typeof delta === 'object' && typeof (delta as Record<string, unknown>).text === 'string') {
        deltaChunks.push((delta as Record<string, unknown>).text as string);
      }
    } else if (typeof event.text === 'string' && !event.type) {
      finalText = event.text;
    }
  }

  if (finalText === undefined && deltaChunks.length > 0) {
    finalText = deltaChunks.join('');
  }
  if (finalText === undefined && events.length === 0 && nonJsonLines.length > 0) {
    finalText = nonJsonLines.join('\n');
  }

  let parsedOutput: unknown;
  if (hasStructuredOutput) {
    parsedOutput = structuredOutput;
  } else if (finalText !== undefined) {
    const parsedFinal = tryParseJson(finalText);
    parsedOutput = parsedFinal.ok ? parsedFinal.value : finalText;
  }

  const combinedErrorSurface = [stderr, ...errorMessages, ...nonJsonLines]
    .filter(Boolean)
    .join('\n');
  const { failureKind, rateLimited } = classifyFailureKind(
    combinedErrorSurface,
    exitCode,
    hasErrorEvent
  );

  const ok = failureKind === 'none' && !hasErrorEvent && (exitCode === null || exitCode === 0);
  const measurementSource: TelemetryMeasurementSource =
    inputTokens !== null || outputTokens !== null ? 'measured' : 'unavailable';

  const error = !ok
    ? errorMessages[0] || stderr.trim() || (nonJsonLines.length > 0 ? nonJsonLines.join('\n') : undefined) || `agy exited with code ${exitCode ?? 'null'}`
    : undefined;

  return {
    ok,
    failureKind,
    parsedOutput,
    finalText,
    inputTokens,
    outputTokens,
    cachedTokens,
    quotaSignal: {
      remainingPct: null,
      rateLimited,
      ...(rateLimited ? { note: 'Rate limit signal detected in agy output' } : {}),
    },
    measurementSource,
    events,
    ...(error ? { error } : {}),
  };
}

function extractRemainingPct(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const direct =
    asFiniteNumber(obj.remainingPct) ??
    asFiniteNumber(obj.remaining_pct) ??
    asFiniteNumber(obj.remainingPercentage) ??
    asFiniteNumber(obj.remaining_percentage) ??
    asFiniteNumber(obj.quotaRemainingPct);
  if (direct !== null) {
    return direct;
  }

  const used = asFiniteNumber(obj.usedPct) ?? asFiniteNumber(obj.used_pct);
  if (used !== null) {
    return Math.max(0, Math.min(100, 100 - used));
  }

  const fraction =
    asFiniteNumber(obj.remainingFraction) ?? asFiniteNumber(obj.remaining_fraction);
  if (fraction !== null) {
    return Math.max(0, Math.min(100, fraction * 100));
  }

  const nestedCollections = [obj.buckets, obj.quotas, obj.models];
  for (const collection of nestedCollections) {
    if (!Array.isArray(collection)) {
      continue;
    }
    const pcts = collection
      .map((item) => extractRemainingPct(item))
      .filter((val): val is number => val !== null);
    if (pcts.length > 0) {
      return Math.min(...pcts);
    }
  }

  return null;
}

export function parseAgyUsageJson(
  stdout: string,
  stderr = '',
  exitCode: number | null = 0
): AgyUsageSnapshot {
  const combined = `${stdout}\n${stderr}`.trim();
  const { failureKind, rateLimited } = classifyFailureKind(combined, exitCode, false);

  if (failureKind !== 'none' || (exitCode !== null && exitCode !== 0)) {
    return {
      ok: false,
      failureKind: failureKind === 'none' ? 'unknown' : failureKind,
      quotaSignal: {
        remainingPct: null,
        rateLimited,
        ...(combined ? { note: combined } : {}),
      },
      error: combined || `agy usage exited with code ${exitCode ?? 'null'}`,
    };
  }

  const parsed = tryParseJson(stdout);
  if (!parsed.ok) {
    return {
      ok: false,
      failureKind: 'schema',
      quotaSignal: {
        remainingPct: null,
        rateLimited,
        note: 'Invalid JSON from agy usage --json',
      },
      error: 'Invalid JSON from agy usage --json',
    };
  }

  const remainingPct = extractRemainingPct(parsed.value);
  return {
    ok: true,
    failureKind: 'none',
    quotaSignal: {
      remainingPct,
      rateLimited,
    },
    raw: parsed.value,
  };
}

export function parseAgyModelsOutput(
  stdout: string,
  stderr = '',
  exitCode: number | null = 0
): AgyModelsListResult {
  const combined = `${stdout}\n${stderr}`.trim();
  const { failureKind } = classifyFailureKind(combined, exitCode, false);

  if (failureKind !== 'none' || (exitCode !== null && exitCode !== 0)) {
    return {
      ok: false,
      failureKind: failureKind === 'none' ? 'unknown' : failureKind,
      models: [],
      error: combined || `agy models exited with code ${exitCode ?? 'null'}`,
    };
  }

  const parsedJson = tryParseJson(stdout);
  if (parsedJson.ok && Array.isArray(parsedJson.value)) {
    const models: AgyModelInfo[] = [];
    for (const item of parsedJson.value) {
      if (typeof item === 'string' && item.trim()) {
        models.push({ id: item.trim() });
      } else if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const id =
          (typeof rec.id === 'string' && rec.id.trim()) ||
          (typeof rec.name === 'string' && rec.name.trim()) ||
          '';
        if (id) {
          const label = typeof rec.label === 'string' ? rec.label.trim() : undefined;
          models.push(label ? { id, label } : { id });
        }
      }
    }
    return { ok: true, failureKind: 'none', models };
  }

  const models: AgyModelInfo[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^fetching available models/i.test(line) || /^available models/i.test(line)) {
      continue;
    }
    const cleaned = line.replace(/^[-*]\s+/, '').trim();
    const match = /^([^\s(]+)(?:\s+\(([^)]+)\)|\s+-\s+(.+))?$/.exec(cleaned);
    if (match) {
      const id = match[1];
      const label = (match[2] ?? match[3])?.trim();
      models.push(label ? { id, label } : { id });
    }
  }

  return { ok: true, failureKind: 'none', models };
}

function killProcessTree(child: ChildProcess): void {
  if (process.platform === 'win32' && child.pid !== undefined) {
    try {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        shell: false,
        stdio: 'ignore',
        windowsHide: true,
      });
      killer.on('error', () => {
        try {
          child.kill('SIGKILL');
        } catch {
          // Process already exited.
        }
      });
      return;
    } catch {
      // Fall through to child.kill fallback.
    }
  }

  try {
    child.kill('SIGKILL');
  } catch {
    // Process already exited.
  }
}

interface SpawnCommandResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
  spawnError?: string;
}

function runSpawnedCommand(
  binPath: string,
  args: string[],
  cwd: string,
  timeoutMs: number
): Promise<SpawnCommandResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const child = spawn(binPath, args, {
      cwd,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let killFallbackTimer: NodeJS.Timeout | undefined;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            killProcessTree(child);
            killFallbackTimer = setTimeout(() => {
              finish(null);
            }, 1_500);
          }, timeoutMs)
        : undefined;

    const finish = (exitCode: number | null, spawnError?: string) => {
      if (settled) {
        return;
      }
      settled = true;
      if (timer) {
        clearTimeout(timer);
      }
      if (killFallbackTimer) {
        clearTimeout(killFallbackTimer);
      }
      resolve({
        exitCode,
        stdout,
        stderr,
        durationMs: Date.now() - startedAt,
        timedOut,
        ...(spawnError ? { spawnError } : {}),
      });
    };

    child.stdout?.on('data', (chunk: Buffer | string) => {
      stdout += chunk.toString();
    });

    child.stderr?.on('data', (chunk: Buffer | string) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      finish(null, err.message);
    });

    child.on('close', (code) => {
      finish(code);
    });
  });
}

export class AgyRunner implements HeadlessRunner {
  readonly provider = 'antigravity' as const;
  private readonly binPath: string;
  private readonly options: AgyRunnerOptions;
  private readonly utilityTimeoutMs: number;

  constructor(options: AgyRunnerOptions = {}) {
    this.options = options;
    this.binPath =
      options.binPath?.trim() || process.env.AGY_BIN?.trim() || DEFAULT_AGY_BIN;
    this.utilityTimeoutMs = options.utilityTimeoutMs ?? 10_000;
  }

  async healthCheck(): Promise<HeadlessRunnerHealth> {
    const res = await runSpawnedCommand(
      this.binPath,
      ['--version'],
      process.cwd(),
      this.utilityTimeoutMs
    );
    if (res.timedOut) {
      return {
        ok: false,
        detail: `agy --version timed out after ${this.utilityTimeoutMs}ms`,
      };
    }
    if (res.spawnError) {
      return { ok: false, detail: res.spawnError };
    }
    if (res.exitCode !== 0) {
      return {
        ok: false,
        detail: res.stderr.trim() || res.stdout.trim() || `Exit code ${res.exitCode}`,
      };
    }
    return {
      ok: true,
      detail: res.stdout.trim() || 'agy available',
    };
  }

  async getUsageSnapshot(): Promise<AgyUsageSnapshot> {
    const res = await runSpawnedCommand(
      this.binPath,
      ['usage', '--json'],
      process.cwd(),
      this.utilityTimeoutMs
    );
    if (res.timedOut) {
      return {
        ok: false,
        failureKind: 'timeout',
        quotaSignal: { remainingPct: null, rateLimited: false },
        error: `agy usage --json timed out after ${this.utilityTimeoutMs}ms`,
      };
    }
    if (res.spawnError) {
      return {
        ok: false,
        failureKind: 'unknown',
        quotaSignal: { remainingPct: null, rateLimited: false },
        error: res.spawnError,
      };
    }
    return parseAgyUsageJson(res.stdout, res.stderr, res.exitCode);
  }

  async listModels(): Promise<AgyModelsListResult> {
    const res = await runSpawnedCommand(
      this.binPath,
      ['models'],
      process.cwd(),
      this.utilityTimeoutMs
    );
    if (res.timedOut) {
      return {
        ok: false,
        failureKind: 'timeout',
        models: [],
        error: `agy models timed out after ${this.utilityTimeoutMs}ms`,
      };
    }
    if (res.spawnError) {
      return {
        ok: false,
        failureKind: 'unknown',
        models: [],
        error: res.spawnError,
      };
    }
    return parseAgyModelsOutput(res.stdout, res.stderr, res.exitCode);
  }

  async invoke(request: HeadlessRunnerRequest): Promise<HeadlessRunnerResult> {
    let settingsPath: string | undefined;

    try {
      if (this.options.transientSettings) {
        const uniqueSuffix = `${process.pid}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;
        settingsPath = path.join(os.tmpdir(), `agy-settings-${uniqueSuffix}.json`);
        fs.writeFileSync(
          settingsPath,
          JSON.stringify(this.options.transientSettings, null, 2),
          'utf8'
        );
      }

      const args = [
        ...(this.options.commandPrefixArgs ?? []),
        ...buildAgyPrintArgs({
          prompt: request.prompt,
          model: request.model,
          effort: request.reasoningEffort,
          agent: this.options.agent,
          mode: this.options.mode,
          sandbox: this.options.sandbox ?? false,
          disableSlashCommands: this.options.disableSlashCommands ?? true,
          jsonSchema: request.outputSchemaPath,
          settingsPath,
        }),
      ];

      const res = await runSpawnedCommand(
        this.binPath,
        args,
        request.workdir,
        request.timeoutMs
      );

      if (res.timedOut) {
        return {
          ok: false,
          failureKind: 'timeout',
          exitCode: res.exitCode,
          durationMs: res.durationMs,
          rawStdout: res.stdout,
          rawStderr: res.stderr,
          inputTokens: null,
          outputTokens: null,
          cachedTokens: null,
          quotaSignal: { remainingPct: null, rateLimited: false },
          measurementSource: 'unavailable',
          error: `agy timed out after ${request.timeoutMs}ms`,
        };
      }

      if (res.spawnError) {
        return {
          ok: false,
          failureKind: 'unknown',
          exitCode: res.exitCode,
          durationMs: res.durationMs,
          rawStdout: res.stdout,
          rawStderr: res.stderr,
          inputTokens: null,
          outputTokens: null,
          cachedTokens: null,
          quotaSignal: { remainingPct: null, rateLimited: false },
          measurementSource: 'unavailable',
          error: res.spawnError,
        };
      }

      const parsed = parseAgyStreamJson(res.stdout, res.stderr, res.exitCode);
      const schemaMissingOrUnparsed =
        Boolean(request.outputSchemaPath) &&
        parsed.ok &&
        (parsed.parsedOutput === undefined || typeof parsed.parsedOutput === 'string');

      return {
        ok: schemaMissingOrUnparsed ? false : parsed.ok,
        failureKind: schemaMissingOrUnparsed ? 'schema' : parsed.failureKind,
        exitCode: res.exitCode,
        durationMs: res.durationMs,
        rawStdout: res.stdout,
        rawStderr: res.stderr,
        parsedOutput: parsed.parsedOutput,
        inputTokens: parsed.inputTokens,
        outputTokens: parsed.outputTokens,
        cachedTokens: parsed.cachedTokens,
        quotaSignal: parsed.quotaSignal,
        measurementSource: parsed.measurementSource,
        ...(schemaMissingOrUnparsed
          ? { error: 'Expected JSON output matching outputSchemaPath, but received non-JSON text.' }
          : parsed.error
            ? { error: parsed.error }
            : {}),
      };
    } finally {
      if (settingsPath) {
        try {
          fs.rmSync(settingsPath, { force: true });
        } catch {
          // Best-effort cleanup of transient settings file.
        }
      }
    }
  }
}
