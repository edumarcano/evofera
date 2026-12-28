'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import proj4 from 'proj4';
import { EQEARTH_PROJ4, X_MAX } from '@/lib/equal-earth';
import { PaperFrame } from '@/components/layout/PaperFrame';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { directoryCopy as copy } from '@/content/locales/directories';
import { resolveText } from '@/content/locales/en';
import {
  CONTENT_REGISTRY,
  getRegionsForSnapshot,
  getSpeciesForRegion,
  type ContentRegistry,
} from '@/content/registry';
import type { AncientRegionRecord, PaleoSnapshotRecord } from '@/lib/schemas/science';
import { exhibitionHref, mapHref } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';

function RegionThumbnail({ region, snapshot }: {
  region: AncientRegionRecord;
  snapshot: PaleoSnapshotRecord;
}) {
  const [x, y] = proj4('EPSG:4326', EQEARTH_PROJ4, region.markerPaleoLonLat);
  const tile = snapshot.tileUrlTemplate.replace('{z}', '0').replace('{x}', x < 0 ? '0' : '1').replace('{y}', '0');
  // A 3x crop keeps the marker near the center without showing beyond a tile edge.
  const position = (fraction: number) => Math.max(0, Math.min(100, 150 * fraction - 25));
  const left = position(x / X_MAX + (x < 0 ? 1 : 0));
  const top = position(0.5 - y / X_MAX);
  return (
    <span
      aria-hidden="true"
      className="mt-1 size-[60px] rounded-full border border-(--evo-brass) bg-(--evo-forest) bg-no-repeat max-[340px]:size-11 sm:size-20"
      style={{ backgroundImage: `url("${tile}")`, backgroundSize: '300%', backgroundPosition: `${left}% ${top}%` }}
    />
  );
}

export function RegionsDirectoryView({ registry = CONTENT_REGISTRY }: { registry?: ContentRegistry }) {
  const locale = parseExploreState(useSearchParams()).locale ?? 'en';
  const snapshots = [...registry.snapshots].sort((a, b) => b.plateModelAgeMa - a.plateModelAgeMa);
  const count = resolveText(snapshots.length === 1 ? copy.window : copy.windows, locale);

  return (
    <>
      <SiteHeader locale={locale} homeMa={70} />
      <PaperFrame>
        <p className="text-xs font-semibold tracking-wide text-[#85480e]">
          {count.replace('{count}', String(snapshots.length))}
        </p>
        <h1 className="font-display mt-2 mb-5 text-[32px] leading-[1.1] font-semibold tracking-tight text-balance sm:text-[42px]">
          {resolveText(copy.regions, locale)}
        </h1>
        <ul>
          {snapshots.map((snapshot) => getRegionsForSnapshot(snapshot.id, registry).map((region) => {
            const name = resolveText(region.name, locale);
            const animals = getSpeciesForRegion(region.slug, registry);
            return (
              <li key={region.slug} className="grid grid-cols-[auto_1fr] items-start gap-x-3 border-t border-[#d2cec2] pt-3 pb-1 sm:gap-x-5 sm:py-5 lg:grid-cols-[auto_1fr_auto] lg:items-center">
                <RegionThumbnail region={region} snapshot={snapshot} />
                <div>
                  <p className="text-xs leading-relaxed font-semibold text-[#85480e]">
                    {resolveText(snapshot.eraLabel, locale).split(' · ')[0]} · <span className="inline-block">~{region.ageRangeMa.join('–')} Ma</span>
                  </p>
                  <h2 id={region.slug} className="font-display my-1 text-[22px] leading-[1.1] font-semibold sm:text-[28px]">{name}</h2>
                  <p className="text-xs leading-relaxed text-(--evo-moss) sm:text-sm">
                    {animals.map((animal) => animal.commonLabel ? resolveText(animal.commonLabel, locale) : animal.binomialName).join(' · ')}
                  </p>
                </div>
                <div className="col-span-full flex flex-wrap items-center justify-between gap-x-3 text-xs font-semibold text-(--evo-moss) sm:col-start-2 sm:justify-start sm:gap-x-6 sm:text-sm lg:col-span-1 lg:col-start-3">
                  <Link
                    href={exhibitionHref(region.slug, locale, registry)}
                    className="inline-flex min-h-11 items-center underline decoration-[#b58c4f] underline-offset-4 hover:decoration-current"
                  >
                    {resolveText(copy.exhibition, locale)}<span className="sr-only"> · {name}</span>
                  </Link>
                  <Link
                    href={mapHref({ region: region.slug, locale, registry })}
                    className="inline-flex min-h-11 items-center hover:underline"
                  >
                    {resolveText(copy.map, locale)} · {snapshot.plateModelAgeMa} Ma<span className="sr-only"> · {name}</span>
                  </Link>
                </div>
              </li>
            );
          }))}
        </ul>
        <details className="group border-t border-[#d2cec2] text-sm text-(--evo-forest)">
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
      </PaperFrame>
    </>
  );
}
