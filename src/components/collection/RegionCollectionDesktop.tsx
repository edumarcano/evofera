'use client';

import Link from 'next/link';
import { ArrowUpRight, Info, X } from 'lucide-react';
import type {
  AncientRegionRecord,
  MediaAssetRecord,
  SpeciesCollectionSummary,
} from '@/lib/schemas/science';
import { buildExploreUrl } from '@/lib/state/explore-url';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';

export function RegionCollectionDesktop({
  region,
  species,
  mediaAssets,
  snapshotMa,
  locale = 'en',
  onClose,
  onOpenSources,
}: {
  region: AncientRegionRecord;
  species: SpeciesCollectionSummary[];
  mediaAssets: MediaAssetRecord[];
  snapshotMa: number;
  locale?: LocaleCode;
  onClose: () => void;
  onOpenSources: () => void;
}) {
  const copy = getUiCopy(locale);
  const mediaById = new Map(mediaAssets.map((m) => [m.id, m]));
  const exhibitionHref = buildExploreUrl(
    `/ecosystems/${region.slug}`,
    { ma: snapshotMa, region: region.slug, locale },
    { asOriginContext: true }
  );

  const featuredCountLabel = copy.regionPreview.featuredSpeciesPrefix
    ? `${copy.regionPreview.featuredSpeciesPrefix} ${species.length} ${copy.regionPreview.featuredSpeciesSuffix}`
    : `${species.length} ${copy.regionPreview.featuredSpeciesSuffix}`;

  return (
    <aside
      aria-label={`${resolveText(region.name, locale)} ${copy.regionPreview.drawerAriaSuffix}`}
      className="fixed top-20 right-20 bottom-6 z-20 hidden w-[440px] flex-col overflow-hidden rounded-2xl border border-[#275653] bg-[#0e2d2e]/95 shadow-2xl backdrop-blur-md md:flex lg:w-[468px]"
      data-testid="region-collection-desktop"
    >
      {/* Header */}
      <div className="border-b border-[#275653]/80 p-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d2b27b]">
              {resolveText(region.paleoLandmass, locale)} · {featuredCountLabel}
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-semibold text-[#F5F1E9]">
              {resolveText(region.name, locale)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.regionPreview.closeDrawerAria}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#275653] text-[#c7dedb] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="close-region-collection-desktop"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-[#e6e1d7]">
          {resolveText(region.hook, locale)}
        </p>

        <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#275653]/80 bg-[#08181a]/65 p-2.5 text-[11px]">
          <div>
            <dt className="text-[#9ec2be]">{copy.regionPreview.mapModelLabel}</dt>
            <dd className="font-medium text-[#F5F1E9]">
              {resolveText(region.mapReconstructionLabel, locale)}
            </dd>
          </div>
          <div>
            <dt className="text-[#9ec2be]">{copy.regionPreview.fossilWindowLabel}</dt>
            <dd className="font-medium text-[#ebd2a4]">
              {resolveText(region.fossilWindowLabel, locale)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Scrollable Species Gallery */}
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {species.map((sp) => (
          <SpeciesCollectionCard
            key={sp.slug}
            species={sp}
            heroMedia={sp.heroMediaId ? mediaById.get(sp.heroMediaId) : undefined}
            silhouetteMedia={
              sp.silhouetteMediaId ? mediaById.get(sp.silhouetteMediaId) : undefined
            }
            snapshotMa={snapshotMa}
            regionSlug={region.slug}
            locale={locale}
            variant="drawer"
          />
        ))}

        <p className="rounded-xl border border-[#275653]/75 bg-[#08181a]/65 p-3 text-xs leading-relaxed text-[#b5d0cd]">
          {resolveText(region.caveat, locale)}
        </p>
      </div>

      {/* Sticky Footer CTA */}
      <div className="flex items-center justify-between gap-2 border-t border-[#275653]/80 bg-[#0b2324]/95 px-5 py-3">
        <Link
          href={exhibitionHref}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-[#B58C4F] bg-[#B58C4F]/20 px-4 text-xs font-semibold text-[#F5F1E9] transition-colors hover:bg-[#B58C4F]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="open-exhibition-desktop"
        >
          <span>{copy.regionPreview.openExhibition}</span>
          <ArrowUpRight className="h-4 w-4 text-[#ebd2a4]" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={onOpenSources}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] px-3.5 text-xs font-medium text-[#c7dedb] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
        >
          <Info className="h-3.5 w-3.5 text-[#B58C4F]" aria-hidden="true" />
          <span>{copy.header.compactSources}</span>
        </button>
      </div>
    </aside>
  );
}
