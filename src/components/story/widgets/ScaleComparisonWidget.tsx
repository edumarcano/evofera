'use client';

import { Bus, Car, Cat, Scale, Truck, User } from 'lucide-react';
import type {
  MediaAssetRecord,
  ReferenceObjectKey,
  StoryWidget,
} from '@/lib/schemas/science';
import {
  getReferenceMetricValue,
  REFERENCE_OBJECTS,
} from '@/content/reference-objects';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge } from '@/components/ui/EvidenceBadge';

type ScaleComparisonWidgetData = Extract<StoryWidget, { kind: 'scale_comparison' }>;

function ReferenceIcon({ objectKey }: { objectKey: ReferenceObjectKey }) {
  const cls = 'h-4 w-4 text-[#113536]';
  switch (objectKey) {
    case 'house_cat':
      return <Cat className={cls} aria-hidden="true" />;
    case 'adult_human':
      return <User className={cls} aria-hidden="true" />;
    case 'compact_car':
      return <Car className={cls} aria-hidden="true" />;
    case 'pickup_truck':
      return <Truck className={cls} aria-hidden="true" />;
    case 'city_bus':
      return <Bus className={cls} aria-hidden="true" />;
  }
}

function formatNumber(value: number, locale: LocaleCode): string {
  return value.toLocaleString(locale === 'es' ? 'es-ES' : 'en-US', {
    maximumFractionDigits: value < 10 ? 1 : 0,
  });
}

export function ScaleComparisonWidget({
  widget,
  locale = 'en',
  silhouetteMedia,
}: {
  widget: ScaleComparisonWidgetData;
  locale?: LocaleCode;
  silhouetteMedia?: MediaAssetRecord;
}) {
  const copy = getUiCopy(locale);
  const refSpec = REFERENCE_OBJECTS[widget.referenceObjectKey];
  const refValue = getReferenceMetricValue(widget.referenceObjectKey, widget.metric);
  const chartMax = Math.max(widget.subjectMax, refValue) * 1.08;

  const subjectMinPct = Math.max(4, Math.min(100, (widget.subjectMin / chartMax) * 100));
  const subjectMaxPct = Math.max(subjectMinPct, Math.min(100, (widget.subjectMax / chartMax) * 100));
  const refPct = Math.max(3, Math.min(100, (refValue / chartMax) * 100));

  const subjectRangeLabel =
    widget.subjectMin === widget.subjectMax
      ? `${formatNumber(widget.subjectMin, locale)} ${widget.unit}`
      : `${formatNumber(widget.subjectMin, locale)}–${formatNumber(widget.subjectMax, locale)} ${widget.unit}`;

  return (
    <div
      className="rounded-2xl border border-[#275653]/30 bg-white/85 p-4 sm:p-5"
      data-testid={`widget-scale-comparison-${widget.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
          <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
            {resolveText(widget.title, locale)}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-[#B58C4F]/55 bg-[#F5F1E9] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7a5a26]">
            {copy.story.widgets.illustrativeComparison}
          </span>
          <EvidenceBadge level={widget.evidenceLevel} locale={locale} />
        </div>
      </div>

      <p className="mt-2 text-sm font-medium leading-relaxed text-[#182E2C]">
        {resolveText(widget.analogyText, locale)}
      </p>

      <div className="mt-4 space-y-3">
        {/* Subject range bar */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-[#113536]">
              {silhouetteMedia ? (
                <img
                  src={silhouetteMedia.src}
                  alt={resolveText(silhouetteMedia.alt, locale)}
                  className="h-5 w-auto opacity-90"
                />
              ) : null}
              <span>{subjectRangeLabel}</span>
            </span>
          </div>
          <div className="relative h-4 w-full overflow-hidden rounded-full bg-[#e9e3d5]">
            <div
              className="h-full rounded-full bg-[#113536] transition-[width] duration-500"
              style={{ width: `${subjectMinPct}%` }}
            />
            {subjectMaxPct > subjectMinPct && (
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 rounded-r-full bg-[#B58C4F]/70 transition-[width] duration-500"
                style={{
                  left: `${subjectMinPct}%`,
                  width: `${subjectMaxPct - subjectMinPct}%`,
                }}
              />
            )}
          </div>
        </div>

        {/* Everyday reference bar */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-[#275653]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ReferenceIcon objectKey={widget.referenceObjectKey} />
              <span>
                {copy.story.widgets.referenceLabel}: {resolveText(refSpec.label, locale)}
              </span>
            </span>
            <span className="tabular-nums font-semibold">
              ~{formatNumber(refValue, locale)} {widget.unit}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-[#e9e3d5]">
            <div
              className="h-full rounded-full bg-[#275653]/75 transition-[width] duration-500"
              style={{ width: `${refPct}%` }}
            />
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-[#275653]">
        {resolveText(refSpec.note, locale)}
        {widget.note ? ` ${resolveText(widget.note, locale)}` : ''}
      </p>
    </div>
  );
}
