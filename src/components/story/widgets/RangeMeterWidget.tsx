'use client';

import { Gauge } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { resolveText, type LocaleCode } from '@/content/locales/en';

type RangeMeterWidgetData = Extract<StoryWidget, { kind: 'range_meter' }>;

function formatBound(value: number, decimals: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function computeNiceMax(rawMax: number): number {
  if (rawMax <= 0) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const scaled = rawMax / magnitude;
  const step = scaled <= 1.2 ? 1.2 : scaled <= 1.5 ? 1.5 : scaled <= 2 ? 2 : scaled <= 3 ? 3 : scaled <= 6 ? 6 : 10;
  return step * magnitude;
}

export function RangeMeterWidget({
  widget,
  locale = 'en',
}: {
  widget: RangeMeterWidgetData;
  locale?: LocaleCode;
}) {
  const rawMax = Math.max(...widget.entries.map((entry) => entry.max), 1);
  const axisMax = computeNiceMax(rawMax);
  const ticks = [0, axisMax / 3, (axisMax * 2) / 3, axisMax];
  const unitLabel = resolveText(widget.unit, locale);

  return (
    <div
      className="py-1"
      data-testid={`widget-range-meter-${widget.id}`}
    >
      <div className="flex items-center gap-2">
        <Gauge className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
          {resolveText(widget.title, locale)}
        </h3>
      </div>

      <div className="mt-4 space-y-5">
        {widget.entries.map((entry, idx) => {
          const rawSpanPct = ((entry.max - entry.min) / axisMax) * 100;
          const spanPct = Math.max(3, Math.min(100, rawSpanPct));
          const leftPct = Math.max(0, Math.min(100 - spanPct, (entry.min / axisMax) * 100));
          const decimals = Number.isInteger(entry.min) && Number.isInteger(entry.max) ? 0 : 1;
          const rangeText =
            entry.min === entry.max
              ? `${formatBound(entry.min, decimals)} ${unitLabel}`
              : `${formatBound(entry.min, decimals)}–${formatBound(entry.max, decimals)} ${unitLabel}`;

          return (
            <div key={idx} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span
                  className={`text-sm font-medium ${
                    entry.highlight ? 'text-[#113536]' : 'text-[#275653]'
                  }`}
                >
                  {resolveText(entry.label, locale)}
                </span>
                <span className="shrink-0 tabular-nums text-sm font-semibold text-[#113536]">
                  {rangeText}
                </span>
              </div>

              {/* Clean slim range track with brass whiskers */}
              <div className="relative h-3 w-full rounded-full bg-[#e5decb]">
                <div
                  className={`absolute top-0.5 bottom-0.5 rounded-full transition-all duration-500 ${
                    entry.highlight ? 'bg-[#113536]' : 'bg-[#275653]/70'
                  }`}
                  style={{ left: `${leftPct}%`, width: `${spanPct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-0.5 rounded-full bg-[#B58C4F]"
                  style={{ left: `calc(${leftPct}% - 1px)` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-0.5 rounded-full bg-[#B58C4F]"
                  style={{ left: `calc(${Math.min(100, leftPct + spanPct)}% - 1px)` }}
                />
              </div>

              {(entry.analogy || entry.sourceNote) && (
                <p className="text-xs leading-relaxed text-[#275653]">
                  {entry.analogy ? (
                    <span className="text-[#182E2C]">
                      {resolveText(entry.analogy, locale)}
                    </span>
                  ) : null}
                  {entry.analogy && entry.sourceNote ? ' · ' : ''}
                  {entry.sourceNote ? resolveText(entry.sourceNote, locale) : null}
                </p>
              )}
            </div>
          );
        })}

        {/* Shared Axis Ruler */}
        <div
          aria-hidden="true"
          className="flex items-center justify-between border-t border-[#275653]/20 pt-1.5 text-[11px] tabular-nums text-[#275653]"
        >
          {ticks.map((tick, idx) => (
            <span key={idx}>
              {formatBound(Math.round(tick * 10) / 10, Number.isInteger(tick) ? 0 : 1)}
              {idx === ticks.length - 1 ? ` ${unitLabel}` : ''}
            </span>
          ))}
        </div>
      </div>

      {widget.note && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-[#275653]/90">
          {resolveText(widget.note, locale)}
        </p>
      )}
    </div>
  );
}
