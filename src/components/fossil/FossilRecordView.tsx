'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Drawer } from 'vaul';
import {
  ArrowLeft,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  ShieldAlert,
} from 'lucide-react';
import type { FossilSpecimenRecord } from '@/lib/schemas/science';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getRegionBySlug,
  getSnapshotByMa,
  getSpeciesBySlug,
  type ContentRegistry,
} from '@/content/registry';
import { resolveText, uiCopyEn } from '@/content/locales/en';
import { SiteHeader, type NavLinkItem } from '@/components/layout/SiteHeader';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';
import { SpecimenDetailTabs } from '@/components/fossil/SpecimenDetailTabs';
import { findColocatedSpecimens } from '@/components/fossil/specimen-geo';
import {
  SNAP_EXPANDED,
  SNAP_HALF,
  SNAP_PEEK,
  SNAP_POINTS,
  sheetHeightClass,
  snapToState,
} from '@/components/ui/sheet-snaps';

const FossilRecordMap = dynamic(
  () => import('@/components/fossil/FossilRecordMap').then((mod) => mod.FossilRecordMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex h-full w-full items-center justify-center bg-[#0b2324] text-xs text-[#a9cac6]"
        data-testid="fossil-map-loading"
      >
        {uiCopyEn.fossilRecord.loadingMap}
      </div>
    ),
  }
);

