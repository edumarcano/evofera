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
  const destination = resolved
    ? {
        href: exhibitionHref(slug, locale, registry),
        label: copy.exhibition.viewExhibition,
        testId: 'view-exhibition',
      }
    : {
        href: mapHref({ region: slug, locale, registry }),
        label: `${copy.exhibition.backToMapPrefix} (${snapshot.plateModelAgeMa} Ma)`,
        testId: 'back-to-map-link',
      };

  return (
    <>
      <SiteHeader locale={locale} />
      <PaperFrame>
        {!resolved && (
          <>
            <p className="text-xs font-semibold tracking-wide text-[#85480e]">
              {copy.regionPreview.fossilWindowLabel} · {resolveText(region.fossilWindowLabel, locale)}
            </p>
            <h1 className="font-display mt-2 text-[32px] leading-[1.1] font-semibold tracking-tight sm:text-[42px]">
              {resolveText(region.name, locale)}
            </h1>
            <p className="mt-3 max-w-3xl leading-relaxed">{resolveText(region.ecologicalSummary, locale)}</p>
            {searchParams.has('compare') && (
              <p role="status" className="mt-3 text-sm font-medium text-[#85480e]">
                {copy.exhibition.invalidComparison}
              </p>
            )}
          </>
        )}
        <div className="my-4 flex flex-wrap items-center gap-x-4 gap-y-1">
          {!resolved && species.length >= 2 && (
            <Link
              data-testid="open-comparison"
              href={comparisonHref(slug, [species[0].slug, species[1].slug], locale, registry)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#113536] px-4 text-sm font-semibold text-white hover:bg-[#275653] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#85480e]"
            >
              {copy.exhibition.compare}
              <ArrowLeftRight className="size-4" aria-hidden="true" />
            </Link>
          )}
          <ReturnLink
            locale={locale}
            registry={registry}
            destinations={returningToGallery ? [] : [destination]}
            className="text-[#275653]! underline underline-offset-4 hover:text-[#85480e]!"
          />
        </div>
        {resolved ? (
          <SpeciesComparison region={region} pair={resolved} locale={locale} registry={registry} />
        ) : (
          <>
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
