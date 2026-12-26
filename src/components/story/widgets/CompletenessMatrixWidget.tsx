'use client';

import { Bone, CheckCircle2, CircleDashed, HelpCircle } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';

type CompletenessMatrixWidgetData = Extract<
  StoryWidget,
  { kind: 'completeness_matrix' }
>;

export function CompletenessMatrixWidget({
  widget,
  locale = 'en',
}: {
  widget: CompletenessMatrixWidgetData;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const total = widget.zones.length;
  const recoveredCount = widget.zones.filter((z) => z.status === 'recovered').length;
  const partialCount = widget.zones.filter((z) => z.status === 'partial').length;
  const unknownCount = widget.zones.filter((z) => z.status === 'unknown').length;

  return (
    <div
      className="rounded-2xl border border-[#275653]/30 bg-white/85 p-4 sm:p-5"
      data-testid={`widget-completeness-matrix-${widget.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bone className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
            {resolveText(widget.title, locale)}
          </h3>
        </div>
        {widget.specimenLabel && (
          <span className="rounded-full border border-[#275653]/30 bg-[#F5F1E9] px-2.5 py-0.5 text-[11px] font-medium text-[#275653]">
            {resolveText(widget.specimenLabel, locale)}
          </span>
        )}
      </div>

      {/* 1-line summary tally bar */}
      <div className="mt-3 space-y-1.5">
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#e9e3d5]">
          {recoveredCount > 0 && (
            <div
              className="h-full bg-[#113536]"
              style={{ width: `${(recoveredCount / total) * 100}%` }}
            />
          )}
          {partialCount > 0 && (
            <div
              className="h-full bg-[#B58C4F]"
              style={{ width: `${(partialCount / total) * 100}%` }}
            />
          )}
          {unknownCount > 0 && (
            <div
              className="h-full bg-[#d3cbba]"
              style={{ width: `${(unknownCount / total) * 100}%` }}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-[#275653]">
          <span className="inline-flex items-center gap-1.5 text-[#113536]">
            <span className="h-2 w-2 rounded-full bg-[#113536]" aria-hidden="true" />
            {recoveredCount} {copy.story.widgets.completenessStatuses.recovered}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#7a5a26]">
            <span className="h-2 w-2 rounded-full bg-[#B58C4F]" aria-hidden="true" />
            {partialCount} {copy.story.widgets.completenessStatuses.partial}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#b7ae9c]" aria-hidden="true" />
            {unknownCount} {copy.story.widgets.completenessStatuses.unknown}
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {widget.zones.map((item) => {
          const isRecovered = item.status === 'recovered';
          const isPartial = item.status === 'partial';
          const statusLabel = copy.story.widgets.completenessStatuses[item.status];
          const zoneLabel = copy.story.widgets.skeletalZones[item.zone];

          return (
            <div
              key={item.zone}
              className={`rounded-xl border p-3 text-xs ${
                isRecovered
                  ? 'border-[#113536]/55 bg-[#113536]/10 text-[#113536]'
                  : isPartial
                    ? 'border-[#B58C4F]/75 bg-[#B58C4F]/14 text-[#182E2C]'
                    : 'border-dashed border-[#275653]/40 bg-[#F5F1E9]/70 text-[#275653]'
              }`}
              data-zone-status={item.status}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {isRecovered ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#113536]" aria-hidden="true" />
                ) : isPartial ? (
                  <CircleDashed className="h-4 w-4 shrink-0 text-[#7a5a26]" aria-hidden="true" />
                ) : (
                  <HelpCircle className="h-4 w-4 shrink-0 text-[#275653]" aria-hidden="true" />
                )}
                <span className="leading-tight">{zoneLabel}</span>
              </div>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.08em] opacity-85">
                {statusLabel}
              </p>
              {item.note && (
                <p className="mt-1 text-[11px] leading-snug text-[#182E2C]">
                  {resolveText(item.note, locale)}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {widget.summaryNote && (
        <p className="mt-3 text-[11px] leading-relaxed text-[#275653]">
          {resolveText(widget.summaryNote, locale)}
        </p>
      )}
    </div>
  );
}
