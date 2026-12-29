'use client';

import Link from 'next/link';
import { ArrowLeft, Map, PanelsTopLeft } from 'lucide-react';
import { directoryCopy } from '@/content/locales/directories';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import {
  CONTENT_REGISTRY, getRegionBySlug, getSpeciesBySlug, getSpecimenById, getStoryForSpecies,
  type ContentRegistry,
} from '@/content/registry';
import { resolveComparison, resolveMapContext } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';
import { localizedHref } from '@/lib/state/journey';
import { useJourney } from '@/components/layout/JourneyProvider';

function callerLabel(href: string, locale: LocaleCode, registry: ContentRegistry) {
  if (!href.startsWith('/') || href.startsWith('//') || href.includes('\\')) return;
  const url = new URL(href, 'https://evofera.invalid');
  if (url.origin !== 'https://evofera.invalid') return;
  const path = url.pathname.replace(/\/$/, '') || '/';
  const state = parseExploreState(url.searchParams);
  const nav = getUiCopy(locale).nav;
  if (path === '/regions') return resolveText(nav.regions, locale);
  if (path === '/species') return resolveText(nav.species, locale);
  if (path === '/about') return resolveText(nav.about, locale);
  if (path === '/') {
    const { snapshot, region } = resolveMapContext(url.searchParams, registry);
    const place = region ? resolveText(region.name, locale) : resolveText(nav.explore, locale);
    return `${place} · ${snapshot.plateModelAgeMa} Ma`;
  }
  if (path === '/fossil-record') {
    const specimen = state.specimen && getSpecimenById(state.specimen, registry);
    const species = state.species && getSpeciesBySlug(state.species, registry);
    const detail = specimen ? specimen.catalogNumber : species ? species.binomialName : undefined;
    return [resolveText(nav.fossilRecord, locale), detail].filter(Boolean).join(' · ');
  }
  if (path.startsWith('/ecosystems/')) {
    const region = getRegionBySlug(path.slice('/ecosystems/'.length), registry);
    if (region) {
      const pair = resolveComparison(region.slug, state.compare, registry);
      if (pair) return pair.map(s => s.commonLabel ? resolveText(s.commonLabel, locale) : s.binomialName).join(' ↔ ');
      return resolveText(region.name, locale);
    }
  }
  if (path.startsWith('/species/')) {
    const species = getSpeciesBySlug(path.slice('/species/'.length), registry);
    if (!species) return;
    const chapters = getStoryForSpecies(species.slug, registry)?.chapters;
    const chapter = chapters?.find(item => item.id === state.section)
      ?? chapters?.find(item => url.hash === `#chapter-${item.id}`);
    return chapter
      ? `${species.binomialName} · ${resolveText(chapter.shortTitle ?? chapter.title, locale)}`
      : species.binomialName;
  }
}

type Destination = { href: string; label: string; testId: string };

export function ReturnLink({
  locale, registry = CONTENT_REGISTRY, destinations = [], map,
}: {
  locale: LocaleCode;
  registry?: ContentRegistry;
  destinations?: Destination[];
  map?: { href: string; age: number };
}) {
  const { parent, returnToParent } = useJourney();
  const name = parent?.search
    ? getUiCopy(locale).search.returnLabel
    : parent && callerLabel(parent.href, locale, registry);
  const callerHref = parent && name && localizedHref(parent.href, locale);
  const style = 'inline-flex min-h-11 min-w-11 max-w-full items-center gap-1.5 text-xs font-medium transition-colors hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] [overflow-wrap:anywhere] hover:underline underline-offset-4';
  return (
    <div data-context-links className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-x-4 empty:hidden">
      {callerHref && name && (
        <Link
          href={callerHref}
          data-testid="journey-return"
          data-journey-return
          className={`${style} text-[#ebd2a4]`}
          onNavigate={(event) => {
            event.preventDefault();
            returnToParent();
          }}
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{getUiCopy(locale).returnTo.replace('{name}', name)}</span>
        </Link>
      )}
      {destinations.map(({ href, label, testId }) => localizedHref(href, locale) !== callerHref && (
        <Link key={testId} href={href} data-testid={testId} className={`${style} text-[#d2e7e4]`}>
          <PanelsTopLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ))}
      {map && localizedHref(map.href, locale) !== callerHref && (
        <Link href={map.href} data-testid="back-to-map-link" className={`${style} ml-auto text-[#d2e7e4]`}>
          <Map className="size-4 shrink-0" aria-hidden="true" />
          <span>{resolveText(directoryCopy.map, locale)} · {map.age} Ma</span>
        </Link>
      )}
    </div>
  );
}
