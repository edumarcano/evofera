'use client';

import { Bone, CheckCircle2, CircleDashed, HelpCircle, MinusCircle } from 'lucide-react';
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
  const missingCount = widget.zones.filter((z) => z.status === 'missing').length;
  const unknownCount = widget.zones.filter((z) => z.status === 'unknown').length;

  return (
    <div
      className="py-1"
      data-testid={`widget-completeness-matrix-${widget.id}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bone className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
            {resolveText(widget.title, locale)}
          </h3>
        </div>
        {widget.specimenLabel && (
          <span className="text-[11px] text-[#275653]">
            {resolveText(widget.specimenLabel, locale)}
          </span>
        )}
      </div>

      {/* Slim tally bar + quiet legend */}
      <div className="mt-3 space-y-1.5">
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#e5decb]">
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
          {missingCount > 0 && (
            <div
              className="h-full bg-[#9a635a]"
              style={{ width: `${(missingCount / total) * 100}%` }}
            />
          )}
          {unknownCount > 0 && (
            <div
              className="h-full bg-[#cfc7b5]"
              style={{ width: `${(unknownCount / total) * 100}%` }}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#275653]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#113536]">
            <span className="h-2 w-2 rounded-full bg-[#113536]" aria-hidden="true" />
            {recoveredCount} {copy.story.widgets.completenessStatuses.recovered}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#7a5a26]">
            <span className="h-2 w-2 rounded-full bg-[#B58C4F]" aria-hidden="true" />
            {partialCount} {copy.story.widgets.completenessStatuses.partial}
          </span>
          {missingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-medium text-[#7d4940]">
              <span className="h-2 w-2 rounded-full bg-[#9a635a]" aria-hidden="true" />
              {missingCount} {copy.story.widgets.completenessStatuses.missing}
            </span>
          )}
          {unknownCount > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#b7ae9c]" aria-hidden="true" />
              {unknownCount} {copy.story.widgets.completenessStatuses.unknown}
            </span>
          )}
        </div>
      </div>

      {/* Clean hairline-separated specimen checklist (no mini-cards) */}
      <dl className="mt-4 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        {widget.zones.map((item) => {
          const isRecovered = item.status === 'recovered';
          const isPartial = item.status === 'partial';
          const isMissing = item.status === 'missing';
          const statusLabel = copy.story.widgets.completenessStatuses[item.status];
          const zoneLabel = copy.story.widgets.skeletalZones[item.zone];

          return (
            <div
              key={item.zone}
              className="flex items-start gap-2.5 border-t border-[#275653]/15 py-2.5 text-xs"
              data-zone-status={item.status}
            >
              {isRecovered ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#113536]" aria-hidden="true" />
              ) : isPartial ? (
                <CircleDashed className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7a5a26]" aria-hidden="true" />
              ) : isMissing ? (
                <MinusCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7d4940]" aria-hidden="true" />
              ) : (
                <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6e7d7b]" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <dt className="font-semibold text-[#113536]">
                  {zoneLabel}
                  <span
                    className={`ml-1.5 font-normal ${
                      isMissing ? 'text-[#7d4940]' : 'text-[#275653]'
                    }`}
                  >
                    · {statusLabel}
                  </span>
                </dt>
                {item.note && (
                  <dd className="mt-0.5 text-[11px] leading-snug text-[#275653]">
                    {resolveText(item.note, locale)}
                  </dd>
                )}
              </div>
            </div>
          );
        })}
      </dl>

      {widget.summaryNote && (
        <p className="mt-2.5 text-[11px] leading-relaxed text-[#275653]/90">
          {resolveText(widget.summaryNote, locale)}
        </p>
      )}
    </div>
  );
}
