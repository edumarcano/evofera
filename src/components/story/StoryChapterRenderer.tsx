'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import type { MediaAssetRecord, StoryChapter } from '@/lib/schemas/science';
import { buildExploreUrl } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getMediaById,
  getSpeciesBySlug,
  getSpecimenById,
  type ContentRegistry,
} from '@/content/registry';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { ProvenanceTag } from '@/components/ui/ProvenanceTag';
import { EvidenceDrawer } from '@/components/story/EvidenceDrawer';
import { StoryWidgetRenderer } from '@/components/story/widgets/StoryWidgetRenderer';

export interface StoryChapterRendererProps {
  chapter: StoryChapter;
  chapterIndex?: number;
  speciesSlug?: string;
  locale?: LocaleCode;
  originMa?: number;
  originRegion?: string;
  registry?: ContentRegistry;
  silhouetteMedia?: MediaAssetRecord;
  onInspectEvidence?: (chapter: StoryChapter) => void;
}

function summarizeEvidenceText(claims: StoryChapter['claims'], locale: LocaleCode): string {
  const copy = getUiCopy(locale);
  const uniqueLevels = Array.from(new Set(claims.map((c) => c.evidenceLevel)));
  const levelNames = uniqueLevels.map((lvl) => copy.provenance.evidenceLabels[lvl]).join(' · ');
  const countText = `${claims.length} ${
    claims.length === 1 ? copy.story.navigation.claimSingular : copy.story.navigation.claimPlural
  }`;
  return levelNames ? `${countText} · ${levelNames}` : countText;
}

function isApproximateLocality(formation: string, localityEn: string): boolean {
  return (
    formation.toLowerCase() === 'unverified' ||
    localityEn.toLowerCase().includes('unverified')
  );
}

