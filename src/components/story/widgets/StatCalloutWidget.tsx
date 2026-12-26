'use client';

import type { StoryWidget } from '@/lib/schemas/science';
import { resolveText, type LocaleCode } from '@/content/locales/en';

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
      className="border-l-2 border-[#B58C4F] py-1 pl-4"
      data-testid={`widget-stat-callout-${widget.id}`}
    >
      <p className="font-display text-2xl font-semibold text-[#113536] sm:text-3xl">
        {resolveText(widget.headline, locale)}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-[#275653]">
        {resolveText(widget.subtext, locale)}
      </p>
    </div>
  );
}
