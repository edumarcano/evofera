import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { mediaOrigin } from '@/content/media-origin';
import { getMediaById, type ContentRegistry } from '@/content/registry';
import { specimenPresentation } from '@/content/specimen-presentation';
import type { FossilSpecimenRecord } from '@/lib/schemas/science';
import { specimenHref } from '@/lib/state/destinations';

export function SpecimenDirectory({
  specimens, registry, locale, region, speciesFilter, keepStory, onOpen,
}: {
  specimens: FossilSpecimenRecord[];
  registry: ContentRegistry;
  locale: LocaleCode;
  region?: string;
  speciesFilter?: string;
  keepStory: boolean;
  onOpen: () => void;
}) {
  const ui = getUiCopy(locale);
  const copy = ui.fossilRecord;
  const groups = registry.speciesSummaries.map(species => ({
    species,
    media: getMediaById(species.heroMediaId, registry),
    records: specimens.filter(record => record.speciesSlug === species.slug),
  })).filter(group => group.records.length);

  if (!groups.length) return <p role="status" className="mt-6">{copy.emptyDirectory}</p>;

  return (
    <section aria-label={copy.directoryAriaLabel} data-testid="specimen-directory">
      <div className="mt-5 grid gap-x-6 gap-y-5 min-[880px]:grid-cols-2">
        {groups.map(({ species, media, records }) => {
          const origin = media && mediaOrigin(media);
          return (
            <article
              key={species.slug}
              className="grid grid-cols-[34%_1fr] items-start gap-3 border-t border-[#d2cec2] pt-4 sm:gap-4 lg:grid-cols-[40%_1fr]"
            >
              {media && origin && (
                <figure>
                  <img
                    className="aspect-[1.28] w-full rounded-lg bg-[#ebe6db] object-contain"
                    src={media.src}
                    alt={resolveText(media.alt, locale)}
                  />
                  <figcaption
                    className="mt-1 text-[11px] leading-snug text-[#76531f]"
                    data-media-origin={origin.kind}
                    data-needs-review={origin.needsReview || undefined}
                  >
                    {origin.label[locale]}
                  </figcaption>
                </figure>
              )}
              <div className={media ? 'min-w-0' : 'col-span-2'}>
                <h2 className="font-display mb-2 text-[22px] leading-tight font-semibold sm:text-2xl">
                  {species.commonLabel ? resolveText(species.commonLabel, locale) : species.binomialName}
                </h2>
                <ul>
                  {records.map(record => {
                    const { title } = specimenPresentation(record, locale);
                    return (
                      <li key={record.id} className="border-t border-[#d2cec2]">
                        <Link
                          href={specimenHref({ species: speciesFilter, specimen: record.id, region, locale, registry })}
                          replace={keepStory}
                          data-journey-replace={keepStory || undefined}
                          onNavigate={onOpen}
                          data-testid={`specimen-dir-${record.id}`}
                          className="group flex min-h-11 items-center justify-between gap-1 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#85480e]"
                        >
                          <span>
                            <span className="group-hover:underline">{title}</span>
                            {record.catalogNumber !== title && (
                              <span className="mt-0.5 block text-xs font-medium text-(--evo-moss)">{record.catalogNumber}</span>
                            )}
                          </span>
                          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#85480e]" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </article>
          );
        })}
      </div>
      {groups.some(group => group.media) && (
        <details className="mt-6 border-t border-[#d2cec2] text-sm leading-relaxed">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.imageCredits}</summary>
          {groups.map(({ species, media }) => {
            if (!media) return null;
            const rights = media.legalRights;
            return (
              <section key={species.slug} className="mb-4">
                <h2 className="font-display text-xl font-semibold">{species.binomialName}</h2>
                <p>{resolveText(rights.attributionText, locale)}</p>
                {rights.rightsNotes && <p>{resolveText(rights.rightsNotes, locale)}</p>}
                <div className="flex flex-wrap gap-x-5 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:underline">
                  <a href={rights.sourceUrl}>{ui.story.drawer.sourceRecordLabel}</a>
                  <a href={rights.licenseUrl}>{rights.license}</a>
                </div>
              </section>
            );
          })}
        </details>
      )}
    </section>
  );
}