function ChapterFrame({
  chapter,
  chapterIndex,
  locale,
  media,
  silhouetteMedia,
  onOpenEvidence,
  secondaryContent,
  children,
}: {
  chapter: StoryChapter;
  chapterIndex?: number;
  locale: LocaleCode;
  media?: MediaAssetRecord;
  silhouetteMedia?: MediaAssetRecord;
  onOpenEvidence: () => void;
  secondaryContent?: ReactNode;
  children: ReactNode;
}) {
  const copy = getUiCopy(locale);
  const kindLabel = copy.story.chapterKinds[chapter.kind];
  const numberLabel =
    chapterIndex !== undefined
      ? String(chapterIndex + 1).padStart(2, '0')
      : null;
  const hasWidgets = Boolean(chapter.widgets && chapter.widgets.length > 0);
  const metaSummary = summarizeEvidenceText(chapter.claims, locale);

  return (
    <article
      id={`chapter-${chapter.id}`}
      className="min-w-0 scroll-mt-32 border-t border-[#275653]/20 bg-[#F5F1E9] px-5 py-9 text-[#182E2C] sm:px-10 sm:py-12 md:scroll-mt-36"
      data-testid={`story-chapter-${chapter.id}`}
      data-chapter-kind={chapter.kind}
    >
      {/* Quiet Editorial Section Header */}
      <header className="max-w-3xl">
        <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#275653]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#B58C4F]" aria-hidden="true" />
          {numberLabel && (
            <>
              <span>{numberLabel}</span>
              <span aria-hidden="true" className="text-[#B58C4F]">·</span>
            </>
          )}
          <span>{kindLabel}</span>
        </p>

        <h2 className="font-display mt-2 text-2xl font-semibold leading-tight text-[#113536] sm:text-3xl">
          {resolveText(chapter.title, locale)}
        </h2>
      </header>

      {/* Main Spread: asymmetric 2-column prose + visual on lg+ when widgets are present */}
      <div
        className={`mt-5 ${
          hasWidgets
            ? 'grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-start lg:gap-10'
            : 'space-y-6'
        }`}
      >
        <div className="min-w-0 space-y-5">
          <div className="max-w-[62ch] space-y-3.5 text-base leading-relaxed text-[#182E2C]">
            {resolveText(chapter.summary, locale)
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((paragraph, pIdx) => (
                <p key={pIdx}>{paragraph}</p>
              ))}
          </div>

          {media && (
            <figure className="overflow-hidden rounded-xl border border-[#275653]/20">
              <div className="relative aspect-video w-full overflow-hidden bg-[#08181a]">
                <img
                  src={media.src}
                  alt={resolveText(media.alt, locale)}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <figcaption className="space-y-1.5 border-t border-[#275653]/15 px-3.5 py-2.5 text-xs text-[#275653]">
                {media.caption && (
                  <p className="leading-relaxed text-[#113536]">
                    {resolveText(media.caption, locale)}
                  </p>
                )}
                <ProvenanceTag
                  legalRights={media.legalRights}
                  scientificEvaluation={media.scientificEvaluation}
                  isConceptIllustration={media.isConceptIllustration}
                  compact={true}
                  locale={locale}
                />
              </figcaption>
            </figure>
          )}

          {!secondaryContent && <div className="min-w-0">{children}</div>}
        </div>

        {hasWidgets && chapter.widgets && (
          <div
            className="min-w-0 space-y-6"
            data-testid={`chapter-widgets-${chapter.id}`}
          >
            {chapter.widgets.map((widget) => (
              <StoryWidgetRenderer
                key={widget.id}
                widget={widget}
                locale={locale}
                silhouetteMedia={silhouetteMedia}
              />
            ))}
          </div>
        )}
      </div>

      {/* Full-width secondary content (e.g. specimens, recovered/reconstructed split, collapsed raw data) */}
      {secondaryContent && <div className="mt-8 min-w-0">{secondaryContent}</div>}

      {/* Quiet Hairline Evidence Footer */}
      <footer className="mt-8 flex flex-col gap-2 border-t border-[#275653]/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#275653]">{metaSummary}</p>

        <button
          type="button"
          onClick={onOpenEvidence}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 self-start rounded-full border border-[#275653]/35 px-3.5 text-xs font-semibold text-[#113536] transition-colors hover:border-[#B58C4F] hover:bg-[#113536] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:self-auto"
          data-testid={`chapter-evidence-btn-${chapter.id}`}
        >
          <BookOpen className="h-3.5 w-3.5 text-[#9c7435]" aria-hidden="true" />
          <span>{copy.story.navigation.whyWeKnowThis}</span>
        </button>
      </footer>
    </article>
  );
}

function renderChapterBody(
  chapter: StoryChapter,
  speciesSlug: string | undefined,
  locale: LocaleCode,
  originMa: number | undefined,
  originRegion: string | undefined,
  registry: ContentRegistry
): { body: ReactNode; fullWidthBelow: boolean } {
  const copy = getUiCopy(locale);

  switch (chapter.kind) {
    case 'narrative':
      return {
        fullWidthBelow: false,
        body: (
          <p className="max-w-[62ch] text-base leading-relaxed text-[#182E2C]">
            {resolveText(chapter.body, locale)}
          </p>
        ),
      };

    case 'comparison':
      return {
        fullWidthBelow: false,
        body: (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {chapter.items.map((item, idx) => (
              <div key={idx} className="border-t border-[#275653]/25 pt-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-[#113536]">
                    {resolveText(item.label, locale)}
                  </h3>
                  <span className="text-[11px] text-[#275653]">
                    {copy.provenance.evidenceLabels[item.evidenceLevel]}
                  </span>
                </div>
                <p className="mt-1 text-sm font-medium text-[#275653]">
                  {resolveText(item.metric, locale)}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#182E2C]">
                  {resolveText(item.detail, locale)}
                </p>
              </div>
            ))}
          </div>
        ),
      };

    case 'evidence_breakdown':
      return {
        fullWidthBelow: true,
        body: (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="border-t-2 border-[#113536] pt-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                {copy.story.fields.preservedElements}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(chapter.preservedElements, locale)}
              </p>
            </div>

            <div className="border-t-2 border-[#275653]/60 pt-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                {copy.story.fields.inferredElements}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(chapter.inferredElements, locale)}
              </p>
            </div>

            <div className="border-t-2 border-[#B58C4F] pt-3.5">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                {copy.story.fields.uncertainQuestions}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(chapter.uncertainQuestions, locale)}
              </p>
            </div>
          </div>
        ),
      };

    case 'timeline_sequence':
      return {
        fullWidthBelow: false,
        body: (
          <ol className="space-y-4 border-l-2 border-[#B58C4F]/55 pl-5">
            {chapter.stages.map((stage, idx) => (
              <li key={idx}>
                <h3 className="font-display text-base font-semibold text-[#113536]">
                  {idx + 1}. {resolveText(stage.label, locale)}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#182E2C]">
                  {resolveText(stage.detail, locale)}
                </p>
              </li>
            ))}
          </ol>
        ),
      };

    case 'ontogeny': {
      const hasGrowthArc = Boolean(chapter.widgets?.some((w) => w.kind === 'growth_arc'));
      const stagesGrid = (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {chapter.stages.map((stage, idx) => (
            <div key={idx} className="border-t border-[#275653]/20 pt-3">
              <h3 className="font-display text-base font-semibold text-[#113536]">
                {resolveText(stage.stageName, locale)}
              </h3>
              <p className="mt-0.5 text-xs font-medium text-[#275653]">
                {resolveText(stage.estimatedSize, locale)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(stage.notes, locale)}
              </p>
            </div>
          ))}
        </div>
      );

      if (!hasGrowthArc) {
        return { fullWidthBelow: false, body: stagesGrid };
      }

      return {
        fullWidthBelow: true,
        body: (
          <details className="group border-t border-[#275653]/15">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2.5 text-xs font-semibold text-[#275653] hover:text-[#113536] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F] [&::-webkit-details-marker]:hidden">
              <span>
                {copy.story.widgets.detailedStageNotesToggle} ({chapter.stages.length})
              </span>
              <span className="text-[#B58C4F] transition-transform group-open:rotate-180" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="pt-3 pb-1">{stagesGrid}</div>
          </details>
        ),
      };
    }

    case 'biomechanics': {
      const hasVisualMeter = Boolean(
        chapter.widgets?.some((w) => w.kind === 'range_meter' || w.kind === 'stat_callout')
      );
      const cardsGrid = (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {chapter.measurements.map((measurement, idx) => (
            <div key={idx} className="border-t border-[#275653]/20 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#275653]">
                {resolveText(measurement.label, locale)}
              </h3>
              <p className="font-display mt-1 text-xl font-semibold text-[#113536]">
                {resolveText(measurement.value, locale)}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#182E2C]">
                {resolveText(measurement.method, locale)}
              </p>
            </div>
          ))}
        </div>
      );

      if (!hasVisualMeter) {
        return { fullWidthBelow: false, body: cardsGrid };
      }

      return {
        fullWidthBelow: true,
        body: (
          <details className="group border-t border-[#275653]/15">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2.5 text-xs font-semibold text-[#275653] hover:text-[#113536] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F] [&::-webkit-details-marker]:hidden">
              <span>
                {copy.story.widgets.studyMethodsToggle} ({chapter.measurements.length})
              </span>
              <span className="text-[#B58C4F] transition-transform group-open:rotate-180" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="pt-3 pb-1">{cardsGrid}</div>
          </details>
        ),
      };
    }

    case 'ecology':
      return {
        fullWidthBelow: false,
        body: (
          <div className="space-y-4">
            <p className="max-w-[62ch] text-sm leading-relaxed text-[#275653]">
              {resolveText(chapter.coexistingTaxaNote, locale)}
            </p>

            {chapter.linkedSpeciesSlugs.length > 0 && (
              <div className="pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#275653]">
                  {copy.story.fields.linkedSpecies}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {chapter.linkedSpeciesSlugs.map((linkedSlug) => {
                    const linkedSpecies = getSpeciesBySlug(linkedSlug, registry);
                    const href = buildExploreUrl(
                      `/species/${linkedSlug}`,
                      { ma: originMa, region: originRegion, locale },
                      { asOriginContext: true }
                    );
                    return (
                      <Link
                        key={linkedSlug}
                        href={href}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653]/35 px-4 text-xs font-semibold text-[#113536] transition-colors hover:border-[#B58C4F] hover:bg-[#113536] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                        data-testid={`ecology-link-${linkedSlug}`}
                      >
                        <span className="italic">
                          {linkedSpecies ? linkedSpecies.binomialName : linkedSlug}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#9c7435]" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ),
      };

    case 'fossil_evidence':
      return {
        fullWidthBelow: true,
        body: (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-10">
              <div className="border-t-2 border-[#113536] pt-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                  {copy.story.fields.recoveredSummary}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                  {resolveText(chapter.recoveredSummary, locale)}
                </p>
              </div>

              <div className="border-t-2 border-[#B58C4F] pt-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                  {copy.story.fields.reconstructedSummary}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                  {resolveText(chapter.reconstructedSummary, locale)}
                </p>
              </div>
            </div>

            {chapter.specimenIds.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#275653]">
                  {copy.story.fields.specimensHeading}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {chapter.specimenIds.map((specId) => {
                    const specimen = getSpecimenById(specId, registry);
                    if (!specimen) {
                      return (
                        <div
                          key={specId}
                          className="flex flex-wrap items-center justify-between gap-2 border-t border-[#275653]/20 py-3 text-xs"
                          data-testid={`specimen-pill-${specId}`}
                        >
                          <span className="font-mono font-semibold text-[#113536]">{specId}</span>
                          <span className="text-[#275653]">
                            {copy.story.fields.specimenPendingLabel}
                          </span>
                        </div>
                      );
                    }
                    const inspectHref = buildExploreUrl(
                      '/fossil-record',
                      {
                        ma: originMa,
                        region: originRegion,
                        species: speciesSlug ?? specimen.speciesSlug,
                        specimen: specimen.id,
                        locale,
                      },
                      { asOriginContext: true }
                    );
                    const approx = isApproximateLocality(
                      specimen.formation,
                      specimen.localityLabel.en
                    );

                    return (
                      <div
                        key={specId}
                        className="flex flex-col justify-between border-t border-[#275653]/22 pt-3.5 text-xs"
                        data-testid={`specimen-card-${specId}`}
                      >
                        <div>
                          <h3 className="font-display text-base font-semibold leading-snug text-[#113536]">
                            {specimen.nickname ?? specimen.catalogNumber}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-[#275653]">
                            {specimen.nickname ? `${specimen.catalogNumber} · ` : ''}
                            {specimen.repository}
                          </p>
                          <p className="mt-2 leading-relaxed text-[#182E2C]">
                            {resolveText(specimen.preservedMaterial, locale)}
                          </p>
                          <p className="mt-1.5 text-[11px] text-[#275653]/90">
                            {approx
                              ? specimen.formation.toLowerCase() === 'unverified'
                                ? copy.story.widgets.approximateLocation
                                : `${specimen.formation} · ${copy.story.widgets.approximateLocation}`
                              : `${specimen.formation} · ${resolveText(specimen.localityLabel, locale)}`}
                          </p>
                        </div>

                        <div className="mt-2.5">
                          <Link
                            href={inspectHref}
                            className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-[#113536] underline decoration-[#B58C4F] underline-offset-4 transition-colors hover:text-[#7a5a26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                            data-testid={`inspect-specimen-${specimen.id}`}
                          >
                            <span>{copy.fossilRecord.inspectSpecimenCta}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-[#9c7435]" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ),
      };

    case 'adaptive_trait':
      return {
        fullWidthBelow: false,
        body: (
          <div className="border-l-2 border-[#B58C4F] pl-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#275653]">
              {copy.story.fields.traitName}
            </p>
            <h3 className="font-display mt-1 text-xl font-semibold text-[#113536]">
              {resolveText(chapter.traitName, locale)}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
              {resolveText(chapter.evolutionaryContext, locale)}
            </p>
          </div>
        ),
      };
  }
}

export function StoryChapterRenderer({
  chapter,
  chapterIndex,
  speciesSlug,
  locale = 'en',
  originMa,
  originRegion,
  registry = CONTENT_REGISTRY,
  silhouetteMedia,
  onInspectEvidence,
}: StoryChapterRendererProps) {
  const [localDrawerOpen, setLocalDrawerOpen] = useState(false);
  const media = chapter.mediaId ? getMediaById(chapter.mediaId, registry) : undefined;

  const handleOpenEvidence = () => {
    if (onInspectEvidence) {
      onInspectEvidence(chapter);
    } else {
      setLocalDrawerOpen(true);
    }
  };

  const { body, fullWidthBelow } = renderChapterBody(
    chapter,
    speciesSlug,
    locale,
    originMa,
    originRegion,
    registry
  );

  return (
    <>
      <ChapterFrame
        chapter={chapter}
        chapterIndex={chapterIndex}
        locale={locale}
        media={media}
        silhouetteMedia={silhouetteMedia}
        onOpenEvidence={handleOpenEvidence}
        secondaryContent={fullWidthBelow ? body : undefined}
      >
        {fullWidthBelow ? null : body}
      </ChapterFrame>

      {!onInspectEvidence && (
        <EvidenceDrawer
          open={localDrawerOpen}
          onClose={() => setLocalDrawerOpen(false)}
          title={resolveText(chapter.title, locale)}
          claims={chapter.claims}
          media={media}
          locale={locale}
        />
      )}
    </>
  );
}
