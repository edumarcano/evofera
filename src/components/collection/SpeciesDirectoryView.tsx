'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MoveRight, Plus } from 'lucide-react';
import { PaperFrame } from '@/components/layout/PaperFrame';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { directoryCopy as copy } from '@/content/locales/directories';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { CONTENT_REGISTRY, getMediaById, type ContentRegistry } from '@/content/registry';
import { resolveSpeciesContext, storyHref } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';

function Silhouette({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center sm:w-[54px]">
      {src && !failed ? (
        <img src={src} alt="" className="h-10 w-full object-contain opacity-80" onError={() => setFailed(true)} />
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className="size-6 text-[#49726c]">
          <path d="M9 22 1 8 10 12 12 1 14 12 23 8 15 22Z" />
        </svg>
      )}
    </span>
  );
}

export function SpeciesDirectoryView({ registry = CONTENT_REGISTRY }: { registry?: ContentRegistry }) {
  const locale = parseExploreState(useSearchParams()).locale ?? 'en';
  const entries = [...registry.speciesSummaries]
    .sort((a, b) => a.binomialName.localeCompare(b.binomialName, 'en'))
    .map((species) => {
      const media = getMediaById(species.silhouetteMediaId, registry);
      return { species, silhouette: media?.kind === 'silhouette' ? media : undefined };
    });
  const count = resolveText(entries.length === 1 ? copy.dinosaur : copy.dinosaurs, locale);

  return (
    <>
      <SiteHeader locale={locale} homeMa={70} />
      <PaperFrame>
        <p className="text-xs font-semibold tracking-wide text-[#85480e]">
          {count.replace('{count}', String(entries.length))}
        </p>
        <h1 className="font-display mt-2 mb-5 text-[32px] leading-[1.1] font-semibold tracking-tight sm:text-[42px]">
          {resolveText(getUiCopy(locale).nav.species, locale)}
        </h1>
        <ul className="grid gap-x-[22px] lg:grid-cols-2">
          {entries.map(({ species, silhouette }) => {
            const context = resolveSpeciesContext(species.slug, undefined, registry);
            const alias = species.commonLabel && resolveText(species.commonLabel, locale);
            return (
              <li key={species.slug} className="border-t border-[#d2cec2]">
                <Link
                  id={species.slug}
                  href={storyHref(species.slug, { locale, registry })}
                  className="group flex h-full min-h-[70px] items-center gap-2 py-3 focus-visible:outline-2 focus-visible:outline-[#85480e] sm:px-1 sm:gap-3"
                >
                  <Silhouette src={silhouette?.src} />
                  <span className="min-w-0 flex-1">
                    <span className="font-display block text-xl leading-[1.1] font-semibold group-hover:underline">
                      {species.binomialName}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-(--evo-moss)">
                      {alias && !species.binomialName.startsWith(alias) && <>{alias} · </>}
                      <span className="inline-block">{species.ageRangeMa.join('–')} Ma</span>
                      {context && <> · {resolveText(context.region.name, locale)}</>}
                    </span>
                  </span>
                  <MoveRight aria-hidden="true" strokeWidth={1.25} className="size-5 shrink-0 text-[#85480e] max-[360px]:hidden" />
                </Link>
              </li>
            );
          })}
        </ul>
        {entries.some(({ silhouette }) => silhouette) && (
          <details className="group mt-2 border-t border-[#d2cec2] text-sm text-(--evo-forest)">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-semibold">
              {resolveText(copy.silhouettes, locale)}
              <Plus aria-hidden="true" className="size-4 group-open:rotate-45" />
            </summary>
            {entries.map(({ species, silhouette }) => {
              if (!silhouette) return null;
              const rights = silhouette.legalRights;
              return (
                <div key={species.slug} className="mb-3">
                  <a href={rights.sourceUrl} className="inline-flex min-h-11 items-center font-semibold underline">{species.binomialName}</a>
                  <p>{resolveText(rights.attributionText, locale)}</p>
                  <a href={rights.licenseUrl} className="inline-flex min-h-11 items-center underline">{rights.license}</a>
                </div>
              );
            })}
          </details>
        )}
      </PaperFrame>
    </>
  );
}
