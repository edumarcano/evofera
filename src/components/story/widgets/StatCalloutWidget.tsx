'use client';

import type { StoryWidget } from '@/lib/schemas/science';
import { resolveText, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge } from '@/components/ui/EvidenceBadge';

type StatCalloutWidgetData = Extract<StoryWidget, { kind: 'stat_callout' }>;

export function StatCalloutWidget({
  widget,
  locale = 'en',
}: {
  widget: StatCalloutWidgetData;
  locale?: LocaleCode;
}) {
  return (
    <div
      className="flex flex-col gap-2 rounded-2xl border border-[#B58C4F]/60 bg-[#113536] p-4 text-[#F5F1E9] sm:flex-row sm:items-center sm:justify-between sm:p-5"
      data-testid={`widget-stat-callout-${widget.id}`}
    >
      <div className="min-w-0">
        <p className="font-display text-2xl font-semibold text-[#ebd2a4] sm:text-3xl">
          {resolveText(widget.headline, locale)}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[#e6e1d7]">
          {resolveText(widget.subtext, locale)}
        </p>
      </div>
      {widget.evidenceLevel && (
        <div className="shrink-0">
          <EvidenceBadge level={widget.evidenceLevel} locale={locale} />
        </div>
      )}
    </div>
  );
}
