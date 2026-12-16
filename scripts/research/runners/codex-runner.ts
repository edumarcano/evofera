import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveModelConfig, resolvePipelineConfig } from '../config/defaults';
import type { QuotaSignal, TelemetryMeasurementSource } from '../types';
import type {
  HeadlessRunner,
  HeadlessRunnerHealth,
  HeadlessRunnerRequest,
  HeadlessRunnerResult,
  RunnerFailureKind,
} from './types';

export type CodexSandboxMode = 'read-only' | 'workspace-write';

export interface CodexExecConfigOptions {
  ignoreUserConfig?: boolean;
  ignoreRules?: boolean;
  sandbox?: CodexSandboxMode;
  webSearchMode?: string;
  extraConfig?: string[];
}

export interface CodexRunnerRequest extends HeadlessRunnerRequest, CodexExecConfigOptions {}

export interface CodexRunnerOptions extends CodexExecConfigOptions {
  codexCommand?: string;
  healthCheckTimeoutMs?: number;
  homeDir?: string;
  spawnFn?: typeof spawn;
}

export interface CodexToolCallSummary {
  webSearchCount: number;
  commandExecCount: number;
  otherToolCallCount: number;
  totalToolCalls: number;
}

export interface ParsedCodexJsonlOutput {
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  totalTokens: number | null;
  measurementSource: TelemetryMeasurementSource;
  parsedOutput?: unknown;
  jsonParseError?: string;
  lastAssistantMessage?: string;
  toolCalls: CodexToolCallSummary;
  rateLimited: boolean;
  authError: boolean;
  transientError: boolean;
  schemaError: boolean;
  errorMessages: string[];
}

export interface CodexConfigEntryFingerprint {
  exists: boolean;
  sha256: string | null;
  size: number | null;
}

export interface CodexConfigFingerprint {
  homeDir: string;
  capturedAt: string;
  entries: {
    authJson: CodexConfigEntryFingerprint;
    configToml: CodexConfigEntryFingerprint;
  };
}

const DEFAULT_HEALTH_CHECK_TIMEOUT_MS = 10_000;

const RATE_LIMIT_PATTERNS = [
  /\b429\b/i,
  /rate[\s_-]*limit/i,
  /too many requests/i,
  /quota[\s_-]*exceeded/i,
  /usage[\s_-]*limit/i,
];

const AUTH_ERROR_PATTERNS = [
  /\b401\b/i,
  /\b403\b/i,
  /unauthorized/i,
  /forbidden/i,
  /authentication/i,
  /invalid[\s_-]*api[\s_-]*key/i,
  /not logged in/i,
  /login required/i,
  /token expired/i,
];

const TRANSIENT_ERROR_PATTERNS = [
  /\bECONNRESET\b/i,
  /\bETIMEDOUT\b/i,
  /\bENOTFOUND\b/i,
  /\bEAI_AGAIN\b/i,
  /socket hang up/i,
  /\b50[234]\b/,
  /temporarily unavailable/i,
  /network error/i,
];

const SCHEMA_ERROR_PATTERNS = [
  /invalid_json_schema/i,
  /invalid schema/i,
  /output[-_\s]?schema/i,
];

function matchesAny(text: string, patterns: readonly RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function fingerprintFile(filePath: string): CodexConfigEntryFingerprint {
  if (!fs.existsSync(filePath)) {
    return { exists: false, sha256: null, size: null };
  }
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    return { exists: true, sha256: null, size: stat.size };
  }
  const content = fs.readFileSync(filePath);
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  return { exists: true, sha256, size: stat.size };
}

export function fingerprintCodexConfig(
  homeDir: string = os.homedir()
): CodexConfigFingerprint {
  return {
    homeDir,
    capturedAt: new Date().toISOString(),
    entries: {
      authJson: fingerprintFile(path.join(homeDir, '.codex', 'auth.json')),
      configToml: fingerprintFile(path.join(homeDir, '.codex', 'config.toml')),
    },
  };
}

export function compareCodexConfigFingerprints(
  before: CodexConfigFingerprint,
  after: CodexConfigFingerprint
): boolean {
  const keys = ['authJson', 'configToml'] as const;
  return keys.every((key) => {
    const a = before.entries[key];
    const b = after.entries[key];
    return a.exists === b.exists && a.sha256 === b.sha256 && a.size === b.size;
  });
}

