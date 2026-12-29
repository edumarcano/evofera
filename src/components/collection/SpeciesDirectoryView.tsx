'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LayoutGrid, List, MoveRight, Plus } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { directoryCopy } from '@/content/locales/directories';
import { speciesDirectoryCopy as copy } from '@/content/locales/species-directory';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { directoryFraming } from '@/content/directory-framing';
import { mediaOrigin } from '@/content/media-origin';
import { CONTENT_REGISTRY, getMediaById, type ContentRegistry } from '@/content/registry';
import type { LocaleCode, MediaAssetRecord } from '@/lib/schemas/science';
import { resolveSpeciesContext, storyHref } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';

const preference = 'evofera.species.view';
const layouts = { grid: LayoutGrid, list: List };
type Layout = keyof typeof layouts;

function useDirectoryLayout() {
  const [layout, setLayout] = useState<Layout>('grid');
  const list = useRef<HTMLUListElement>(null);
  const anchor = useRef<{ row: Element; top: number } | null>(null);

  useLayoutEffect(() => {
    try {
      if (window.localStorage.getItem(preference) === 'list') setLayout('list');
    } catch {
      // Storage is optional, including on the first visit.
    }
  }, []);

  useLayoutEffect(() => {
    const saved = anchor.current;
    if (!saved) return;
    anchor.current = null;
    window.scrollBy({ top: saved.row.getBoundingClientRect().top - saved.top, behavior: 'instant' });
  }, [layout]);

  function select(next: Layout) {
    if (next === layout) return;
    if (window.scrollY > 0 && list.current) {
      const edge = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
      for (const row of list.current.children) {
        const { top, bottom } = row.getBoundingClientRect();
        if (bottom > edge && top < window.innerHeight) {
          anchor.current = { row, top };
          break;
        }
      }
    }
    setLayout(next);
    try {
      window.localStorage.setItem(preference, next);
    } catch {
      // Keep this visit usable when storage is blocked or full.
    }
  }

  return { layout, select, list };
}

const framing = {
  left: 'object-cover object-left',
  right: 'object-cover object-right',
  full: 'object-contain',
  center: 'object-cover',
};

function Artwork({ media, locale, grid }: {
  media?: MediaAssetRecord;
  locale: LocaleCode;
  grid: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!media || failed) return null;
  const origin = mediaOrigin(media);
  const label = origin.kind === 'ai-generated' || origin.kind === 'licensed-paleoart'
    ? copy[origin.kind] : origin.label;
  return (
    <span className={`relative shrink-0 bg-[#092326] ${grid
      ? 'h-[88px] w-full sm:h-[110px] lg:h-[158px]'
      : 'min-h-[71px] w-[29%] self-stretch lg:min-h-[105px] lg:w-[34%]'}`}>
      <img
        src={media.src}
        alt=""
        onError={() => setFailed(true)}
        className={`absolute inset-0 size-full ${framing[directoryFraming[media.id] ?? 'center']}`}
      />
      <span
        data-media-origin={origin.kind}
        data-needs-review={origin.needsReview || undefined}
        className="absolute bottom-1 left-1 max-w-[calc(100%-8px)] rounded bg-[#071819]/95 px-1 py-0.5 text-[10px] leading-tight font-medium text-[#f7dfb2]"
      >
        {label[locale]}
      </span>
    </span>
  );
}

