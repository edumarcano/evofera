'use client';

import { SpeciesScale } from '@/components/story/SpeciesScale';
import { ArtworkCredits } from '@/components/ui/ArtworkCredits';
import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { comparisonCopy as copy } from '@/content/locales/comparison';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { illustrationCopy } from '@/content/locales/illustrations';
import { ReferenceArtwork } from '@/components/ui/ReferenceArtwork';
import {
  CONTENT_REGISTRY, getMediaById, getSpeciesForRegion, getSpecimensForSpecies,
  getStoryForSpecies, type ContentRegistry,
} from '@/content/registry';
import type { AncientRegionRecord, LocaleCode, SpeciesCollectionSummary } from '@/lib/schemas/science';
import { comparisonHref, specimenHref, storyHref } from '@/lib/state/destinations';

function exampleSpecimen(slug: string, registry: ContentRegistry) {
  const owned = getSpecimensForSpecies(slug, registry);
  for (const chapter of getStoryForSpecies(slug, registry)?.chapters ?? []) {
    if (chapter.kind !== 'fossil_evidence') continue;
    for (const id of chapter.specimenIds) {
      const record = owned.find(specimen => specimen.id === id);
      if (record) return record;
    }
  }
  return owned[0];
}

const heading = 'font-display col-span-2 border-t border-[#d2cec2] pt-3 text-[22px] leading-tight font-semibold';
const textLink = 'inline-flex min-h-11 items-center font-semibold text-(--evo-moss) underline underline-offset-4';

export function SpeciesComparison({ region, pair, locale, registry = CONTENT_REGISTRY }: {
  region: AncientRegionRecord;
  pair: readonly [SpeciesCollectionSummary, SpeciesCollectionSummary];
  locale: LocaleCode;
  registry?: ContentRegistry;
}) {
  const router = useRouter();
  const ui = getUiCopy(locale);
  const context = { region: region.slug, locale, registry };
  const choices = getSpeciesForRegion(region.slug, registry);
  const columns = pair.map(species => ({
    species,
    media: getMediaById(species.heroMediaId, registry),
    specimen: exampleSpecimen(species.slug, registry),
  }));
  const hasMedia = columns.some(column => column.media);

  function changeAnimal(index: number, slug: string) {
    const next: [string, string] = [pair[0].slug, pair[1].slug];
    if (next[1 - index] === slug) next[1 - index] = next[index];
    next[index] = slug;
    router.replace(comparisonHref(region.slug, next, locale, registry), { scroll: false });
  }

  return (
    <>
      <p className="text-xs font-semibold tracking-wide text-[#85480e]">{resolveText(region.name, locale)}</p>
      <h1 className="font-display mt-2 text-[32px] leading-[1.1] font-semibold tracking-tight sm:text-[42px]">
        {copy.title[locale]}
      </h1>
      <div className="my-4 grid grid-cols-2 gap-2 text-sm leading-relaxed sm:gap-x-[22px] sm:gap-y-[18px] sm:text-base">
        {pair.map((species, index) => (
          <div key={index} className="relative flex min-h-11 items-center justify-between gap-0.5 rounded-lg border border-[#98a79e] bg-white/60 px-1 py-1 font-semibold focus-within:outline-2 focus-within:outline-[#85480e] sm:gap-1 sm:px-3">
            {/* Native select labels cannot wrap long scientific names on phones. */}
            <span aria-hidden="true" className="text-xs leading-tight wrap-anywhere min-[420px]:text-sm sm:text-base">{species.binomialName}</span>
            <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 sm:size-4" />
            <select
              aria-label={copy.animal[locale].replace('{number}', String(index + 1))}
              value={species.slug}
              onChange={event => changeAnimal(index, event.currentTarget.value)}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            >
              {choices.map(choice => <option key={choice.slug} value={choice.slug}>{choice.binomialName}</option>)}
            </select>
          </div>
        ))}
        {hasMedia && columns.map(({ species, media }) => media
          ? <ReferenceArtwork key={species.slug} asset={media} locale={locale} layout="comparison" />
          : <div key={species.slug} />
        )}
        {hasMedia && <p className="col-span-2 text-sm text-(--evo-moss)">{copy.scale[locale]}</p>}
        <SpeciesScale animals={pair} locale={locale} registry={registry} />
        <h2 className={heading}>{copy.diet[locale]}</h2>
        {pair.map(species => (
          <p key={species.slug}>
            <span className="sr-only">{species.binomialName} · </span>
            {resolveText(ui.diets[species.dietCategory], locale)}
          </p>
        ))}
        <h2 className={heading}>{copy.feature[locale]}</h2>
        {pair.map(species => (
          <p key={species.slug}>
            <span className="sr-only">{species.binomialName} · </span>
            {resolveText(species.distinguishingFeature, locale)}
          </p>
        ))}
        {columns.some(column => column.specimen) && (
          <>
            <h2 className={heading}>{copy.examples[locale]}</h2>
            {columns.map(({ species, specimen }) => (
              <div key={species.slug}>
                <span className="sr-only">{species.binomialName} · </span>
                {specimen ? (
                  <>
                    <Link
                      className={textLink}
                      href={specimenHref({ ...context, species: species.slug, specimen: specimen.id })}
                      data-testid={`compare-specimen-${specimen.id}`}
                    >
                      {specimen.catalogNumber} →
                    </Link>
                    <p>{resolveText(specimen.preservedMaterial, locale)}</p>
                  </>
                ) : copy.missing[locale]}
              </div>
            ))}
          </>
        )}
        {pair.map(species => (
          <Link
            key={species.slug}
            href={storyHref(species.slug, context)}
            data-testid={`compare-story-${species.slug}`}
            aria-label={`${ui.collectionCard.openStoryAria} ${species.binomialName}`}
            className="flex min-h-11 wrap-anywhere items-center justify-center rounded-lg bg-(--evo-forest) px-1 py-2 text-center font-semibold text-white hover:bg-(--evo-moss)"
          >
            {species.binomialName} →
          </Link>
        ))}
      </div>
      <p className="text-sm leading-relaxed text-(--evo-moss)">{resolveText(region.caveat, locale)}</p>
      {hasMedia && (
        <details className="mt-4 border-t border-[#d2cec2] text-sm leading-relaxed">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.credits[locale]}</summary>
          {columns.map(({ species, media }) => {
            if (!media) return null;
            const { legalRights: rights, scientificEvaluation: evaluation } = media;
            return (
              <section key={species.slug} className="mb-4">
                <h2 className="font-display text-xl font-semibold">{species.binomialName}</h2>
                <p>{media.paleoartSource?.artist ?? rights.creator}</p>
                <ArtworkCredits asset={media} locale={locale} />
                <h3 className="font-semibold">
                  {media.paleoartSource && <>{illustrationCopy[locale].sceneLicense} · </>}
                  {ui.story.drawer.mediaScienceHeading}
                </h3>
                <p>
                  {media.isConceptIllustration && <>{ui.provenance.conceptIllustration} · </>}
                  {ui.provenance.evidenceLabels[evaluation.status]} · {ui.provenance.verificationLabels[evaluation.verificationState]}
                </p>
                <p>{resolveText(evaluation.evidenceBasis, locale)}</p>
                {evaluation.notes && <p>{resolveText(evaluation.notes, locale)}</p>}
              </section>
            );
          })}
        </details>
      )}
    </>
  );
}