/**
 * Builds `codex exec` CLI arguments with strict read-only tmpdir isolation and
 * stdin prompt delivery (`-`).
 */
export function buildCodexExecArgs(
  req: Pick<
    CodexRunnerRequest,
    | 'model'
    | 'reasoningEffort'
    | 'outputSchemaPath'
    | 'ignoreUserConfig'
    | 'ignoreRules'
    | 'sandbox'
    | 'webSearchMode'
    | 'extraConfig'
  >,
  workspaceDir: string,
  lastMessagePath: string,
  defaults?: CodexExecConfigOptions
): string[] {
  const ignoreUserConfig = req.ignoreUserConfig ?? defaults?.ignoreUserConfig ?? true;
  const ignoreRules = req.ignoreRules ?? defaults?.ignoreRules ?? true;
  const sandbox = req.sandbox ?? defaults?.sandbox ?? 'read-only';
  const webSearchMode = req.webSearchMode ?? defaults?.webSearchMode;
  const extraConfig = [...(defaults?.extraConfig ?? []), ...(req.extraConfig ?? [])];

  const args: string[] = [
    'exec',
    '--json',
    '--ephemeral',
    '--skip-git-repo-check',
    '-C',
    workspaceDir,
    '-s',
    sandbox,
    '-o',
    lastMessagePath,
  ];

  if (ignoreUserConfig) {
    args.push('--ignore-user-config');
  }
  if (ignoreRules) {
    args.push('--ignore-rules');
  }
  if (req.outputSchemaPath) {
    args.push('--output-schema', req.outputSchemaPath);
  }
  if (req.model) {
    args.push('-m', req.model);
  }
  if (req.reasoningEffort) {
    args.push('-c', `model_reasoning_effort=${req.reasoningEffort}`);
  }
  if (webSearchMode) {
    args.push('-c', `web_search=${webSearchMode}`);
  }
  for (const cfg of extraConfig) {
    args.push('-c', cfg);
  }

  args.push('-');
  return args;
}

/**
 * Parses `codex exec --json` JSONL stdout and optional `-o` last-message text.
 * Skips malformed or non-JSON lines safely.
 */
