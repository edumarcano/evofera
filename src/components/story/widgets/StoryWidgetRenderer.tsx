'use client';

import type { ComponentType } from 'react';
import type { MediaAssetRecord, StoryWidget } from '@/lib/schemas/science';
import type { LocaleCode } from '@/content/locales/en';
import { ScaleComparisonWidget } from '@/components/story/widgets/ScaleComparisonWidget';
import { RangeMeterWidget } from '@/components/story/widgets/RangeMeterWidget';
import { GrowthArcWidget } from '@/components/story/widgets/GrowthArcWidget';
import { CompletenessMatrixWidget } from '@/components/story/widgets/CompletenessMatrixWidget';
import { RevealCardWidget } from '@/components/story/widgets/RevealCardWidget';
import { StatCalloutWidget } from '@/components/story/widgets/StatCalloutWidget';

export interface StoryWidgetRenderProps<T extends StoryWidget = StoryWidget> {
  widget: T;
  locale: LocaleCode;
  silhouetteMedia?: MediaAssetRecord;
}

/**
 * Lookup registry for deterministic StoryWidget renderers. Adding a unique widget
 * for a future species requires one schema arm, one component, and one entry here.
 */
const WIDGET_REGISTRY: {
  [K in StoryWidget['kind']]: ComponentType<
    StoryWidgetRenderProps<Extract<StoryWidget, { kind: K }>>
  >;
} = {
  scale_comparison: ScaleComparisonWidget,
  range_meter: RangeMeterWidget,
  growth_arc: GrowthArcWidget,
  completeness_matrix: CompletenessMatrixWidget,
  reveal_card: RevealCardWidget,
  stat_callout: StatCalloutWidget,
};

export function StoryWidgetRenderer({
  widget,
  locale = 'en',
  silhouetteMedia,
}: {
  widget: StoryWidget;
  locale?: LocaleCode;
  silhouetteMedia?: MediaAssetRecord;
}) {
  const Component = WIDGET_REGISTRY[widget.kind] as ComponentType<StoryWidgetRenderProps>;
  return <Component widget={widget} locale={locale} silhouetteMedia={silhouetteMedia} />;
}
