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

function ReferenceIcon({
  objectKey,
  className = 'h-5 w-5',
}: {
  objectKey: ReferenceObjectKey;
  className?: string;
}) {
  switch (objectKey) {
    case 'house_cat':
      return <Cat className={className} aria-hidden="true" />;
    case 'adult_human':
      return <User className={className} aria-hidden="true" />;
    case 'compact_car':
      return <Car className={className} aria-hidden="true" />;
    case 'pickup_truck':
      return <Truck className={className} aria-hidden="true" />;
    case 'city_bus':
      return <Bus className={className} aria-hidden="true" />;
  }
}

function formatNumber(value: number): string {
  return value.toLocaleString('en-US', {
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

  const minCount = Math.floor(widget.subjectMin / refValue);
  const maxCount = Math.ceil(widget.subjectMax / refValue);
  const showPictogram = maxCount >= 1 && maxCount <= 10;

  const chartMax = Math.max(widget.subjectMax, refValue) * 1.05;
  const subjectMinPct = Math.max(4, Math.min(100, (widget.subjectMin / chartMax) * 100));
  const subjectMaxPct = Math.max(
    subjectMinPct,
    Math.min(100, (widget.subjectMax / chartMax) * 100)
  );
  const hasRange = widget.subjectMax > widget.subjectMin;

  const subjectRangeLabel = hasRange
    ? `${formatNumber(widget.subjectMin)}–${formatNumber(widget.subjectMax)} ${widget.unit}`
    : `${formatNumber(widget.subjectMin)} ${widget.unit}`;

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

      {/* Instant visual equivalence row: dinosaur silhouette ≈ repeated reference icons */}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#275653]/20 bg-[#F5F1E9]/85 px-4 py-3">
        <div className="flex items-center gap-2">
          {silhouetteMedia && (
            <img
              src={silhouetteMedia.src}
              alt={resolveText(silhouetteMedia.alt, locale)}
              className="h-8 w-auto opacity-90"
            />
          )}
          <span className="tabular-nums text-sm font-bold text-[#113536]">
            {subjectRangeLabel}
          </span>
        </div>

        <span className="text-lg font-bold text-[#B58C4F]" aria-hidden="true">
          ≈
        </span>

        {showPictogram ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {Array.from({ length: maxCount }).map((_, idx) => {
              const isUpperRange = idx >= minCount;
              return (
                <span
                  key={idx}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                    isUpperRange
                      ? 'border-dashed border-[#B58C4F] bg-[#B58C4F]/15 text-[#7a5a26]'
                      : 'border-[#113536]/30 bg-[#113536] text-[#F5F1E9]'
                  }`}
                >
                  <ReferenceIcon objectKey={widget.referenceObjectKey} className="h-4 w-4" />
                </span>
              );
            })}
            <span className="ml-1 text-xs font-medium text-[#275653]">
              {resolveText(refSpec.label, locale)} (~{formatNumber(refValue)} {widget.unit})
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#113536]">
            <ReferenceIcon objectKey={widget.referenceObjectKey} className="h-5 w-5 text-[#275653]" />
            <span>
              ~{(widget.subjectMin / refValue).toFixed(1)}–{(widget.subjectMax / refValue).toFixed(1)}×{' '}
              {resolveText(refSpec.label, locale)}
            </span>
          </div>
        )}
      </div>

      {/* Labeled range bar showing lower vs upper estimate */}
      <div className="mt-3">
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#e9e3d5]">
          <div
            className="h-full rounded-l-full bg-[#113536] transition-[width] duration-500"
            style={{ width: `${subjectMinPct}%` }}
          />
          {hasRange && (
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 rounded-r-full bg-[#B58C4F]/80 transition-[width] duration-500"
              style={{
                left: `${subjectMinPct}%`,
                width: `${subjectMaxPct - subjectMinPct}%`,
              }}
            />
          )}
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-[#275653]">
          <span>0</span>
          <span className="flex items-center gap-2">
            <span className="font-semibold text-[#113536]">
              {formatNumber(widget.subjectMin)} {widget.unit}
            </span>
            {hasRange && (
              <span className="inline-flex items-center gap-1 text-[#7a5a26]">
                <span className="inline-block h-2 w-2 rounded-full bg-[#B58C4F]" aria-hidden="true" />
                {formatNumber(widget.subjectMax)} {widget.unit} ({copy.story.widgets.scaleUpperRangeLabel})
              </span>
            )}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-[#275653]">
        {resolveText(widget.analogyText, locale)}
        {widget.note ? ` ${resolveText(widget.note, locale)}` : ''}
      </p>
    </div>
  );
}
