'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import type { MediaAssetRecord, SpeciesCollectionSummary } from '@/lib/schemas/science';
import { buildExploreUrl } from '@/lib/state/explore-url';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { CitationList } from '@/components/ui/CitationList';
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';
import { ProvenanceTag } from '@/components/ui/ProvenanceTag';

export function SpeciesCollectionCard({
  species,
  heroMedia,
  silhouetteMedia,
  snapshotMa,
  regionSlug,
  locale = 'en',
  variant = 'drawer',
}: {
  species: SpeciesCollectionSummary;
  heroMedia?: MediaAssetRecord;
  silhouetteMedia?: MediaAssetRecord;
  snapshotMa?: number;
  regionSlug?: string;
  locale?: LocaleCode;
  variant?: 'carousel' | 'drawer' | 'gallery';
}) {
  const copy = getUiCopy(locale);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const storyHref = buildExploreUrl(
    `/species/${species.slug}`,
    { ma: snapshotMa, region: regionSlug, locale },
    { asOriginContext: true }
  );

  return (
    <article
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#275653]/90 bg-[#0a2122]/90 shadow-lg transition-colors hover:border-[#B58C4F] focus-within:border-[#B58C4F] ${
        variant === 'carousel' ? 'w-[280px] shrink-0 snap-start' : 'w-full'
      }`}
      data-testid={`species-card-${species.slug}`}
    >
      {/* Living-animal paleoart showcase */}
      <div
        className={`relative w-full overflow-hidden bg-[#061415] ${
          variant === 'carousel' ? 'h-24' : 'aspect-video'
        }`}
      >
        {heroMedia ? (
          <img
            src={heroMedia.src}
            alt={resolveText(heroMedia.alt, locale)}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08181a] via-[#08181a]/20 to-transparent"
        />

        <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
          <span className="rounded-full border border-[#275653] bg-[#08181a]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#d2e7e4] backdrop-blur-sm">
            {resolveText(copy.diets[species.dietCategory], locale)}
          </span>
          <span className="rounded-full border border-[#B58C4F]/55 bg-[#08181a]/85 px-2.5 py-0.5 text-[11px] font-medium text-[#ebd2a4] backdrop-blur-sm">
            {species.ageRangeMa[0]}–{species.ageRangeMa[1]} Ma
          </span>
        </div>

        {silhouetteMedia && (
          <div
            className="absolute right-3 bottom-2.5 flex items-center gap-1.5 rounded-lg bg-[#08181a]/75 px-2 py-1 backdrop-blur-sm"
            title={resolveText(silhouetteMedia.legalRights.attributionText, locale)}
          >
            <img
              src={silhouetteMedia.src}
              alt={resolveText(silhouetteMedia.alt, locale)}
              className="h-6 w-auto brightness-0 invert opacity-90"
            />
          </div>
        )}
      </div>

      {/* Natural history summary */}
      <div className={`flex flex-1 flex-col ${variant === 'carousel' ? 'gap-1.5 p-2.5' : 'gap-2.5 p-4'}`}>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#d2b27b]">
            {resolveText(species.cladeLabel, locale)}
          </p>
          <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold italic text-[#F5F1E9]">
              {species.binomialName}
            </h3>
            {species.commonLabel && (
              <span className="text-xs text-[#9ec2be]">{resolveText(species.commonLabel, locale)}</span>
            )}
          </div>
        </div>

        <p
          className={`text-sm leading-relaxed text-[#e6e1d7] ${
            variant === 'carousel' ? 'line-clamp-2 text-xs leading-snug' : ''
          }`}
        >
          {resolveText(species.wowFact ?? species.hook, locale)}
        </p>

        {variant !== 'carousel' && species.quickStats && species.quickStats.length > 0 && (
          <div className="flex flex-wrap gap-1.5" data-testid={`species-quick-stats-${species.slug}`}>
            {species.quickStats.slice(0, 2).map((stat, idx) => (
              <span
                key={idx}
                className="inline-flex items-baseline gap-1 rounded-full border border-[#B58C4F]/45 bg-[#08181a]/75 px-2.5 py-0.5 text-[11px] text-[#ebd2a4]"
              >
                <span className="font-semibold text-[#F5F1E9]">
                  {resolveText(stat.value, locale)}
                </span>
                <span className="text-[#9ec2be]">{resolveText(stat.label, locale)}</span>
              </span>
            ))}
          </div>
        )}

        {heroMedia && (
          <div className={variant === 'carousel' ? 'pt-0.5' : 'mt-auto pt-1'}>
            <ProvenanceTag
              legalRights={heroMedia.legalRights}
              scientificEvaluation={heroMedia.scientificEvaluation}
              isConceptIllustration={heroMedia.isConceptIllustration}
              compact={true}
              inline={variant === 'carousel'}
              locale={locale}
            />
          </div>
        )}

        {variant === 'carousel' && (
          <div className="mt-auto border-t border-[#275653]/70 pt-2">
            <Link
              href={storyHref}
              aria-label={`${copy.collectionCard.openStoryAria} ${species.binomialName}`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full border border-[#B58C4F]/80 bg-[#B58C4F]/20 px-3 text-xs font-semibold text-[#F5F1E9] transition-colors after:absolute after:inset-0 group-hover:bg-[#B58C4F]/35 hover:bg-[#B58C4F]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid={`open-story-${species.slug}`}
            >
              <span>{copy.collectionCard.readStory}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#ebd2a4]" aria-hidden="true" />
            </Link>
          </div>
        )}

        {variant !== 'carousel' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#275653]/70 pt-3">
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              aria-expanded={detailsOpen}
              className="relative z-10 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0d2829] px-3 text-xs font-medium text-[#d2b27b] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid={`species-evidence-toggle-${species.slug}`}
            >
              <span>{copy.collectionCard.evidenceAndCredits}</span>
              {detailsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <Link
              href={storyHref}
              aria-label={`${copy.collectionCard.openStoryAria} ${species.binomialName}`}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#B58C4F]/80 bg-[#B58C4F]/20 px-3.5 text-xs font-semibold text-[#F5F1E9] transition-colors after:absolute after:inset-0 group-hover:bg-[#B58C4F]/35 hover:bg-[#B58C4F]/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid={`open-story-${species.slug}`}
            >
              <span>{copy.collectionCard.readStory}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#ebd2a4]" aria-hidden="true" />
            </Link>
          </div>
        )}

        {variant !== 'carousel' && detailsOpen && (
          <div
            className="relative z-10 mt-1 space-y-2.5 rounded-xl border border-[#275653]/80 bg-[#08181a]/85 p-3 text-xs"
            data-testid={`species-evidence-panel-${species.slug}`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <EvidenceBadge level={species.scientificEvaluation.status} locale={locale} />
              <VerificationBadge state={species.scientificEvaluation.verificationState} locale={locale} />
            </div>

            <div className="space-y-1.5 border-b border-[#275653]/60 pb-2">
              <p className="leading-relaxed text-[#b8d4d1]">
                <strong className="font-semibold text-[#ebd2a4]">
                  {copy.collectionCard.keyTraitLabel}
                </strong>
                {resolveText(species.distinguishingFeature, locale)}
              </p>
              <p className="leading-relaxed text-[#a9cac6]">
                <strong className="font-semibold text-[#d2e7e4]">
                  {copy.collectionCard.paleoecologyLabel}
                </strong>
                {resolveText(species.ecologicalSummary, locale)}
              </p>
            </div>

            <p className="leading-relaxed text-[#d2e7e4]">
              {resolveText(species.scientificEvaluation.evidenceBasis, locale)}
            </p>

            {species.scientificEvaluation.notes && (
              <p className="leading-relaxed text-[#b5d0cd]">
                {resolveText(species.scientificEvaluation.notes, locale)}
              </p>
            )}

            <CitationList
              citations={species.scientificEvaluation.citations}
              variant="dark"
              locale={locale}
            />

            {heroMedia && (
              <div className="border-t border-[#275653]/60 pt-2 text-[11px] text-[#9ec2be]">
                <p>
                  <strong className="text-[#d2e7e4]">
                    {copy.collectionCard.artworkAttributionLabel}
                  </strong>
                  {resolveText(heroMedia.legalRights.attributionText, locale)}
                </p>
                {heroMedia.scientificEvaluation.notes && (
                  <p className="mt-1 text-[#b5d0cd]">
                    {resolveText(heroMedia.scientificEvaluation.notes, locale)}
                  </p>
                )}
              </div>
            )}

            {silhouetteMedia && (
              <p className="text-[11px] text-[#9ec2be]">
                <strong className="text-[#d2e7e4]">{copy.collectionCard.silhouetteLabel}</strong>
                {resolveText(silhouetteMedia.legalRights.attributionText, locale)}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
