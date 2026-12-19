import fs from 'node:fs';
import path from 'node:path';
import { resolvePipelineConfig } from '../config/defaults';
import type { RunTelemetryRecord } from '../types';

export const DEFAULT_TELEMETRY_PATH = path.resolve(
  process.cwd(),
  'tmp',
  'research',
  'telemetry.jsonl'
);

export type BudgetCheckResult =
  | { allowed: true }
  | {
      allowed: false;
      status: 'blocked_rate_limit';
      code: 'RATE_LIMITED';
      reason: string;
    }
  | {
      allowed: false;
      status: 'blocked_budget_exhausted';
      code: 'CALL_CAP_REACHED' | 'TOKEN_CAP_REACHED';
      reason: string;
    };

export interface BudgetTrackerOptions {
  maxCalls?: number;
  maxTokens?: number;
  telemetryPath?: string;
  initialCalls?: number;
  initialTokens?: number;
}

export interface BudgetUsageSnapshot {
  calls: number;
  tokens: number;
  maxCalls: number;
  maxTokens: number;
  rateLimited: boolean;
  blockedReason?: string;
}

function computeEntryTokens(
  entry: Pick<RunTelemetryRecord, 'totalTokens' | 'inputTokens' | 'outputTokens'>
): number {
  const callTokens =
    entry.totalTokens !== null && entry.totalTokens !== undefined
      ? entry.totalTokens
      : entry.inputTokens !== null || entry.outputTokens !== null
        ? (entry.inputTokens ?? 0) + (entry.outputTokens ?? 0)
        : 0;
  return Number.isFinite(callTokens) && callTokens > 0 ? callTokens : 0;
}

export function readCumulativeTelemetryUsage(
  filePath: string = DEFAULT_TELEMETRY_PATH
): { calls: number; tokens: number } {
  if (!fs.existsSync(filePath)) {
    return { calls: 0, tokens: 0 };
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  let calls = 0;
  let tokens = 0;

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    let entry: Partial<RunTelemetryRecord>;
    try {
      entry = JSON.parse(trimmed) as Partial<RunTelemetryRecord>;
    } catch {
      continue;
    }
    calls += 1;
    tokens += computeEntryTokens({
      totalTokens: typeof entry.totalTokens === 'number' ? entry.totalTokens : null,
      inputTokens: typeof entry.inputTokens === 'number' ? entry.inputTokens : null,
      outputTokens: typeof entry.outputTokens === 'number' ? entry.outputTokens : null,
    });
  }

  return { calls, tokens };
}

export function appendTelemetryRecord(
  record: Omit<RunTelemetryRecord, 'timestamp'> & { timestamp?: string },
  filePath: string = DEFAULT_TELEMETRY_PATH
): RunTelemetryRecord {
  const entry: RunTelemetryRecord = {
    ...record,
    timestamp: record.timestamp ?? new Date().toISOString(),
  };

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, `${JSON.stringify(entry)}\n`, 'utf8');
  return entry;
}

export class BudgetTracker {
  private readonly maxCalls: number;
  private readonly maxTokens: number;
  private readonly telemetryPath: string;
  private calls: number;
  private tokens: number;
  private rateLimited: boolean;
  private blockedReason?: string;

  constructor(options: BudgetTrackerOptions = {}) {
    const defaults = resolvePipelineConfig().budget;
    this.maxCalls = options.maxCalls ?? defaults.maxCalls;
    this.maxTokens = options.maxTokens ?? defaults.maxTokens;
    this.telemetryPath = options.telemetryPath ?? DEFAULT_TELEMETRY_PATH;
    this.calls = options.initialCalls ?? 0;
    this.tokens = options.initialTokens ?? 0;
    this.rateLimited = false;
  }

  getUsage(): BudgetUsageSnapshot {
    return {
      calls: this.calls,
      tokens: this.tokens,
      maxCalls: this.maxCalls,
      maxTokens: this.maxTokens,
      rateLimited: this.rateLimited,
      ...(this.blockedReason ? { blockedReason: this.blockedReason } : {}),
    };
  }

  canInvoke(): BudgetCheckResult {
    if (this.rateLimited) {
      return {
        allowed: false,
        status: 'blocked_rate_limit',
        code: 'RATE_LIMITED',
        reason:
          this.blockedReason ??
          'Runner reported a quota or rate-limit signal; halting further invocations.',
      };
    }

    if (this.calls >= this.maxCalls) {
      return {
        allowed: false,
        status: 'blocked_budget_exhausted',
        code: 'CALL_CAP_REACHED',
        reason: `Call budget cap reached (${this.calls}/${this.maxCalls}).`,
      };
    }

    if (this.tokens >= this.maxTokens) {
      return {
        allowed: false,
        status: 'blocked_budget_exhausted',
        code: 'TOKEN_CAP_REACHED',
        reason: `Token budget cap reached (${this.tokens}/${this.maxTokens}).`,
      };
    }

    return { allowed: true };
  }

  recordCall(
    record: Omit<RunTelemetryRecord, 'timestamp'> & { timestamp?: string }
  ): { entry: RunTelemetryRecord; budgetStatus: BudgetCheckResult } {
    const entry = appendTelemetryRecord(record, this.telemetryPath);

    this.calls += 1;
    const callTokens = computeEntryTokens(entry);
    if (callTokens > 0) {
      this.tokens += callTokens;
    }

    if (entry.quotaSignal.rateLimited) {
      this.rateLimited = true;
      this.blockedReason =
        entry.quotaSignal.note ??
        entry.error ??
        'Rate limit or quota signal received from runner.';
    }

    return {
      entry,
      budgetStatus: this.canInvoke(),
    };
  }
}
