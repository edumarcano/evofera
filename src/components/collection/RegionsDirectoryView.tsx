'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Map, Plus } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { directoryCopy as copy } from '@/content/locales/directories';
import { resolveText } from '@/content/locales/en';
import {
  CONTENT_REGISTRY,
  getRegionsForSnapshot,
  getSpeciesForRegion,
  type ContentRegistry,
} from '@/content/registry';
import { exhibitionHref, mapHref } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';
import { RegionScene } from './RegionScene';

export function RegionsDirectoryView({ registry = CONTENT_REGISTRY }: { registry?: ContentRegistry }) {
  const locale = parseExploreState(useSearchParams()).locale ?? 'en';
  const snapshots = [...registry.snapshots].sort((a, b) => b.plateModelAgeMa - a.plateModelAgeMa);
  const count = resolveText(snapshots.length === 1 ? copy.window : copy.windows, locale);

  return (
    <>
      <SiteHeader locale={locale} />
      <main className="mx-auto w-[calc(100%-24px)] max-w-[1072px] pt-[calc(var(--header-height)+23px)] pb-10 [overflow-wrap:anywhere]">
        <p className="text-xs leading-[1.5] font-semibold text-[#edc583]">
          {count.replace('{count}', String(snapshots.length))}
        </p>
        <h1 className="font-display mt-2 mb-5 text-[31px] leading-[1.08] font-semibold tracking-tight min-[900px]:text-[40px]">
          {resolveText(copy.regions, locale)}
        </h1>
        <ul className="grid gap-3 min-[900px]:grid-cols-3 min-[900px]:gap-[18px]">
          {snapshots.map((snapshot) => getRegionsForSnapshot(snapshot.id, registry).map((region) => {
            const name = resolveText(region.name, locale);
            const animals = getSpeciesForRegion(region.slug, registry);
            return (
              <li
                key={region.slug}
                className="relative isolate flex min-h-[155px] flex-col overflow-hidden rounded-[14px] border border-[#41615b] bg-[#103435] px-[14px] pt-4 pb-0.5 hover:border-[#efc585] min-[900px]:min-h-[390px] min-[900px]:px-5 min-[900px]:pt-[190px] min-[900px]:pb-2.5"
              >
                <RegionScene region={region} snapshot={snapshot} variant="card" />
                <div className="max-w-[77%] min-[900px]:max-w-full">
                  <p className="text-xs leading-relaxed font-semibold text-[#efc585]">
                    {resolveText(snapshot.eraLabel, locale).split(' · ')[0]} · <span className="inline-block">~{region.ageRangeMa.join('–')} Ma</span>
                  </p>
                  <h2 id={region.slug} className="font-display my-1.5 text-[22px] leading-[1.1] font-semibold min-[900px]:text-[28px]">
                    <Link
                      href={exhibitionHref(region.slug, locale, registry)}
                      className="flex w-fit items-center gap-2 decoration-[#efc585] underline-offset-4 after:absolute after:inset-0 after:rounded-[13px] hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-[#efc585] active:text-[#efc585]"
                    >
                      {name}
                      <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-[#efc585] min-[900px]:size-5" />
                    </Link>
                  </h2>
                  <p className="max-w-[222px] text-xs leading-relaxed text-[#d1e1dc] min-[900px]:max-w-full min-[900px]:text-sm">
                    {animals.map((animal) => animal.commonLabel ? resolveText(animal.commonLabel, locale) : animal.binomialName).join(' · ')}
                  </p>
                </div>
                <Link
                  href={mapHref({ region: region.slug, locale, registry })}
                  className="relative z-10 mt-auto inline-flex min-h-11 items-center gap-1.5 self-start text-xs font-semibold text-[#e1eae4] underline decoration-(--evo-brass) underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#efc585] min-[900px]:text-sm"
                >
                  <Map aria-hidden="true" className="size-4 shrink-0" />
                  {resolveText(copy.map, locale)} · {snapshot.plateModelAgeMa} Ma<span className="sr-only"> · {name}</span>
                </Link>
              </li>
            );
          }))}
        </ul>
        <details className="group text-sm text-[#c0d9d4]">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between font-semibold">
            {resolveText(copy.mapSources, locale)}
            <Plus aria-hidden="true" className="size-4 group-open:rotate-45" />
          </summary>
          <p>{resolveText(copy.mapCredit, locale)}</p>
          {snapshots.map((snapshot) => (
            <section key={snapshot.id} className="mt-5">
              <h2 className="font-display text-xl font-semibold">{resolveText(snapshot.title, locale)}</h2>
              {snapshot.datasets.map((dataset) => (
                <div key={dataset.id}>
                  <a href={dataset.sourceUrl} className="inline-flex min-h-11 items-center underline">{resolveText(dataset.title, locale)}</a>
                  <p>{dataset.citation}</p>
                  <a href={dataset.legalRights.licenseUrl} className="inline-flex min-h-11 items-center underline">{dataset.legalRights.license}</a>
                </div>
              ))}
            </section>
          ))}
        </details>
      </main>
    </>
  );
}
