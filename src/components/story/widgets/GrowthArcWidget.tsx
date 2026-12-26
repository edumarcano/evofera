'use client';

import { Fragment, useState } from 'react';
import { ArrowDown, ArrowRight, HelpCircle, TrendingUp } from 'lucide-react';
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

      {/* Horizontal life-stage stepper (avoids misleading qualitative bar heights) */}
      <div className="mt-4 flex flex-col items-stretch gap-2 sm:flex-row sm:items-stretch">
        {widget.stages.map((stage, idx) => {
          const isSelected = idx === selectedIdx;
          return (
            <Fragment key={idx}>
              <button
                type="button"
                onClick={() => setSelectedIdx(idx)}
                aria-pressed={isSelected}
                className={`flex min-h-11 min-w-0 flex-1 flex-col justify-between gap-1.5 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                  stage.uncertainZone
                    ? isSelected
                      ? 'border-dashed border-[#B58C4F] bg-[#B58C4F]/18'
                      : 'border-dashed border-[#B58C4F]/70 bg-[#F5F1E9]/85 hover:bg-[#B58C4F]/12'
                    : isSelected
                      ? 'border-[#113536] bg-[#113536] text-[#F5F1E9]'
                      : 'border-[#275653]/25 bg-[#F5F1E9]/80 text-[#113536] hover:border-[#275653]/60'
                }`}
                data-testid={`growth-arc-stage-${widget.id}-${idx}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      stage.uncertainZone
                        ? 'border border-dashed border-[#B58C4F] bg-white text-[#7a5a26]'
                        : isSelected
                          ? 'bg-[#B58C4F] text-[#08181a]'
                          : 'bg-[#113536] text-[#F5F1E9]'
                    }`}
                  >
                    {stage.uncertainZone ? (
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  {stage.ageLabel && (
                    <span
                      className={`text-[11px] font-medium ${
                        stage.uncertainZone
                          ? 'text-[#7a5a26]'
                          : isSelected
                            ? 'text-[#ebd2a4]'
                            : 'text-[#275653]'
                      }`}
                    >
                      {resolveText(stage.ageLabel, locale)}
                    </span>
                  )}
                </div>

                <span
                  className={`font-display text-base font-semibold leading-tight ${
                    stage.uncertainZone ? 'text-[#113536]' : ''
                  }`}
                >
                  {resolveText(stage.label, locale)}
                </span>

                <span
                  className={`text-xs font-semibold ${
                    stage.uncertainZone
                      ? 'text-[#7a5a26]'
                      : isSelected
                        ? 'text-[#d2b27b]'
                        : 'text-[#275653]'
                  }`}
                >
                  {resolveText(stage.sizeLabel, locale)}
                </span>
              </button>

              {idx < widget.stages.length - 1 && (
                <div
                  aria-hidden="true"
                  className="flex shrink-0 items-center justify-center text-[#B58C4F]"
                >
                  <ArrowDown className="h-4 w-4 sm:hidden" />
                  <ArrowRight className="hidden h-4 w-4 sm:block" />
                </div>
              )}
            </Fragment>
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
