'use client';

import { useStoryWidget } from '@/components/layout/JourneyProvider';
import { HelpCircle, TrendingUp } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';

type GrowthArcWidgetData = Extract<StoryWidget, { kind: 'growth_arc' }>;

export function GrowthArcWidget({
  widget,
  locale = 'en',
}: {
  widget: GrowthArcWidgetData;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const [selectedIdx, setSelectedIdx] = useStoryWidget(widget.kind, widget.id, 0);
  const activeStage = widget.stages[selectedIdx] ?? widget.stages[0];

  return (
    <div
      className="py-1"
      data-testid={`widget-growth-arc-${widget.id}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
            {resolveText(widget.title, locale)}
          </h3>
        </div>
        <span className="text-[11px] uppercase tracking-[0.08em] text-[#275653]">
          {resolveText(widget.unitLabel, locale)}
        </span>
      </div>

      {/* Minimal editorial timeline with continuous connector lines on sm+ */}
      <div className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-stretch sm:gap-2">
        {widget.stages.map((stage, idx) => {
          const isSelected = idx === selectedIdx;
          const isLast = idx === widget.stages.length - 1;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isSelected}
              className={`group flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:flex-col sm:items-stretch sm:gap-2 sm:px-2.5 ${
                isSelected
                  ? 'bg-[#113536]/[0.07]'
                  : 'hover:bg-[#113536]/[0.04]'
              }`}
              data-testid={`growth-arc-stage-${widget.id}-${idx}`}
            >
              <div className="flex shrink-0 items-center sm:w-full">
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                    stage.uncertainZone
                      ? isSelected
                        ? 'border-2 border-dashed border-[#B58C4F] bg-[#B58C4F]/20 text-[#7a5a26]'
                        : 'border border-dashed border-[#B58C4F] text-[#7a5a26]'
                      : isSelected
                        ? 'bg-[#113536] text-[#F5F1E9]'
                        : 'border border-[#113536]/40 text-[#113536]'
                  }`}
                >
                  {stage.uncertainZone ? (
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="ml-2 hidden h-px flex-1 bg-[#B58C4F]/55 sm:block"
                  />
                )}
              </div>

              <div className="min-w-0">
                <p
                  className={`font-display text-sm font-semibold leading-tight ${
                    isSelected ? 'text-[#113536]' : 'text-[#275653]'
                  }`}
                >
                  {resolveText(stage.label, locale)}
                </p>
                <p className="mt-0.5 text-xs text-[#275653]">
                  <span className="font-medium text-[#113536]">
                    {resolveText(stage.sizeLabel, locale)}
                  </span>
                  {stage.ageLabel ? ` · ${resolveText(stage.ageLabel, locale)}` : ''}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected stage detail directly on Warm Paper with quiet brass left rule */}
      <div className="mt-3 border-l-2 border-[#B58C4F] pl-4">
        <p className="text-xs font-semibold text-[#113536]">
          {resolveText(activeStage.label, locale)}
          {activeStage.uncertainZone ? (
            <span className="ml-2 font-normal text-[#7a5a26]">
              · {copy.story.widgets.uncertainDebateLabel}
            </span>
          ) : null}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[#182E2C]">
          {resolveText(activeStage.detail, locale)}
        </p>
      </div>

      {widget.debateNote && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-[#275653]/90">
          {resolveText(widget.debateNote, locale)}
        </p>
      )}
    </div>
  );
}