export function parseCodexJsonlOutput(
  stdout: string,
  lastMessageText?: string
): ParsedCodexJsonlOutput {
  let inputTokensSum = 0;
  let outputTokensSum = 0;
  let cachedTokensSum = 0;
  let hasInputTokens = false;
  let hasOutputTokens = false;
  let hasCachedTokens = false;

  let webSearchCount = 0;
  let commandExecCount = 0;
  let otherToolCallCount = 0;
  const seenToolItemIds = new Set<string>();

  let lastAssistantMessageFromEvents: string | undefined;
  const errorMessages: string[] = [];

  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }

    if (!isRecord(event)) {
      continue;
    }

    const usage = isRecord(event.usage) ? event.usage : undefined;
    if (usage) {
      const inTok = asFiniteNumber(usage.input_tokens);
      const outTok = asFiniteNumber(usage.output_tokens);
      const cachedTok = asFiniteNumber(usage.cached_input_tokens);

      if (inTok !== null) {
        inputTokensSum += inTok;
        hasInputTokens = true;
      }
      if (outTok !== null) {
        outputTokensSum += outTok;
        hasOutputTokens = true;
      }
      if (cachedTok !== null) {
        cachedTokensSum += cachedTok;
        hasCachedTokens = true;
      }
    }

    const eventType = typeof event.type === 'string' ? event.type : '';
    const item = isRecord(event.item) ? event.item : undefined;
    if (item) {
      const itemType = typeof item.type === 'string' ? item.type : '';
      const itemId = typeof item.id === 'string' ? item.id : undefined;

      if (itemType === 'agent_message' && typeof item.text === 'string') {
        lastAssistantMessageFromEvents = item.text;
      } else if (
        eventType === 'item.completed' ||
        (eventType === '' && itemType !== 'agent_message' && itemType !== 'reasoning')
      ) {
        const isDuplicate = itemId !== undefined && seenToolItemIds.has(itemId);
        if (!isDuplicate) {
          if (itemId !== undefined) {
            seenToolItemIds.add(itemId);
          }
          if (itemType === 'web_search' || itemType === 'web_search_call') {
            webSearchCount += 1;
          } else if (
            itemType === 'command_execution' ||
            itemType === 'local_shell_call'
          ) {
            commandExecCount += 1;
          } else if (
            itemType === 'mcp_tool_call' ||
            itemType === 'function_call' ||
            itemType.endsWith('_call')
          ) {
            otherToolCallCount += 1;
          }
        }
      }
    }

    if (eventType === 'error' && typeof event.message === 'string') {
      errorMessages.push(event.message);
    } else if (eventType === 'turn.failed' && isRecord(event.error)) {
      if (typeof event.error.message === 'string') {
        errorMessages.push(event.error.message);
      }
    } else if (typeof event.error === 'string') {
      errorMessages.push(event.error);
    }
  }

  const candidateMessage =
    lastMessageText && lastMessageText.trim().length > 0
      ? lastMessageText.trim()
      : lastAssistantMessageFromEvents?.trim();

  let parsedOutput: unknown;
  let jsonParseError: string | undefined;
  if (candidateMessage) {
    try {
      parsedOutput = JSON.parse(candidateMessage);
    } catch (err) {
      jsonParseError = err instanceof Error ? err.message : String(err);
    }
  }

  const combinedDiagnostics = errorMessages.join('\n');
  const rateLimited = matchesAny(combinedDiagnostics, RATE_LIMIT_PATTERNS);
  const authError = matchesAny(combinedDiagnostics, AUTH_ERROR_PATTERNS);
  const transientError = matchesAny(combinedDiagnostics, TRANSIENT_ERROR_PATTERNS);
  const schemaError = matchesAny(combinedDiagnostics, SCHEMA_ERROR_PATTERNS);

  const hasMeasuredTokens = hasInputTokens || hasOutputTokens;
  const measurementSource: TelemetryMeasurementSource = hasMeasuredTokens
    ? 'measured'
    : 'unavailable';

  const inputTokens = hasInputTokens ? inputTokensSum : null;
  const outputTokens = hasOutputTokens ? outputTokensSum : null;
  const cachedTokens = hasCachedTokens ? cachedTokensSum : null;
  const totalTokens = hasMeasuredTokens
    ? (inputTokens ?? 0) + (outputTokens ?? 0)
    : null;

  return {
    inputTokens,
    outputTokens,
    cachedTokens,
    totalTokens,
    measurementSource,
    parsedOutput,
    jsonParseError,
    lastAssistantMessage: candidateMessage,
    toolCalls: {
      webSearchCount,
      commandExecCount,
      otherToolCallCount,
      totalToolCalls: webSearchCount + commandExecCount + otherToolCallCount,
    },
    rateLimited,
    authError,
    transientError,
    schemaError,
    errorMessages,
  };
}

