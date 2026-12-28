'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MapPinned } from 'lucide-react';
import { useFossilState, useJourney } from '@/components/layout/JourneyProvider';
import { PaperFrame } from '@/components/layout/PaperFrame';
import { ReturnLink } from '@/components/layout/ReturnLink';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { getUiCopy } from '@/content/locales/en';
import { CONTENT_REGISTRY, getSpeciesBySlug, getSpecimenById, type ContentRegistry } from '@/content/registry';
import { locationFor, specimenPresentation } from '@/content/specimen-presentation';
import { mapHref, resolveSpeciesContext, specimenHref, specimenStoryHref } from '@/lib/state/destinations';
import { parseExploreState, type ExploreState } from '@/lib/state/explore-url';
import { SpecimenDetailTabs } from './SpecimenDetailTabs';
import { SpecimenDirectory } from './SpecimenDirectory';
import { findColocatedSpecimens } from './specimen-geo';

const FossilRecordMap = dynamic(
  () => import('@/components/fossil/FossilRecordMap').then((mod) => mod.FossilRecordMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex h-full w-full items-center justify-center bg-[#0b2324] text-xs text-[#a9cac6]"
        data-testid="fossil-map-loading"
      >
        {getUiCopy(
          typeof window !== 'undefined'
            ? parseExploreState(new URLSearchParams(window.location.search)).locale
            : 'en'
        ).fossilRecord.loadingMap}
      </div>
    ),
  }
);

function resolveFossilView(state: ExploreState, registry: ContentRegistry) {
  const record = state.specimen ? getSpecimenById(state.specimen, registry) : undefined;
  const filter = state.species ? getSpeciesBySlug(state.species, registry)?.slug : undefined;
  return record
    ? { kind: 'specimen' as const, record, filter: filter === record.speciesSlug ? filter : undefined }
    : { kind: 'directory' as const, filter };
}

const selectStyle = 'min-h-11 w-full min-w-0 rounded-lg border border-[#aea999] bg-[#fffcf5] px-2 text-sm font-medium text-(--evo-forest) focus-visible:outline-2 focus-visible:outline-[#85480e]';

