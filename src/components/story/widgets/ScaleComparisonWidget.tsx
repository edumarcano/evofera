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
      className="py-1"
      data-testid={`widget-scale-comparison-${widget.id}`}
    >
      <div className="flex items-center gap-2">
        <Scale className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold leading-snug text-[#113536]">
          {resolveText(widget.title, locale)}
        </h3>
      </div>

      {/* Instant visual equivalence row directly on Warm Paper */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-[#275653]/18 py-3">
        <div className="flex items-center gap-2">
          {silhouetteMedia && (
            <img
              src={silhouetteMedia.src}
              alt={resolveText(silhouetteMedia.alt, locale)}
              className="h-7 w-auto opacity-85"
            />
          )}
          <span className="tabular-nums text-sm font-bold text-[#113536]">
            {subjectRangeLabel}
          </span>
        </div>

        <span className="text-base font-semibold text-[#B58C4F]" aria-hidden="true">
          ≈
        </span>

        {showPictogram ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {Array.from({ length: maxCount }).map((_, idx) => {
              const isUpperRange = idx >= minCount;
              return (
                <span
                  key={idx}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md ${
                    isUpperRange
                      ? 'border border-dashed border-[#B58C4F] text-[#7a5a26]'
                      : 'bg-[#113536] text-[#F5F1E9]'
                  }`}
                >
                  <ReferenceIcon objectKey={widget.referenceObjectKey} className="h-3.5 w-3.5" />
                </span>
              );
            })}
            <span className="ml-1 text-xs text-[#275653]">
              {resolveText(refSpec.label, locale)} (~{formatNumber(refValue)} {widget.unit})
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#113536]">
            <ReferenceIcon objectKey={widget.referenceObjectKey} className="h-4 w-4 text-[#275653]" />
            <span>
              ~{(widget.subjectMin / refValue).toFixed(1)}–{(widget.subjectMax / refValue).toFixed(1)}×{' '}
              {resolveText(refSpec.label, locale)}
            </span>
          </div>
        )}
      </div>

      {/* Slim labeled estimate bar */}
      <div className="mt-3">
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#e5decb]">
          <div
            className="h-full rounded-l-full bg-[#113536] transition-[width] duration-500"
            style={{ width: `${subjectMinPct}%` }}
          />
          {hasRange && (
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 rounded-r-full bg-[#B58C4F]/85 transition-[width] duration-500"
              style={{
                left: `${subjectMinPct}%`,
                width: `${subjectMaxPct - subjectMinPct}%`,
              }}
            />
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-[#275653]">
          <span>0</span>
          <span className="flex items-center gap-2.5">
            <span className="font-semibold text-[#113536]">
              {formatNumber(widget.subjectMin)} {widget.unit}
            </span>
            {hasRange && (
              <span className="inline-flex items-center gap-1 text-[#7a5a26]">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#B58C4F]" aria-hidden="true" />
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
