'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Drawer } from 'vaul';
import { ArrowUpRight, Layers, Maximize2, Minimize2, X } from 'lucide-react';
import type {
  AncientRegionRecord,
  MediaAssetRecord,
  SpeciesCollectionSummary,
} from '@/lib/schemas/science';
import { buildExploreUrl } from '@/lib/state/explore-url';
import { resolveText, uiCopyEn, type LocaleCode } from '@/content/locales/en';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';

export type MobileSheetState = 'peek' | 'half' | 'expanded';

const SNAP_PEEK = '210px';
const SNAP_HALF = 0.56;
const SNAP_EXPANDED = 0.85;
const SNAP_POINTS: (string | number)[] = [SNAP_PEEK, SNAP_HALF, SNAP_EXPANDED];

function snapToState(snap: string | number | null): MobileSheetState {
  if (snap === SNAP_EXPANDED) return 'expanded';
  if (snap === SNAP_HALF) return 'half';
  return 'peek';
}

export function RegionCollectionMobile({
  region,
  species,
  mediaAssets,
  snapshotMa,
  locale = 'en',
  onClose,
  onSheetStateChange,
}: {
  region: AncientRegionRecord;
  species: SpeciesCollectionSummary[];
  mediaAssets: MediaAssetRecord[];
  snapshotMa: number;
  locale?: LocaleCode;
  onClose: () => void;
  onSheetStateChange?: (state: MobileSheetState) => void;
}) {
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [snap, setSnap] = useState<string | number | null>(SNAP_PEEK);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setSnap(SNAP_PEEK);
  }, [region.slug]);

  const sheetState = snapToState(snap);

  useEffect(() => {
    onSheetStateChange?.(sheetState);
  }, [sheetState, onSheetStateChange]);

  if (!isMobileViewport) return null;

  const mediaById = new Map(mediaAssets.map((m) => [m.id, m]));
  const exhibitionHref = buildExploreUrl(
    `/ecosystems/${region.slug}`,
    { ma: snapshotMa, region: region.slug, locale },
    { asOriginContext: true }
  );

  const cycleSheetState = () => {
    if (sheetState === 'peek') setSnap(SNAP_HALF);
    else if (sheetState === 'half') setSnap(SNAP_EXPANDED);
    else setSnap(SNAP_PEEK);
  };

  const cycleLabel =
    sheetState === 'peek' ? 'Explore' : sheetState === 'half' ? 'Full View' : 'Peek';

  return (
    <Drawer.Root
      open={true}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      modal={false}
      dismissible={true}
      snapPoints={SNAP_POINTS}
      activeSnapPoint={snap}
      setActiveSnapPoint={setSnap}
      fadeFromIndex={2}
    >
      <Drawer.Portal>
        <Drawer.Content
          aria-label={`${resolveText(region.name, locale)} mobile collection sheet`}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-x-0 bottom-0 z-20 h-dvh max-h-dvh rounded-t-2xl border-t border-[#275653] bg-[#0e2d2e]/97 text-[#F5F1E9] shadow-2xl backdrop-blur-md outline-none md:hidden"
          data-testid="region-collection-mobile"
          data-sheet-state={sheetState}
        >
          <div
            className={`flex flex-col ${
              sheetState === 'half'
                ? 'h-[56dvh]'
                : sheetState === 'expanded'
                  ? 'h-[85dvh]'
                  : 'h-[210px]'
            }`}
          >
            <Drawer.Title className="sr-only">
              {resolveText(region.name, locale)} Regional Collection
            </Drawer.Title>
          <Drawer.Description className="sr-only">
            {resolveText(region.hook, locale)}
          </Drawer.Description>

          {/* Drag handle & Header */}
          <div className="shrink-0 px-4 pt-2.5 pb-3">
            <div className="mx-auto mb-2.5 h-1.5 w-11 rounded-full bg-[#3f7571]" aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d2b27b]">
                  {resolveText(region.paleoLandmass, locale)} · {species.length} Species
                </p>
                <h2 className="font-display truncate text-xl font-semibold text-[#F5F1E9]">
                  {resolveText(region.name, locale)}
                </h2>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={cycleSheetState}
                  aria-label={`Switch sheet view (current: ${sheetState})`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#B58C4F]/70 bg-[#113536] px-3.5 text-xs font-medium text-[#ebd2a4] transition-colors hover:border-[#d2b27b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  data-testid="mobile-sheet-toggle"
                >
                  {sheetState === 'peek' && <Layers className="h-3.5 w-3.5" aria-hidden="true" />}
                  {sheetState === 'half' && (
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {sheetState === 'expanded' && (
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{cycleLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={uiCopyEn.controls.closePanel}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  data-testid="close-region-collection-mobile"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <p className={`mt-1.5 text-xs leading-snug text-[#d9e5e3] ${sheetState === 'peek' ? 'line-clamp-1' : 'line-clamp-2'}`}>
              {resolveText(region.hook, locale)}
            </p>
          </div>

          {/* Peek teaser */}
          {sheetState === 'peek' && (
            <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#275653]/80 bg-[#08181a]/70 px-3 py-2 text-[11px] text-[#b8d4d1]">
                <span className="truncate">{resolveText(region.fossilWindowLabel, locale)}</span>
                <span className="shrink-0 font-medium text-[#ebd2a4]">Tap Explore ↑</span>
              </div>
            </div>
          )}

          {/* Half: horizontal swipeable carousel isolated from vertical drag */}
          {sheetState === 'half' && (
            <div
              data-vaul-no-drag
              className="flex-1 overflow-x-hidden overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
              <div
                data-testid="mobile-species-carousel"
                className="flex snap-x snap-mandatory gap-3 overflow-x-auto touch-pan-x pb-2"
              >
                {species.map((sp) => (
                  <SpeciesCollectionCard
                    key={sp.slug}
                    species={sp}
                    heroMedia={mediaById.get(sp.heroMediaId)}
                    silhouetteMedia={
                      sp.silhouetteMediaId ? mediaById.get(sp.silhouetteMediaId) : undefined
                    }
                    snapshotMa={snapshotMa}
                    regionSlug={region.slug}
                    locale={locale}
                    variant="carousel"
                  />
                ))}
              </div>
            </div>
          )}

          {/* Expanded: scrollable showcase + sticky gallery footer */}
          {sheetState === 'expanded' && (
            <>
              <div
                data-vaul-no-drag
                className="flex-1 space-y-4 overflow-y-auto px-4 pt-1 pb-4"
                data-testid="mobile-species-expanded-list"
              >
                <dl className="grid grid-cols-1 gap-2 rounded-xl border border-[#275653]/80 bg-[#08181a]/65 p-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-[#9ec2be]">{uiCopyEn.regionPreview.mapModelLabel}</dt>
                    <dd className="font-medium text-[#F5F1E9]">
                      {resolveText(region.mapReconstructionLabel, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#9ec2be]">{uiCopyEn.regionPreview.fossilWindowLabel}</dt>
                    <dd className="font-medium text-[#ebd2a4]">
                      {resolveText(region.fossilWindowLabel, locale)}
                    </dd>
                  </div>
                </dl>

                {species.map((sp) => (
                  <SpeciesCollectionCard
                    key={sp.slug}
                    species={sp}
                    heroMedia={mediaById.get(sp.heroMediaId)}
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

              <div className="shrink-0 border-t border-[#275653]/80 bg-[#0b2324]/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <Link
                  href={exhibitionHref}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#B58C4F] bg-[#B58C4F]/25 px-4 text-xs font-semibold text-[#F5F1E9]"
                  data-testid="open-exhibition-mobile"
                >
                  <span>Open Full Regional Exhibition</span>
                  <ArrowUpRight className="h-4 w-4 text-[#ebd2a4]" aria-hidden="true" />
                </Link>
              </div>
            </>
          )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
