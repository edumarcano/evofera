'use client';

import Link from 'next/link';
import { ArrowRight, Info, X } from 'lucide-react';
import type {
  AncientRegionRecord,
  MediaAssetRecord,
  SpeciesCollectionSummary,
} from '@/lib/schemas/science';
import { exhibitionHref } from '@/lib/state/destinations';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import { useSidePicker } from '@/components/ui/sheet-snaps';

export interface RegionPickerProps {
  region: AncientRegionRecord;
  species: SpeciesCollectionSummary[];
  mediaAssets: MediaAssetRecord[];
  locale?: LocaleCode;
  onClose: () => void;
  onOpenSources?: () => void;
}

export function RegionPickerList({
  region, species, mediaAssets, locale = 'en', onOpenSources, layout,
}: Omit<RegionPickerProps, 'onClose'> & { layout: 'desktop' | 'half' | 'expanded' }) {
  const copy = getUiCopy(locale);
  const mediaById = new Map(mediaAssets.map((asset) => [asset.id, asset]));
  const platform = layout === 'desktop' ? 'desktop' : 'mobile';

  return (
    <>
      <div
        key={region.slug}
        data-sheet-no-drag
        data-picker-list
        data-testid={`${platform}-species-${layout === 'expanded' ? 'expanded-' : ''}list`}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5"
      >
        {species.map((animal) => (
          <SpeciesCollectionCard
            key={animal.slug}
            species={animal}
            heroMedia={animal.heroMediaId ? mediaById.get(animal.heroMediaId) : undefined}
            regionSlug={region.slug}
            locale={locale}
            variant="preview"
          />
        ))}
        <div className="space-y-2 border-t border-[#355a56] py-3 text-xs leading-relaxed text-[#bfd6ce]">
          <p>{resolveText(region.hook, locale)}</p>
          <p>
            <strong>{copy.regionPreview.fossilWindowLabel}</strong>{' '}
            {resolveText(region.fossilWindowLabel, locale)}
          </p>
          <p>{resolveText(region.caveat, locale)}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 border-t border-[#355a56] px-3 py-2 [@media(max-height:480px)]:py-1">
        <Link
          href={exhibitionHref(region.slug, locale)}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#e9c384] px-2 text-center text-xs font-semibold text-[#102d2e] hover:bg-[#f9d494] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efc585]"
          data-testid={`open-exhibition-${platform}`}
        >
          {copy.regionPreview.openExhibition}
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
        {onOpenSources && (
          <button
            type="button"
            onClick={onOpenSources}
            aria-label={copy.header.compactSources}
            title={copy.header.compactSources}
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 focus-visible:outline-[#efc585]"
          >
            <Info className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </>
  );
}

export function RegionCollectionDesktop(props: RegionPickerProps) {
  const { region, species, locale = 'en', onClose } = props;
  const copy = getUiCopy(locale);
  const name = resolveText(region.name, locale);
  if (!useSidePicker()) return null;

  return (
    <aside
      aria-label={`${name} ${copy.regionPreview.drawerAriaSuffix}`}
      data-earth-picker
      className="fixed top-[66px] right-3 bottom-[82px] z-20 flex w-[min(380px,45vw)] flex-col overflow-hidden rounded-xl bg-[#0e3233] text-(--evo-paper) inset-ring inset-ring-[#315451] shadow-2xl"
      data-testid="region-collection-desktop"
    >
      <div className="flex shrink-0 items-center justify-between gap-1 py-3 pr-2 pl-3.5 [@media(max-height:480px)]:py-0.5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-widest text-[#efc585] uppercase [@media(max-height:480px)]:hidden">
            {resolveText(region.paleoLandmass, locale)} · {species.length} {copy.regionPreview.speciesCountSuffix}
          </p>
          <h2 className="font-display text-[25px] leading-[1.05] font-bold text-balance [@media(max-height:480px)]:text-xl">
            {name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.regionPreview.closeDrawerAria}
          className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 focus-visible:outline-[#efc585]"
          data-testid="close-region-collection-desktop"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <RegionPickerList {...props} layout="desktop" />
    </aside>
  );
}