export function FossilRecordView({ registry = CONTENT_REGISTRY }: { registry?: ContentRegistry }) {
  const router = useRouter();
  const search = useSearchParams();
  const state = parseExploreState(search);
  const locale = state.locale ?? 'en';
  const copy = getUiCopy(locale).fossilRecord;
  const { record, filter } = resolveFossilView(state, registry);
  const specimens = useMemo(() => filter
    ? registry.specimens.filter(item => item.speciesSlug === filter)
    : registry.specimens, [filter, registry.specimens]);
  const species = record && getSpeciesBySlug(record.speciesSlug, registry);
  const owner = record?.speciesSlug ?? filter;
  const context = owner ? resolveSpeciesContext(owner, state.region, registry) : undefined;
  const region = context?.region.slug ?? state.region;
  const { activeTab, setActiveTab, showMacrostrat, setShowMacrostrat } = useFossilState(record?.id);
  const { parent } = useJourney();
  const keepStory = parent?.href.startsWith('/species/') ?? false;
  const [browseMap, setBrowseMap] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const opening = useRef(false);

  // Only move focus after an explicit selection. Traversals restore their own scroll and focus.
  useEffect(() => {
    if (!opening.current) return;
    opening.current = false;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [record?.id]);

  const selectSpecimen = useCallback((id: string) => {
    if (record?.id === id) return;
    opening.current = true;
    const href = specimenHref({ specimen: id || undefined, species: filter, region, locale, registry });
    if (record || keepStory) router.replace(href, { scroll: false });
    else router.push(href);
  }, [filter, keepStory, locale, record, region, registry, router]);

  const mapped = record
    ? locationFor(record).kind === 'reference'
    : specimens.some(item => locationFor(item).kind === 'reference');
  const geography = (
    <section aria-label={copy.modernMap} className="min-w-0">
      <h2 className="font-display text-2xl font-semibold">{copy.modernMap}</h2>
      <p className="mt-1 mb-3 text-sm leading-relaxed text-(--evo-moss)" data-testid="fossil-record-caveat">
        {mapped ? copy.caveat : record ? copy.unavailablePoint : copy.noLocations}
      </p>
      {mapped && (
        <figure>
          <div className="isolate h-[clamp(320px,48dvh,520px)] overflow-hidden rounded-xl">
            <FossilRecordMap
              specimens={specimens}
              selectedSpecimenId={record?.id}
              onSelectSpecimen={selectSpecimen}
              showMacrostrat={showMacrostrat}
              onToggleMacrostrat={() => setShowMacrostrat(value => !value)}
              locale={locale}
            />
          </div>
          <figcaption className="mt-2 text-xs leading-relaxed text-(--evo-moss)">
            {copy.macrostratAttribution}
          </figcaption>
        </figure>
      )}
    </section>
  );

  return (
    <>
      <SiteHeader locale={locale} />
      <PaperFrame>
        <div className="flex flex-wrap gap-x-4 empty:hidden [&_a]:text-[#704916] [&_a:hover]:underline">
          <ReturnLink locale={locale} registry={registry} />
        </div>
        {!record && (
          <p className="text-xs font-semibold text-[#85480e]" aria-live="polite">
            {(specimens.length === 1 ? copy.specimenCount : copy.specimensCount).replace('{count}', String(specimens.length))}
          </p>
        )}
        <h1 ref={heading} tabIndex={-1} className={`font-display mb-4 leading-tight font-semibold ${record ? 'text-2xl' : 'mt-1 text-4xl sm:text-[42px]'}`}>
          {copy.title}
        </h1>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
          <select
            className={selectStyle}
            aria-label={copy.filterHeading}
            data-testid="fossil-filter"
            value={filter ?? ''}
            onChange={event => {
              const species = event.target.value || undefined;
              router.replace(specimenHref({ species, region, locale, registry }), { scroll: false });
            }}
          >
            <option value="">{copy.filterAll}</option>
            {registry.speciesSummaries.map(animal => (
              <option key={animal.slug} value={animal.slug}>{animal.binomialName}</option>
            ))}
          </select>
          {record ? (
            <select
              className={selectStyle}
              aria-label={copy.chooseSpecimen}
              data-testid="specimen-chooser"
              value={record.id}
              onChange={event => selectSpecimen(event.target.value)}
            >
              <option value="">{copy.showDirectory}</option>
              {specimens.map(item => {
                const { title } = specimenPresentation(item, locale);
                return (
                  <option key={item.id} value={item.id}>
                    {item.catalogNumber}{title !== item.catalogNumber && ` · ${title}`}
                  </option>
                );
              })}
            </select>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-(--evo-forest) px-4 text-sm font-semibold text-(--evo-paper) hover:bg-[#275653] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#85480e] sm:justify-self-start"
              data-testid="fossil-browse-map"
              aria-expanded={browseMap}
              onClick={() => setBrowseMap(value => !value)}
            >
              <MapPinned className="size-4" aria-hidden="true" />
              {browseMap ? copy.hideMap : copy.browseMap}
            </button>
          )}
        </div>
        {record ? (
          <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-8">
            <div className="min-w-0">
              <SpecimenDetailTabs
                specimen={record}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                species={species}
                colocatedSpecimens={findColocatedSpecimens(record, specimens)}
                onSelectSpecimen={selectSpecimen}
                registry={registry}
                originRegion={region}
                locale={locale}
              />
              {species && context && (
                <div className="mt-4 flex flex-wrap gap-x-5 border-t border-[#d2cec2] text-sm font-semibold text-[#704916] [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a:hover]:underline">
                  <Link href={specimenStoryHref(record, { region, locale, registry })} data-testid="back-to-story-link">
                    {copy.readSpeciesStoryCta.replace('{name}', species.binomialName)}
                  </Link>
                  <Link href={mapHref({ region, locale, registry })} data-testid="back-to-map-link">
                    {copy.backToMap} ({context.snapshot.plateModelAgeMa} Ma)
                  </Link>
                </div>
              )}
            </div>
            {geography}
          </div>
        ) : (
          <>
            {search.get('specimen') && <p role="status" className="mt-4 text-sm">{copy.staleSpecimen}</p>}
            {browseMap && <div className="mt-5">{geography}</div>}
            <SpecimenDirectory
              specimens={specimens}
              registry={registry}
              locale={locale}
              region={region}
              speciesFilter={filter}
              keepStory={keepStory}
              onOpen={() => { opening.current = true; }}
            />
          </>
        )}
      </PaperFrame>
    </>
  );
}