export function FossilRecordView({
  registry = CONTENT_REGISTRY,
}: {
  registry?: ContentRegistry;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const originState = useMemo(() => parseExploreState(searchParams), [searchParams]);
  const locale = originState.locale ?? 'en';

  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [sheetSnap, setSheetSnap] = useState<string | number | null>(SNAP_PEEK);
  const [showMacrostrat, setShowMacrostrat] = useState(true);
  const [provenanceOpen, setProvenanceOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && provenanceOpen) setProvenanceOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [provenanceOpen]);

  const snapshot = useMemo(
    () =>
      (originState.ma ? getSnapshotByMa(originState.ma, registry) : undefined) ??
      registry.snapshots[0],
    [originState.ma, registry]
  );
  const resolvedMa = originState.ma ?? snapshot?.plateModelAgeMa;
  const resolvedRegionSlug = originState.region ?? registry.regions[0]?.slug;
  const resolvedRegion = useMemo(
    () => (resolvedRegionSlug ? getRegionBySlug(resolvedRegionSlug, registry) : undefined),
    [resolvedRegionSlug, registry]
  );

  const speciesFilter = originState.species;
  const filteredSpecimens = useMemo(() => {
    if (!speciesFilter) return registry.specimens;
    const matches = registry.specimens.filter((s) => s.speciesSlug === speciesFilter);
    return matches.length > 0 ? matches : registry.specimens;
  }, [registry.specimens, speciesFilter]);

  const activeSpecimen: FossilSpecimenRecord | undefined = useMemo(() => {
    if (originState.specimen) {
      const exact = filteredSpecimens.find((s) => s.id === originState.specimen);
      if (exact) return exact;
    }
    return filteredSpecimens[0] ?? registry.specimens[0];
  }, [originState.specimen, filteredSpecimens, registry.specimens]);

  const activeSpecies = useMemo(
    () => (activeSpecimen ? getSpeciesBySlug(activeSpecimen.speciesSlug, registry) : undefined),
    [activeSpecimen, registry]
  );

  const colocatedSpecimens = useMemo(
    () =>
      activeSpecimen ? findColocatedSpecimens(activeSpecimen, filteredSpecimens) : [],
    [activeSpecimen, filteredSpecimens]
  );

  const updateUrlState = useCallback(
    (next: { species?: string; specimen?: string }) => {
      const targetUrl = buildExploreUrl(
        '/fossil-record',
        {
          ma: resolvedMa,
          region: resolvedRegionSlug,
          species: next.species,
          specimen: next.specimen,
          locale,
        },
        { asOriginContext: true }
      );
      router.replace(targetUrl, { scroll: false });
    },
    [router, resolvedMa, resolvedRegionSlug, locale]
  );

  const handleFilterSpecies = useCallback(
    (slug: string | undefined) => {
      const nextList = slug
        ? registry.specimens.filter((s) => s.speciesSlug === slug)
        : registry.specimens;
      const keepActive = activeSpecimen && nextList.some((s) => s.id === activeSpecimen.id);
      updateUrlState({
        species: slug,
        specimen: keepActive ? activeSpecimen.id : nextList[0]?.id,
      });
    },
    [registry.specimens, activeSpecimen, updateUrlState]
  );

  const handleSelectSpecimen = useCallback(
    (specimenId: string) => {
      updateUrlState({
        species: speciesFilter,
        specimen: specimenId,
      });
    },
    [speciesFilter, updateUrlState]
  );

  const backToMapHref = buildExploreUrl('/', {
    ma: resolvedMa,
    region: resolvedRegionSlug,
    locale,
  });

  const storySlug = speciesFilter ?? activeSpecimen?.speciesSlug ?? registry.speciesSummaries[0]?.slug;
  const backToStoryHref = storySlug
    ? buildExploreUrl(
        `/species/${storySlug}`,
        { ma: resolvedMa, region: resolvedRegionSlug, locale },
        { asOriginContext: true }
      )
    : undefined;

  const backToRegionHref = resolvedRegionSlug
    ? buildExploreUrl(
        `/ecosystems/${resolvedRegionSlug}`,
        { ma: resolvedMa, region: resolvedRegionSlug, locale },
        { asOriginContext: true }
      )
    : undefined;

  const navLinks: NavLinkItem[] = [
    {
      id: 'explore',
      label: uiCopyEn.nav.explore,
      href: backToMapHref,
    },
    ...(backToRegionHref
      ? [
          {
            id: 'ecosystems' as const,
            label: uiCopyEn.nav.ecosystems,
            href: backToRegionHref,
          },
        ]
      : []),
    ...(backToStoryHref
      ? [
          {
            id: 'species' as const,
            label: uiCopyEn.nav.species,
            href: backToStoryHref,
          },
        ]
      : []),
    {
      id: 'fossil-record',
      label: uiCopyEn.nav.fossilRecord,
      href: buildExploreUrl(
        '/fossil-record',
        {
          ma: resolvedMa,
          region: resolvedRegionSlug,
          species: speciesFilter,
          specimen: activeSpecimen?.id,
          locale,
        },
        { asOriginContext: true }
      ),
      active: true,
    },
  ];

  const sheetState = snapToState(sheetSnap);
  const cycleMobileSheet = () => {
    if (sheetState === 'peek') setSheetSnap(SNAP_HALF);
    else if (sheetState === 'half') setSheetSnap(SNAP_EXPANDED);
    else setSheetSnap(SNAP_PEEK);
  };

  const renderFilterAndDirectory = (compact = false) => (
    <div className="space-y-4">
      {/* Species Filters */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#d2b27b]">
          {uiCopyEn.fossilRecord.filterHeading}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => handleFilterSpecies(undefined)}
            aria-pressed={!speciesFilter}
            className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
              !speciesFilter
                ? 'border-[#B58C4F] bg-[#B58C4F]/25 text-[#F5F1E9]'
                : 'border-[#275653] bg-[#08181a]/75 text-[#c7dedb] hover:border-[#B58C4F]'
            }`}
            data-testid="filter-species-all"
          >
            {uiCopyEn.fossilRecord.filterAll}
          </button>
          {registry.speciesSummaries.map((sp) => {
            const active = speciesFilter === sp.slug;
            return (
              <button
                key={sp.slug}
                type="button"
                onClick={() => handleFilterSpecies(sp.slug)}
                aria-pressed={active}
                className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-medium italic transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                  active
                    ? 'border-[#B58C4F] bg-[#B58C4F]/25 text-[#F5F1E9]'
                    : 'border-[#275653] bg-[#08181a]/75 text-[#c7dedb] hover:border-[#B58C4F]'
                }`}
                data-testid={`filter-species-${sp.slug}`}
              >
                {sp.commonLabel ? resolveText(sp.commonLabel, locale) : sp.binomialName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Specimen Directory */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#d2b27b]">
          {uiCopyEn.fossilRecord.directoryHeading} ({filteredSpecimens.length})
        </p>
        <ul className={`mt-2 ${compact ? 'grid grid-cols-1 gap-2' : 'space-y-2'}`} data-testid="specimen-directory">
          {filteredSpecimens.map((spec) => {
            const isSelected = activeSpecimen?.id === spec.id;
            return (
              <li key={spec.id}>
                <button
                  type="button"
                  onClick={() => handleSelectSpecimen(spec.id)}
                  aria-pressed={isSelected}
                  className={`flex min-h-11 w-full flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                    isSelected
                      ? 'border-[#B58C4F] bg-[#113536] text-[#F5F1E9]'
                      : 'border-[#275653]/80 bg-[#08181a]/75 text-[#d2e7e4] hover:border-[#B58C4F]'
                  }`}
                  data-testid={`specimen-dir-${spec.id}`}
                >
                  <span className="text-xs font-semibold">
                    {spec.catalogNumber}
                    {spec.nickname ? ` · "${spec.nickname}"` : ''}
                  </span>
                  <span className="mt-0.5 text-[11px] text-[#9ec2be]">
                    {spec.formation} · {resolveText(spec.localityLabel, locale)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );

  const renderBackLinks = () => (
    <div className="flex flex-wrap gap-2">
      {backToStoryHref && (
        <Link
          href={backToStoryHref}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#B58C4F]/80 bg-[#113536] px-3.5 text-xs font-medium text-[#F5F1E9] transition-colors hover:border-[#ebd2a4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
          data-testid="back-to-story-link"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#d2b27b]" aria-hidden="true" />
          <span>{uiCopyEn.fossilRecord.backToStory}</span>
        </Link>
      )}
      <Link
        href={backToMapHref}
        className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#275653] bg-[#08181a] px-3.5 text-xs font-medium text-[#ebd2a4] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
        data-testid="back-to-map-link"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>
          {uiCopyEn.fossilRecord.backToMap}
          {resolvedMa ? ` (${resolvedMa} Ma)` : ''}
        </span>
      </Link>
    </div>
  );

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#08181a] text-[#F5F1E9]">
      <SiteHeader
        locale={locale}
        eraBadge={uiCopyEn.fossilRecord.title}
        navLinks={navLinks}
        onOpenSources={snapshot ? () => setProvenanceOpen(true) : undefined}
        sourcesLabel={uiCopyEn.controls.openProvenance}
      />

      {/* Interactive MapLibre GL JS + Macrostrat Basemap */}
      <div className="h-full w-full">
        <FossilRecordMap
          specimens={filteredSpecimens}
          selectedSpecimenId={activeSpecimen?.id}
          onSelectSpecimen={handleSelectSpecimen}
          showMacrostrat={showMacrostrat}
          onToggleMacrostrat={() => setShowMacrostrat((v) => !v)}
          hideMobileControls={isMobileViewport && sheetState !== 'peek'}
        />
      </div>

      {/* Desktop Left Directory & Filters Rail */}
      {!isMobileViewport && (
        <aside
          aria-label={uiCopyEn.fossilRecord.directoryAriaLabel}
          className="fixed top-20 bottom-14 left-4 z-20 hidden w-80 flex-col overflow-hidden rounded-2xl border border-[#275653] bg-[#0e2d2e]/95 shadow-2xl backdrop-blur-md md:flex"
          data-testid="fossil-directory-desktop"
        >
          <div className="border-b border-[#275653]/80 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d2b27b]">
              {uiCopyEn.fossilRecord.eyebrow}
            </p>
            <h1 className="font-display mt-0.5 text-2xl font-semibold text-[#F5F1E9]">
              {uiCopyEn.fossilRecord.title}
            </h1>
            <p
              className="mt-2 flex items-start gap-2 rounded-xl border border-[#B58C4F]/40 bg-[#08181a]/75 p-2.5 text-[11px] leading-relaxed text-[#ebd2a4]"
              data-testid="fossil-record-caveat"
            >
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B58C4F]" aria-hidden="true" />
              <span>{uiCopyEn.fossilRecord.caveat}</span>
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-4">{renderFilterAndDirectory(false)}</div>

          <div className="border-t border-[#275653]/80 bg-[#0b2324]/95 p-3">
            {renderBackLinks()}
          </div>
        </aside>
      )}

      {/* Desktop Right Warm Paper Specimen Inspector */}
      {!isMobileViewport && activeSpecimen && (
        <aside
          aria-label={uiCopyEn.fossilRecord.inspectorAriaLabel}
          className="fixed top-20 right-4 bottom-6 z-20 hidden w-[420px] flex-col overflow-y-auto md:flex"
          data-testid="fossil-inspector-desktop"
        >
          <SpecimenDetailTabs
            specimen={activeSpecimen}
            species={activeSpecies}
            colocatedSpecimens={colocatedSpecimens}
            onSelectSpecimen={handleSelectSpecimen}
            originMa={resolvedMa}
            originRegion={resolvedRegion?.slug ?? resolvedRegionSlug}
            locale={locale}
          />
        </aside>
      )}

      {/* Mobile Non-Modal 3-State Specimen Sheet */}
      {isMobileViewport && activeSpecimen && (
        <Drawer.Root
          open={true}
          onOpenChange={(open) => {
            if (!open) setSheetSnap(SNAP_PEEK);
          }}
          modal={false}
          dismissible={false}
          snapPoints={SNAP_POINTS}
          activeSnapPoint={sheetSnap}
          setActiveSnapPoint={setSheetSnap}
          fadeFromIndex={2}
        >
          <Drawer.Portal>
            <Drawer.Content
              aria-label={uiCopyEn.fossilRecord.mobileSheetAriaLabel}
              onPointerDownOutside={(e) => e.preventDefault()}
              onInteractOutside={(e) => e.preventDefault()}
              className="fixed inset-x-0 bottom-0 z-20 h-dvh max-h-dvh rounded-t-2xl border-t border-[#275653] bg-[#0e2d2e]/97 text-[#F5F1E9] shadow-2xl backdrop-blur-md outline-none md:hidden"
              data-testid="fossil-sheet-mobile"
              data-sheet-state={sheetState}
            >
              <div className={`flex flex-col ${sheetHeightClass(sheetState)}`}>
                <Drawer.Title className="sr-only">{uiCopyEn.fossilRecord.title}</Drawer.Title>
                <Drawer.Description className="sr-only">
                  {uiCopyEn.fossilRecord.caveat}
                </Drawer.Description>

                {/* Drag Handle & Header */}
                <div className="shrink-0 px-4 pt-2.5 pb-2.5">
                  <div className="mx-auto mb-2 h-1.5 w-11 rounded-full bg-[#3f7571]" aria-hidden="true" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[#d2b27b]">
                        {activeSpecimen.formation} · {filteredSpecimens.length}{' '}
                        {uiCopyEn.fossilRecord.specimensCountSuffix}
                      </p>
                      <h1 className="font-display truncate text-xl font-semibold text-[#F5F1E9]">
                        {activeSpecimen.catalogNumber}
                        {activeSpecimen.nickname ? ` · "${activeSpecimen.nickname}"` : ''}
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={cycleMobileSheet}
                      aria-label={`Switch fossil sheet view (current: ${sheetState})`}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#B58C4F]/75 bg-[#113536] px-3.5 text-xs font-medium text-[#ebd2a4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                      data-testid="mobile-fossil-sheet-toggle"
                    >
                      {sheetState === 'peek' && <Layers className="h-3.5 w-3.5" aria-hidden="true" />}
                      {sheetState === 'half' && (
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {sheetState === 'expanded' && (
                        <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {sheetState === 'peek'
                          ? uiCopyEn.fossilRecord.openSheetExplore
                          : sheetState === 'half'
                            ? uiCopyEn.fossilRecord.openSheetExpanded
                            : uiCopyEn.fossilRecord.openSheetPeek}
                      </span>
                    </button>
                  </div>

                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#c7dedb]">
                    <MapPin className="mr-1 inline h-3 w-3 text-[#B58C4F]" aria-hidden="true" />
                    {uiCopyEn.fossilRecord.precisionLabels[activeSpecimen.localityPrecision]}
                  </p>
                </div>

                {sheetState === 'peek' && (
                  <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <p
                      className="line-clamp-2 rounded-xl border border-[#B58C4F]/40 bg-[#08181a]/75 px-3 py-2 text-[11px] text-[#ebd2a4]"
                      data-testid="fossil-record-caveat"
                    >
                      {uiCopyEn.fossilRecord.caveat}
                    </p>
                  </div>
                )}

                {sheetState === 'half' && (
                  <div
                    data-vaul-no-drag
                    className="flex-1 space-y-3 overflow-y-auto px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]"
                  >
                    {renderFilterAndDirectory(true)}
                  </div>
                )}

                {sheetState === 'expanded' && (
                  <div
                    data-vaul-no-drag
                    className="flex-1 space-y-4 overflow-y-auto px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))]"
                  >
                    <p
                      className="rounded-xl border border-[#B58C4F]/40 bg-[#08181a]/75 p-3 text-xs leading-relaxed text-[#ebd2a4]"
                      data-testid="fossil-record-caveat"
                    >
                      {uiCopyEn.fossilRecord.caveat}
                    </p>
                    {renderFilterAndDirectory(true)}
                    <SpecimenDetailTabs
                      specimen={activeSpecimen}
                      species={activeSpecies}
                      colocatedSpecimens={colocatedSpecimens}
                      onSelectSpecimen={handleSelectSpecimen}
                      originMa={resolvedMa}
                      originRegion={resolvedRegion?.slug ?? resolvedRegionSlug}
                      locale={locale}
                    />
                    {renderBackLinks()}
                  </div>
                )}
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}

      {snapshot && (
        <ProvenanceModal
          open={provenanceOpen}
          onClose={() => setProvenanceOpen(false)}
          snapshot={snapshot}
          locale={locale}
        />
      )}
    </main>
  );
}