export function SpeciesDirectoryView({ registry = CONTENT_REGISTRY }: { registry?: ContentRegistry }) {
  const locale = parseExploreState(useSearchParams()).locale ?? 'en';
  const ui = getUiCopy(locale);
  const { layout, select, list } = useDirectoryLayout();
  const grid = layout === 'grid';
  const entries = [...registry.speciesSummaries]
    .sort((a, b) => a.binomialName.localeCompare(b.binomialName, 'en'))
    .map(species => ({ species, media: getMediaById(species.heroMediaId, registry) }));
  const count = resolveText(entries.length === 1 ? directoryCopy.dinosaur : directoryCopy.dinosaurs, locale);

  return (
    <>
      <SiteHeader locale={locale} />
      <main className="mx-auto max-w-[1106px] px-[13px] pt-[calc(var(--header-height)+10px)] pb-8 [overflow-wrap:anywhere]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-[32px] leading-[1.08] font-semibold sm:text-[40px]">
            {resolveText(ui.nav.species, locale)}
          </h1>
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <span className="text-xs font-semibold text-[#edc88e]">
              {count.replace('{count}', String(entries.length))}
            </span>
            <div role="group" aria-label={resolveText(ui.nav.species, locale)} className="flex gap-0.5 rounded-full border border-[#476562] p-0.5">
              {(['grid', 'list'] as const).map(mode => {
                const Icon = layouts[mode];
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-label={copy[mode][locale]}
                    title={copy[mode][locale]}
                    aria-pressed={layout === mode}
                    onClick={() => select(mode)}
                    className="grid size-11 cursor-pointer place-items-center rounded-full hover:outline aria-pressed:bg-[#edc88e] aria-pressed:text-[#103334]"
                  >
                    <Icon aria-hidden="true" size={19} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <ul ref={list} className={grid ? 'grid grid-cols-2 gap-2 md:grid-cols-4 lg:gap-3.5' : 'grid gap-2 lg:grid-cols-2 lg:gap-[18px]'}>
          {entries.map(({ species, media }) => {
            const context = !grid && resolveSpeciesContext(species.slug, undefined, registry);
            const abbreviation = species.binomialName.replace(/^(.).+? /, (word, initial) => initial + '. ');
            const alias = species.commonLabel && resolveText(species.commonLabel, locale);
            return (
              <li key={species.slug} className="min-w-0">
                <Link
                  id={species.slug}
                  href={storyHref(species.slug, { locale, registry })}
                  className={`flex h-full min-h-11 overflow-hidden rounded-xl border border-[#365654] bg-[#103435] hover:border-[#edc88e] focus-visible:outline-2 focus-visible:outline-[#edc88e] ${grid
                    ? 'flex-col' : 'items-center gap-[9px] pr-[7px] lg:gap-3 lg:pr-2.5'}`}
                >
                  <Artwork media={media} locale={locale} grid={grid} />
                  <span className={grid ? 'flex flex-1 flex-col gap-1 px-2 py-[7px] lg:p-3' : 'min-w-0 flex-1 py-[3px]'}>
                    <span className={`font-display block leading-[1.08] font-semibold lg:text-2xl ${grid ? 'text-[18px] italic' : 'text-[18px] sm:text-[19px]'}`}>
                      {species.binomialName}
                    </span>
                    <span className={`block text-[11px] leading-[1.4] lg:text-sm ${grid ? 'mt-auto text-[#edc88e]' : 'mt-1 text-[#b9dbd7]'}`}>
                      {alias && alias !== abbreviation && !species.binomialName.startsWith(alias) && <>{alias} · </>}
                      <span className="inline-block">{species.ageRangeMa.join('–')} Ma</span>
                      {context && <> · {resolveText(context.region.name, locale)}</>}
                    </span>
                  </span>
                  {!grid && <MoveRight aria-hidden="true" strokeWidth={1.25} className="size-4 shrink-0 text-[#edc88e] max-[360px]:hidden" />}
                </Link>
              </li>
            );
          })}
        </ul>
        {entries.some(({ media }) => media) && (
          <details className="group mt-2 text-sm leading-relaxed">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-semibold">
              {copy.credits[locale]}
              <Plus aria-hidden="true" className="size-4 group-open:rotate-45" />
            </summary>
            <p className="mb-3">{copy.crop[locale]}</p>
            {entries.flatMap(({ species, media: artwork }) => [artwork, getMediaById(species.silhouetteMediaId, registry)].map(media => {
              if (!media) return null;
              const rights = media.legalRights;
              return (
                <section key={media.id} data-credit={media.id} className="border-t border-[#365654] pt-3">
                  <h2 className="font-display text-xl font-semibold">{species.binomialName} · {mediaOrigin(media).label[locale]}</h2>
                  <p>{rights.creator}</p>
                  <p>{resolveText(rights.attributionText, locale)}</p>
                  {rights.rightsNotes && <p>{resolveText(rights.rightsNotes, locale)}</p>}
                  <div className="flex flex-wrap gap-x-5 text-[#edc88e] [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:underline">
                    <a href={rights.sourceUrl}>{ui.story.drawer.sourceRecordLabel}</a>
                    <a href={rights.licenseUrl}>{rights.license}</a>
                  </div>
                </section>
              );
            }))}
          </details>
        )}
      </main>
    </>
  );
}
