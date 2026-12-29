'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowLeftRight } from 'lucide-react';
import { comparisonHref, exhibitionHref, mapHref, resolveComparison, resolveRegionContext } from '@/lib/state/destinations';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getMediaById, getSpeciesForRegion, type ContentRegistry,
} from '@/content/registry';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { useJourney } from '@/components/layout/JourneyProvider';
import { ReturnLink } from '@/components/layout/ReturnLink';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import { MapSourcesButton, ProvenanceModal } from '@/components/map/ProvenanceModal';
import { PaperFrame } from '@/components/layout/PaperFrame';
import { RegionScene } from './RegionScene';
import { SpeciesComparison } from '@/components/collection/SpeciesComparison';
import { EvidenceDrawer } from '@/components/story/EvidenceDrawer';

export function RegionalExhibitionView({ slug, registry = CONTENT_REGISTRY }: {
  slug: string;
  registry?: ContentRegistry;
}) {
  const { parent } = useJourney();
  const searchParams = useSearchParams();
  const { locale = 'en', compare } = parseExploreState(searchParams);
  const copy = getUiCopy(locale);
  const context = resolveRegionContext(slug, registry);
  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>();

  if (!context) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[#08181a] px-6 text-center text-[#F5F1E9]">
        <h1 className="font-display text-3xl font-semibold">{copy.exhibition.notFound}</h1>
        <Link
          href={buildExploreUrl('/', { locale })}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#B58C4F] px-5 text-sm font-medium text-[#ebd2a4]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{copy.exhibition.returnToMap}</span>
        </Link>
      </main>
    );
  }

  const { region, snapshot } = context;
  const resolved = resolveComparison(slug, compare, registry);
  const species = getSpeciesForRegion(slug, registry);
  const selected = species.find(animal => animal.slug === selectedSlug);
  // A direct gallery entry may omit origin hints that the canonical link includes.
  const returningToGallery = resolved && parent?.href.split('?')[0] === `/ecosystems/${slug}`;
  const navigation = (
    <ReturnLink
      locale={locale}
      registry={registry}
      map={resolved ? undefined : {
        href: mapHref({ region: slug, locale, registry }),
        age: snapshot.plateModelAgeMa,
      }}
      destinations={resolved && !returningToGallery ? [{
        href: exhibitionHref(slug, locale, registry),
        label: copy.exhibition.viewExhibition,
        testId: 'view-exhibition',
      }] : []}
    />
  );

  return (
    <>
      <SiteHeader locale={locale} />
      <PaperFrame navigation={navigation}>
        {resolved ? (
          <SpeciesComparison region={region} pair={resolved} locale={locale} registry={registry} />
        ) : (
          <>
            <header className="relative isolate -mx-2 -mt-3 overflow-hidden rounded-xl border border-[#41615b] bg-(--evo-forest) px-4 pb-5 text-(--evo-paper) sm:-mx-4 sm:-mt-4 min-[900px]:p-8">
              <RegionScene region={region} snapshot={snapshot} variant="exhibition" />
              <div className="min-h-[110px] max-w-[60%] py-3 min-[900px]:absolute min-[900px]:right-4 min-[900px]:bottom-4 min-[900px]:min-h-0 min-[900px]:max-w-[32%] min-[900px]:py-0">
                <span className="inline-block rounded-md bg-[#092326]/90 px-2 py-1 text-xs text-[#f2d699]">
                  {resolveText(copy.nav.explore, locale)} · <span className="whitespace-nowrap">{snapshot.plateModelAgeMa} Ma</span>
                </span>
              </div>
              <div className="min-[900px]:max-w-[56%]">
                <p className="text-xs font-semibold tracking-wide text-[#efc585]">
                  {copy.exhibition.fossilWindow} · {resolveText(region.fossilWindowLabel, locale)}
                </p>
                <h1 className="font-display mt-2 text-[31px] leading-[1.08] font-semibold tracking-tight sm:text-[42px]">
                  {resolveText(region.name, locale)}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-[#d8e5df] sm:text-base">{resolveText(region.ecologicalSummary, locale)}</p>
              </div>
            </header>
            {searchParams.has('compare') && (
              <p role="status" className="mt-3 text-sm font-medium text-[#85480e]">
                {copy.exhibition.invalidComparison}
              </p>
            )}
            <div className="my-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <h2 className="font-display text-[22px] font-semibold sm:text-[28px]">{copy.exhibition.animals}</h2>
              {species.length >= 2 && (
                <Link
                  data-testid="open-comparison"
                  href={comparisonHref(slug, [species[0].slug, species[1].slug], locale, registry)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-(--evo-forest) px-4 text-sm font-semibold text-white hover:bg-(--evo-moss) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#85480e]"
                >
                  {copy.exhibition.compare}
                  <ArrowLeftRight className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              )}
            </div>
            <section
              aria-label={copy.exhibition.sectionAriaLabel}
              className="grid gap-x-[22px] gap-y-[18px] sm:grid-cols-2"
              data-testid="exhibition-species-grid"
            >
              {species.map(animal => (
                <SpeciesCollectionCard
                  key={animal.slug}
                  species={animal}
                  heroMedia={getMediaById(animal.heroMediaId, registry)}
                  regionSlug={slug}
                  registry={registry}
                  locale={locale}
                  variant="gallery"
                  onEvidence={() => setSelectedSlug(animal.slug)}
                />
              ))}
            </section>
            <footer className="mt-5 space-y-3 text-sm leading-relaxed text-[#3a5a54]">
              <p>{resolveText(region.caveat, locale)}</p>
              <p>
                <strong>{resolveText(region.paleoLandmass, locale)}</strong> ·{' '}
                {region.environmentTags.map(tag => resolveText(tag, locale)).join(' · ')}
              </p>
              <p>{copy.regionPreview.mapModelLabel} · {resolveText(region.mapReconstructionLabel, locale)}</p>
              <MapSourcesButton locale={locale} snapshot={snapshot} onOpen={() => setProvenanceOpen(true)} />
            </footer>
          </>
        )}
      </PaperFrame>
      <EvidenceDrawer
        open={!!selected && !resolved}
        onClose={() => setSelectedSlug(undefined)}
        title={selected?.binomialName ?? ''}
        summary={selected}
        scientificEvaluation={selected?.scientificEvaluation}
        media={getMediaById(selected?.heroMediaId, registry)}
        silhouetteMedia={getMediaById(selected?.silhouetteMediaId, registry)}
        locale={locale}
      />
      <ProvenanceModal
        open={provenanceOpen}
        onClose={() => setProvenanceOpen(false)}
        snapshot={snapshot}
        locale={locale}
      />
    </>
  );
}
