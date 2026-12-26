'use client';

import { Gauge } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { resolveText, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge } from '@/components/ui/EvidenceBadge';

type RangeMeterWidgetData = Extract<StoryWidget, { kind: 'range_meter' }>;

function formatBound(value: number, decimals: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function RangeMeterWidget({
  widget,
  locale = 'en',
}: {
  widget: RangeMeterWidgetData;
  locale?: LocaleCode;
}) {
  const maxVal = Math.max(...widget.entries.map((entry) => entry.max), 1);

  return (
    <div
      className="rounded-2xl border border-[#275653]/30 bg-white/85 p-4 sm:p-5"
      data-testid={`widget-range-meter-${widget.id}`}
    >
      <div className="flex items-center gap-2">
        <Gauge className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
          {resolveText(widget.title, locale)}
        </h3>
      </div>

      <div className="mt-4 space-y-4">
        {widget.entries.map((entry, idx) => {
          const rawSpanPct = ((entry.max - entry.min) / maxVal) * 100;
          const spanPct = Math.max(3, Math.min(100, rawSpanPct));
          const leftPct = Math.max(0, Math.min(100 - spanPct, (entry.min / maxVal) * 100));
          const decimals = Number.isInteger(entry.min) && Number.isInteger(entry.max) ? 0 : 1;
          const rangeText =
            entry.min === entry.max
              ? `${formatBound(entry.min, decimals)} ${widget.unit}`
              : `${formatBound(entry.min, decimals)}–${formatBound(entry.max, decimals)} ${widget.unit}`;

          return (
            <div key={idx} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      entry.highlight ? 'text-[#113536]' : 'text-[#275653]'
                    }`}
                  >
                    {resolveText(entry.label, locale)}
                  </span>
                  <EvidenceBadge level={entry.evidenceLevel} locale={locale} />
                </div>
                <span className="tabular-nums text-sm font-bold text-[#113536]">
                  {rangeText}
                </span>
              </div>

              {/* Range track with min-max uncertainty span + whiskers */}
              <div className="relative h-4 w-full rounded-full bg-[#e9e3d5]">
                <div
                  className={`absolute top-1 bottom-1 rounded-full transition-all duration-500 ${
                    entry.highlight ? 'bg-[#113536]' : 'bg-[#275653]/75'
                  }`}
                  style={{ left: `${leftPct}%`, width: `${spanPct}%` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-1 rounded-full bg-[#B58C4F]"
                  style={{ left: `calc(${leftPct}% - 2px)` }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 w-1 rounded-full bg-[#B58C4F]"
                  style={{ left: `calc(${Math.min(100, leftPct + spanPct)}% - 2px)` }}
                />
              </div>

              {(entry.analogy || entry.sourceNote) && (
                <p className="text-xs leading-relaxed text-[#275653]">
                  {entry.analogy ? (
                    <span className="font-medium text-[#182E2C]">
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
      </div>

      {widget.note && (
        <p className="mt-4 border-t border-[#275653]/15 pt-3 text-[11px] leading-relaxed text-[#275653]">
          {resolveText(widget.note, locale)}
        </p>
      )}
    </div>
  );
}
