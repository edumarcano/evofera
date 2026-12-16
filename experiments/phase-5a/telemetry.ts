import fs from 'node:fs';
import path from 'node:path';
import type { QuotaBudgetConfig, RunTelemetryRecord } from './types';

export const DEFAULT_TELEMETRY_PATH = path.resolve(
  process.cwd(),
  'tmp',
  'phase-5a',
  'telemetry.jsonl'
);

export function appendTelemetryRecord(
  record: RunTelemetryRecord,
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

export type BudgetDecision =
  | { allowed: true }
  | {
      allowed: false;
      code: 'CALL_CAP_REACHED' | 'QUOTA_RESERVE_BREACH' | 'RATE_LIMITED';
      reason: string;
    };

export function checkBudgetBeforeInvoke(
  budget: QuotaBudgetConfig,
  currentCalls: number,
  remainingQuotaPct?: number | null,
  rateLimited?: boolean
): BudgetDecision {
  if (rateLimited === true) {
    return {
      allowed: false,
      code: 'RATE_LIMITED',
      reason: 'Runner reported an active rate-limit signal; halting further invocations.',
    };
  }

  if (currentCalls >= budget.perGateCallCap) {
    return {
      allowed: false,
      code: 'CALL_CAP_REACHED',
      reason: `Per-gate call cap reached (${currentCalls}/${budget.perGateCallCap}).`,
    };
  }

  if (
    remainingQuotaPct !== undefined &&
    remainingQuotaPct !== null &&
    (!Number.isFinite(remainingQuotaPct) || remainingQuotaPct < budget.reserveThresholdPct)
  ) {
    return {
      allowed: false,
      code: 'QUOTA_RESERVE_BREACH',
      reason: `Remaining quota ${remainingQuotaPct}% is below reserve threshold ${budget.reserveThresholdPct}% (or non-finite).`,
    };
  }

  return { allowed: true };
}
