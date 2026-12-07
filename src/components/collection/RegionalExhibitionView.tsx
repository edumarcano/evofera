'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Compass, Layers, ShieldAlert } from 'lucide-react';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getRegionBySlug,
  getSnapshotById,
  getSpeciesForRegion,
} from '@/content/registry';
import { resolveText, uiCopyEn } from '@/content/locales/en';
import { SiteHeader, type NavLinkItem } from '@/components/layout/SiteHeader';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';

export function RegionalExhibitionView({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const originState = useMemo(() => parseExploreState(searchParams), [searchParams]);
  const locale = originState.locale ?? 'en';

  const region = useMemo(() => getRegionBySlug(slug), [slug]);
  const snapshot = useMemo(
    () => (region ? getSnapshotById(region.snapshotId) : undefined) ?? CONTENT_REGISTRY.snapshots[0],
    [region]
  );
  const species = useMemo(() => (region ? getSpeciesForRegion(region.slug) : []), [region]);
  const mediaById = useMemo(
    () => new Map(CONTENT_REGISTRY.mediaAssets.map((m) => [m.id, m])),
    []
  );

  const [provenanceOpen, setProvenanceOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && provenanceOpen) setProvenanceOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [provenanceOpen]);

  if (!region) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[#08181a] px-6 text-center text-[#F5F1E9]">
        <h1 className="font-display text-3xl font-semibold">Region not found</h1>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#B58C4F] px-5 text-sm font-medium text-[#ebd2a4]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return to Ancient Earth</span>
        </Link>
      </main>
    );
  }

  const resolvedMa = originState.ma ?? snapshot.plateModelAgeMa;
  const resolvedRegionSlug = originState.region ?? region.slug;
  const featuredSpeciesSlug =
    species[0]?.slug ??
    region.featuredSpeciesSlugs[0] ??
    CONTENT_REGISTRY.speciesSummaries[0]?.slug;

  const returnToMapHref = buildExploreUrl('/', {
    ma: resolvedMa,
    region: resolvedRegionSlug,
    locale,
  });

  const navLinks: NavLinkItem[] = [
    {
      id: 'explore',
      label: uiCopyEn.nav.explore,
      href: returnToMapHref,
    },
    {
      id: 'ecosystems',
      label: uiCopyEn.nav.ecosystems,
      href: buildExploreUrl(
        `/ecosystems/${region.slug}`,
        {
          ma: resolvedMa,
          region: resolvedRegionSlug,
          locale,
        },
        { asOriginContext: true }
      ),
      active: true,
    },
    ...(featuredSpeciesSlug
      ? [
          {
            id: 'species' as const,
            label: uiCopyEn.nav.species,
            href: buildExploreUrl(
              `/species/${featuredSpeciesSlug}`,
              {
                ma: resolvedMa,
                region: resolvedRegionSlug,
                locale,
              },
              { asOriginContext: true }
            ),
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
          locale,
        },
        { asOriginContext: true }
      ),
    },
    {
      id: 'about',
      label: uiCopyEn.nav.about,
      href: buildExploreUrl('/about', {
        ma: resolvedMa,
        region: resolvedRegionSlug,
        locale,
      }),
    },
  ];

  return (
    <div className="min-h-dvh bg-[#08181a] text-[#F5F1E9]">
      <SiteHeader
        locale={locale}
        eraBadge={resolveText(snapshot.eraLabel, locale)}
        modelAgePill={`~${snapshot.plateModelAgeMa} Ma Reconstruction`}
        navLinks={navLinks}
        onOpenSources={() => setProvenanceOpen(true)}
        sourcesLabel={uiCopyEn.controls.openProvenance}
        originMa={resolvedMa}
        originRegion={resolvedRegionSlug}
      />

      <main className="mx-auto max-w-6xl px-4 pt-32 pb-16 sm:px-6 md:pt-24">
        {/* Back Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={returnToMapHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#275653] bg-[#0d2829] px-4 text-xs font-medium text-[#ebd2a4] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="back-to-map-link"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Ancient Earth ({snapshot.plateModelAgeMa} Ma)</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#275653] bg-[#0b2324] px-3 py-1 text-xs text-[#a9cac6]">
            <Layers className="h-3.5 w-3.5 text-[#B58C4F]" aria-hidden="true" />
            <span>{species.length} Verified Regional Taxa</span>
          </span>
        </div>

        {/* Regional Header Banner */}
        <section className="rounded-3xl border border-[#275653] bg-gradient-to-br from-[#113536]/90 via-[#0d2829]/95 to-[#08181a] p-6 shadow-2xl sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#d2b27b]">
            {resolveText(region.paleoLandmass, locale)} Paleogeographic Corridor
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-[#F5F1E9] sm:text-5xl">
            {resolveText(region.name, locale)}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#e6e1d7] sm:text-lg">
            {resolveText(region.ecologicalSummary, locale)}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {region.environmentTags.map((tag, idx) => (
              <span
                key={idx}
                className="rounded-full border border-[#275653] bg-[#08181a]/75 px-3 py-1 text-xs font-medium text-[#c8e0dd]"
              >
                {resolveText(tag, locale)}
              </span>
            ))}
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-[#275653]/80 bg-[#08181a]/70 p-4 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
              <div>
                <dt className="text-[#9ec2be]">{uiCopyEn.regionPreview.mapModelLabel}</dt>
                <dd className="mt-0.5 font-semibold text-[#F5F1E9]">
                  {resolveText(region.mapReconstructionLabel, locale)}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#ebd2a4]" aria-hidden="true" />
              <div>
                <dt className="text-[#9ec2be]">{uiCopyEn.regionPreview.fossilWindowLabel}</dt>
                <dd className="mt-0.5 font-semibold text-[#ebd2a4]">
                  {resolveText(region.fossilWindowLabel, locale)}
                </dd>
              </div>
            </div>
          </dl>

          <p className="mt-4 rounded-xl border border-[#B58C4F]/35 bg-[#1a221c]/60 px-4 py-3 text-xs leading-relaxed text-[#ebd2a4]">
            {resolveText(region.caveat, locale)}
          </p>
        </section>

        {/* Curated Species Grid */}
        <section aria-label="Species exhibition" className="mt-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F5F1E9]">
                Featured {resolveText(snapshot.eraLabel, locale)} Dinosaurs
              </h2>
              <p className="mt-1 text-sm text-[#a9cac6]">
                Each card tracks legal media licensing separately from scientific reliability and cites primary sources.
              </p>
            </div>
          </div>

          <div
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            data-testid="exhibition-species-grid"
          >
            {species.map((sp) => (
              <SpeciesCollectionCard
                key={sp.slug}
                species={sp}
                heroMedia={mediaById.get(sp.heroMediaId)}
                silhouetteMedia={
                  sp.silhouetteMediaId ? mediaById.get(sp.silhouetteMediaId) : undefined
                }
                snapshotMa={resolvedMa}
                regionSlug={resolvedRegionSlug}
                locale={locale}
                variant="gallery"
              />
            ))}
          </div>
        </section>
      </main>

      <ProvenanceModal
        open={provenanceOpen}
        onClose={() => setProvenanceOpen(false)}
        snapshot={snapshot}
        locale={locale}
      />
    </div>
  );
}
