'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { MediaAssetRecord, SpeciesCollectionSummary } from '@/lib/schemas/science';
import type { ContentRegistry } from '@/content/registry';
import { storyHref } from '@/lib/state/destinations';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { illustrationCopy } from '@/content/locales/illustrations';
import { mediaOrigin } from '@/content/media-origin';

export function SpeciesCollectionCard({
  species,
  heroMedia,
  onEvidence,
  regionSlug,
  registry,
  locale = 'en',
  variant = 'gallery',
}: {
  species: SpeciesCollectionSummary;
  heroMedia?: MediaAssetRecord;
  onEvidence?: () => void;
  regionSlug?: string;
  registry?: ContentRegistry;
  locale?: LocaleCode;
  variant?: 'preview' | 'gallery';
}) {
  const copy = getUiCopy(locale);
  const href = storyHref(species.slug, { region: regionSlug, locale, registry });
  const origin = heroMedia && mediaOrigin(heroMedia);

  if (variant === 'preview') {
    const name = species.commonLabel ? resolveText(species.commonLabel, locale) : species.binomialName;
    return (
      <article data-testid={`species-card-${species.slug}`} className="border-t border-[#355a56]">
        <Link
          href={href}
          aria-label={`${copy.collectionCard.openStoryAria} ${name} (${species.binomialName})`}
          data-testid={`open-story-${species.slug}`}
          className="group flex min-h-11 items-center gap-3 rounded-sm py-2 [@media(max-height:480px)]:py-1 text-(--evo-paper) hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#efc585]"
        >
          {heroMedia && (
            <img
              src={heroMedia.src}
              alt=""
              className="aspect-video w-[29%] shrink-0 rounded object-contain"
            />
          )}
          <span className="min-w-0 flex-1">
            <span className="font-display block text-[22px] leading-[1.1] font-bold wrap-anywhere group-hover:underline">
              {name}
            </span>
            <span className="mt-0.5 line-clamp-2 [@media(max-height:480px)]:line-clamp-1 text-xs leading-4 text-[#bfd6ce]">
              {resolveText(species.hook, locale)}
            </span>
            {origin && (
              <span
                data-media-origin={origin.kind}
                data-needs-review={origin.needsReview || undefined}
                className="mt-1 block text-[11px] leading-3.5 text-[#efc585]"
              >
                {origin.label[locale]}
              </span>
            )}
          </span>
          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-[#efc585]" />
        </Link>
      </article>
    );
  }

  return (
    <article
      className="relative flex min-w-0 flex-col gap-2 border-b border-[#d2cec2] pb-3"
      data-testid={`species-card-${species.slug}`}
    >
      {heroMedia && origin && (
        <figure>
          <img
            src={heroMedia.src}
            alt={resolveText(heroMedia.alt, locale)}
            className="aspect-video w-full rounded-lg bg-[#ebe8df] object-contain p-2"
          />
          <figcaption
            data-media-origin={origin.kind}
            data-needs-review={origin.needsReview || undefined}
            className="mt-1 text-xs text-[#76531f]"
          >
            <span>{origin.label[locale]}</span>
            {heroMedia?.paleoartSource && (
              <span className="block">{illustrationCopy[locale].original} · {heroMedia.paleoartSource.artist}</span>
            )}
          </figcaption>
        </figure>
      )}
      <h2 className="font-display text-2xl leading-tight font-bold italic sm:text-3xl">
        {species.binomialName}
      </h2>
      <p className="text-sm leading-relaxed">{resolveText(species.hook, locale)}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#3a5a54]">
        <span>{resolveText(copy.diets[species.dietCategory], locale)}</span>
        <span>{species.ageRangeMa[0]}–{species.ageRangeMa[1]} Ma</span>
        {species.quickStats && species.quickStats.length > 0 && (
          <span className="flex flex-wrap gap-x-3" data-testid={`species-quick-stats-${species.slug}`}>
            {species.quickStats.slice(0, 2).map((stat, idx) => (
              <span key={idx}>{resolveText(stat.value, locale)} {resolveText(stat.label, locale)}</span>
            ))}
          </span>
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3">
        <Link
          href={href}
          aria-label={`${copy.collectionCard.openStoryAria} ${species.binomialName}`}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#85480e] underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-2 focus-visible:outline-[#85480e]"
          data-testid={`open-story-${species.slug}`}
        >
          {copy.collectionCard.readStory}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
        {onEvidence && (
          <button
            type="button"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              onEvidence();
            }}
            aria-haspopup="dialog"
            aria-label={`${copy.collectionCard.evidenceAndCredits} · ${species.binomialName}`}
            className="relative z-10 min-h-11 text-sm text-[#275653] underline underline-offset-4 hover:text-[#85480e] focus-visible:outline-2 focus-visible:outline-[#85480e]"
            data-testid={`species-evidence-toggle-${species.slug}`}
          >
            {copy.collectionCard.evidenceAndCredits}
          </button>
        )}
      </div>
    </article>
  );
}
