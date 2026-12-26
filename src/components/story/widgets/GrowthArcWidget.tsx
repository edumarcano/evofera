'use client';

import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge } from '@/components/ui/EvidenceBadge';

type GrowthArcWidgetData = Extract<StoryWidget, { kind: 'growth_arc' }>;

export function GrowthArcWidget({
  widget,
  locale = 'en',
}: {
  widget: GrowthArcWidgetData;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeStage = widget.stages[selectedIdx] ?? widget.stages[0];

  return (
    <div
      className="rounded-2xl border border-[#275653]/30 bg-white/85 p-4 sm:p-5"
      data-testid={`widget-growth-arc-${widget.id}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
            {resolveText(widget.title, locale)}
          </h3>
        </div>
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#275653]">
          {resolveText(widget.unitLabel, locale)}
        </span>
      </div>

      {/* Visual growth step bars */}
      <div
        className="mt-4 grid gap-2 sm:gap-3"
        style={{ gridTemplateColumns: `repeat(${widget.stages.length}, minmax(0, 1fr))` }}
      >
        {widget.stages.map((stage, idx) => {
          const isSelected = idx === selectedIdx;
          const barHeightPct = Math.max(12, Math.round(stage.relativeScale * 100));
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isSelected}
              className={`group flex min-h-11 min-w-0 flex-col items-stretch overflow-hidden rounded-xl border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:p-2.5 ${
                stage.uncertainZone
                  ? isSelected
                    ? 'border-dashed border-[#B58C4F] bg-[#B58C4F]/18'
                    : 'border-dashed border-[#B58C4F]/70 bg-[#F5F1E9]/85 hover:bg-[#B58C4F]/12'
                  : isSelected
                    ? 'border-[#113536] bg-[#113536]/10'
                    : 'border-[#275653]/25 bg-[#F5F1E9]/70 hover:border-[#275653]/60'
              }`}
              data-testid={`growth-arc-stage-${widget.id}-${idx}`}
            >
              <div className="flex h-24 w-full items-end justify-center border-b border-[#275653]/25 pb-1">
                <div
                  className={`w-8 max-w-full rounded-t-lg transition-all duration-500 sm:w-12 ${
                    stage.uncertainZone
                      ? 'border-2 border-dashed border-[#B58C4F] bg-[#B58C4F]/30'
                      : isSelected
                        ? 'bg-[#113536]'
                        : 'bg-[#275653]/75 group-hover:bg-[#113536]'
                  }`}
                  style={{ height: `${barHeightPct}%` }}
                />
              </div>
              <span className="mt-2 break-words hyphens-auto text-[11px] font-semibold leading-tight text-[#113536] sm:text-xs">
                {resolveText(stage.label, locale)}
              </span>
              {stage.ageLabel && (
                <span className="mt-0.5 text-[11px] leading-tight text-[#275653]">
                  {resolveText(stage.ageLabel, locale)}
                </span>
              )}
              <span className="mt-1 text-[11px] font-medium leading-tight text-[#7a5a26]">
                {resolveText(stage.sizeLabel, locale)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected stage detail readout */}
      <div className="mt-3 rounded-xl border border-[#275653]/20 bg-[#F5F1E9]/90 p-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-[#113536]">
            {resolveText(activeStage.label, locale)}
            {activeStage.ageLabel ? ` · ${resolveText(activeStage.ageLabel, locale)}` : ''}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {activeStage.uncertainZone && (
              <span className="rounded-full border border-dashed border-[#B58C4F] bg-[#B58C4F]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#7a5a26]">
                {copy.story.widgets.uncertainDebateLabel}
              </span>
            )}
            <EvidenceBadge level={activeStage.evidenceLevel} locale={locale} />
          </div>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#182E2C]">
          {resolveText(activeStage.detail, locale)}
        </p>
      </div>

      {widget.debateNote && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-[#275653]">
          {resolveText(widget.debateNote, locale)}
        </p>
      )}
    </div>
  );
}