function killProcessTree(child: ChildProcess, spawnFn: typeof spawn): void {
  const pid = child.pid;
  if (process.platform === 'win32' && pid !== undefined) {
    try {
      const killer = spawnFn('taskkill', ['/PID', String(pid), '/T', '/F'], {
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
      // Fall through to child.kill('SIGKILL').
    }
  }

  try {
    child.kill('SIGKILL');
  } catch {
    // Process already exited.
  }
}

function classifyFailure(
  timedOut: boolean,
  exitCode: number | null,
  parsed: ParsedCodexJsonlOutput,
  rawStderr: string,
  requiresJsonSchema: boolean,
  spawnErrorMessage?: string
): { ok: boolean; failureKind: RunnerFailureKind; error?: string } {
  if (timedOut) {
    return {
      ok: false,
      failureKind: 'timeout',
      error: parsed.errorMessages[0] ?? 'Codex execution timed out',
    };
  }

  const nonZeroOrExplicitError = exitCode !== 0 || parsed.errorMessages.length > 0;

  const stderrRateLimited =
    nonZeroOrExplicitError && matchesAny(rawStderr, RATE_LIMIT_PATTERNS);
  if (parsed.rateLimited || stderrRateLimited) {
    return {
      ok: false,
      failureKind: 'rate_limit',
      error: parsed.errorMessages[0] ?? (rawStderr.trim() || 'Rate limit encountered'),
    };
  }

  const stderrAuth = nonZeroOrExplicitError && matchesAny(rawStderr, AUTH_ERROR_PATTERNS);
  if (parsed.authError || stderrAuth) {
    return {
      ok: false,
      failureKind: 'auth_error',
      error: parsed.errorMessages[0] ?? (rawStderr.trim() || 'Authentication error'),
    };
  }

  const stderrSchema =
    nonZeroOrExplicitError && matchesAny(rawStderr, SCHEMA_ERROR_PATTERNS);
  if (parsed.schemaError || stderrSchema) {
    return {
      ok: false,
      failureKind: 'schema_error',
      error: parsed.errorMessages[0] ?? (rawStderr.trim() || 'Schema validation error'),
    };
  }

  if (spawnErrorMessage) {
    return {
      ok: false,
      failureKind: matchesAny(spawnErrorMessage, TRANSIENT_ERROR_PATTERNS)
        ? 'transient_transport'
        : 'unknown',
      error: spawnErrorMessage,
    };
  }

  const stderrTransient = matchesAny(rawStderr, TRANSIENT_ERROR_PATTERNS);
  if (exitCode !== 0) {
    const kind: RunnerFailureKind =
      parsed.transientError || stderrTransient ? 'transient_transport' : 'unknown';
    return {
      ok: false,
      failureKind: kind,
      error:
        parsed.errorMessages[0] ??
        (rawStderr.trim() || `Codex exited with code ${String(exitCode)}`),
    };
  }

  if (requiresJsonSchema && parsed.parsedOutput === undefined) {
    return {
      ok: false,
      failureKind: 'schema_error',
      error: parsed.jsonParseError
        ? `Invalid JSON output: ${parsed.jsonParseError}`
        : 'Missing structured JSON output',
    };
  }

  return { ok: true, failureKind: 'none' };
}

export class CodexRunner implements HeadlessRunner {
  readonly provider = 'codex' as const;
  private readonly codexCommand: string;
  private readonly healthCheckTimeoutMs: number;
  private readonly homeDir: string;
  private readonly defaultOptions: CodexExecConfigOptions;
  private readonly spawnFn: typeof spawn;

  constructor(options: CodexRunnerOptions = {}) {
    this.codexCommand = options.codexCommand ?? 'codex';
    this.healthCheckTimeoutMs =
      options.healthCheckTimeoutMs ?? DEFAULT_HEALTH_CHECK_TIMEOUT_MS;
    this.homeDir = options.homeDir ?? os.homedir();
    this.spawnFn = options.spawnFn ?? spawn;
    this.defaultOptions = {
      ignoreUserConfig: options.ignoreUserConfig,
      ignoreRules: options.ignoreRules,
      sandbox: options.sandbox,
      webSearchMode: options.webSearchMode,
      extraConfig: options.extraConfig,
    };
  }

  async healthCheck(): Promise<HeadlessRunnerHealth> {
    return new Promise<HeadlessRunnerHealth>((resolve) => {
      let stdout = '';
      let stderr = '';
      let settled = false;

      const child = this.spawnFn(this.codexCommand, ['--version'], {
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });

      const timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        killProcessTree(child, this.spawnFn);
        resolve({
          ok: false,
          detail: `codex --version timed out after ${this.healthCheckTimeoutMs}ms`,
        });
      }, this.healthCheckTimeoutMs);

      child.stdout?.on('data', (chunk: Buffer | string) => {
        stdout += chunk.toString();
      });
      child.stderr?.on('data', (chunk: Buffer | string) => {
        stderr += chunk.toString();
      });

      child.on('error', (err) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve({ ok: false, detail: err.message });
      });

      child.on('close', (code) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (code === 0) {
          resolve({ ok: true, detail: stdout.trim() || 'codex available' });
        } else {
          resolve({
            ok: false,
            detail: stderr.trim() || `codex --version exited with code ${String(code)}`,
          });
        }
      });
    });
  }

  async invoke(request: CodexRunnerRequest): Promise<HeadlessRunnerResult> {
    const startMs = Date.now();
    const resolvedModel = resolveModelConfig(request.role, {
      ...(request.model ? { model: request.model } : {}),
      ...(request.reasoningEffort ? { reasoningEffort: request.reasoningEffort } : {}),
    });
    const pipelineDefaults = resolvePipelineConfig();
    const timeoutMs =
      request.timeoutMs ?? pipelineDefaults.stageTimeoutsMs[request.stage];

    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'evofera-research-'));
    const workspaceDir = path.join(tempRoot, 'workspace');
    fs.mkdirSync(workspaceDir, { recursive: true });
    const lastMessagePath = path.join(tempRoot, 'last-message.txt');

    let effectiveSchemaPath = request.outputSchemaPath;
    if (!effectiveSchemaPath && request.outputSchema) {
      effectiveSchemaPath = path.join(tempRoot, 'output-schema.json');
      fs.writeFileSync(
        effectiveSchemaPath,
        `${JSON.stringify(request.outputSchema, null, 2)}\n`,
        'utf8'
      );
    }

    const args = buildCodexExecArgs(
      {
        ...request,
        model: resolvedModel.model,
        reasoningEffort: resolvedModel.reasoningEffort,
        outputSchemaPath: effectiveSchemaPath,
      },
      workspaceDir,
      lastMessagePath,
      this.defaultOptions
    );

    const fingerprintBefore = fingerprintCodexConfig(this.homeDir);

    try {
      const proc = await this.runProcess(args, workspaceDir, request.prompt, timeoutMs);
      const durationMs = Date.now() - startMs;

      let lastMessageText: string | undefined;
      if (fs.existsSync(lastMessagePath)) {
        lastMessageText = fs.readFileSync(lastMessagePath, 'utf8');
      }

      const parsed = parseCodexJsonlOutput(proc.stdout, lastMessageText);
      const classification = classifyFailure(
        proc.timedOut,
        proc.exitCode,
        parsed,
        proc.stderr,
        Boolean(effectiveSchemaPath),
        proc.spawnError
      );

      const fingerprintAfter = fingerprintCodexConfig(this.homeDir);
      const configUnchanged = compareCodexConfigFingerprints(
        fingerprintBefore,
        fingerprintAfter
      );

      const quotaSignal: QuotaSignal =
        classification.failureKind === 'rate_limit'
          ? {
              remainingPct: null,
              rateLimited: true,
              note: classification.error,
            }
          : {
              remainingPct: null,
              rateLimited: false,
            };

      return {
        ok: classification.ok,
        failureKind: classification.failureKind,
        exitCode: proc.exitCode,
        durationMs,
        rawStdout: proc.stdout,
        rawStderr: proc.stderr,
        parsedOutput: parsed.parsedOutput,
        inputTokens: parsed.inputTokens,
        outputTokens: parsed.outputTokens,
        cachedTokens: parsed.cachedTokens,
        totalTokens: parsed.totalTokens,
        quotaSignal,
        measurementSource: parsed.measurementSource,
        configUnchanged,
        ownerInterventionRequired:
          classification.failureKind === 'auth_error' ||
          classification.failureKind === 'rate_limit' ||
          !configUnchanged,
        workspaceDir,
        error: classification.error,
      };
    } finally {
      if (fs.existsSync(tempRoot)) {
        fs.rmSync(tempRoot, { recursive: true, force: true });
      }
    }
  }

  private runProcess(
    args: string[],
    cwd: string,
    prompt: string,
    timeoutMs: number
  ): Promise<{
    stdout: string;
    stderr: string;
    exitCode: number | null;
    timedOut: boolean;
    spawnError?: string;
  }> {
    return new Promise((resolve) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let settled = false;

      const child = this.spawnFn(this.codexCommand, args, {
        shell: false,
        cwd,
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });

      const finish = (exitCode: number | null, spawnError?: string) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        if (killFallbackTimer) {
          clearTimeout(killFallbackTimer);
        }
        resolve({ stdout, stderr, exitCode, timedOut, spawnError });
      };

      let killFallbackTimer: ReturnType<typeof setTimeout> | undefined;
      const timer = setTimeout(() => {
        timedOut = true;
        killProcessTree(child, this.spawnFn);
        killFallbackTimer = setTimeout(() => {
          finish(null, `Codex execution timed out after ${timeoutMs}ms`);
        }, 1_500);
      }, timeoutMs);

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

      if (child.stdin) {
        child.stdin.on('error', () => {
          // Ignore EPIPE if child exits before consuming stdin.
        });
        child.stdin.write(prompt);
        child.stdin.end();
      }
    });
  }
}
