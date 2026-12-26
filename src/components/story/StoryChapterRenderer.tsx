'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, ShieldCheck } from 'lucide-react';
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
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';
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

const CHAPTER_ACCENT_CLASS: Record<StoryChapter['kind'], string> = {
  narrative: 'border-[#275653]',
  comparison: 'border-[#275653] border-t-4 border-t-[#275653]',
  evidence_breakdown: 'border-[#275653] border-t-4 border-t-[#B58C4F]',
  timeline_sequence: 'border-[#275653] border-l-4 border-l-[#B58C4F]',
  ontogeny: 'border-[#275653] border-l-4 border-l-[#B58C4F]',
  biomechanics: 'border-[#275653] border-t-4 border-t-[#113536]',
  ecology: 'border-[#275653] border-t-4 border-t-[#275653]',
  fossil_evidence: 'border-[#275653] border-l-4 border-l-[#113536]',
  adaptive_trait: 'border-[#B58C4F]/80 border-t-4 border-t-[#B58C4F]',
};

function summarizeClaimLevels(claims: StoryChapter['claims']) {
  const counts = new Map<StoryChapter['claims'][number]['evidenceLevel'], number>();
  for (const claim of claims) {
    counts.set(claim.evidenceLevel, (counts.get(claim.evidenceLevel) ?? 0) + 1);
  }
  return Array.from(counts.entries());
}

function ChapterFrame({
  chapter,
  chapterIndex,
  locale,
  media,
  silhouetteMedia,
  onOpenEvidence,
  children,
}: {
  chapter: StoryChapter;
  chapterIndex?: number;
  locale: LocaleCode;
  media?: MediaAssetRecord;
  silhouetteMedia?: MediaAssetRecord;
  onOpenEvidence: () => void;
  children: ReactNode;
}) {
  const copy = getUiCopy(locale);
  const kindLabel = copy.story.chapterKinds[chapter.kind];
  const numberLabel =
    chapterIndex !== undefined
      ? `${copy.story.chapterPrefix} ${String(chapterIndex + 1).padStart(2, '0')}`
      : copy.story.chapterPrefix;
  const levelCounts = summarizeClaimLevels(chapter.claims);
  const claimCountLabel = `${chapter.claims.length} ${
    chapter.claims.length === 1
      ? copy.story.navigation.claimSingular
      : copy.story.navigation.claimPlural
  }`;

  return (
    <article
      id={`chapter-${chapter.id}`}
      className={`min-w-0 scroll-mt-32 overflow-hidden rounded-3xl border bg-[#F5F1E9] p-5 text-[#182E2C] shadow-xl sm:p-8 md:scroll-mt-36 ${CHAPTER_ACCENT_CLASS[chapter.kind]}`}
      data-testid={`story-chapter-${chapter.id}`}
      data-chapter-kind={chapter.kind}
    >
      {/* Shared Chapter Header */}
      <header className="border-b border-[#275653]/25 pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#B58C4F]" aria-hidden="true" />
            <span>{numberLabel}</span>
          </span>
          <span aria-hidden="true" className="text-[#B58C4F]">
            ·
          </span>
          <span>{kindLabel}</span>
        </div>

        <h2 className="font-display mt-2 text-2xl font-semibold leading-tight text-[#113536] sm:text-3xl">
          {resolveText(chapter.title, locale)}
        </h2>

        <p className="mt-2.5 max-w-3xl text-base leading-relaxed text-[#182E2C]">
          {resolveText(chapter.summary, locale)}
        </p>
      </header>

      {/* Shared Optional Chapter Media */}
      {media && (
        <figure className="mt-6 overflow-hidden rounded-2xl border border-[#275653]/30 bg-white/75">
          <div className="relative aspect-video w-full overflow-hidden bg-[#08181a]">
            <img
              src={media.src}
              alt={resolveText(media.alt, locale)}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
          <figcaption className="space-y-2 border-t border-[#275653]/20 p-3.5 text-xs text-[#182E2C]">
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
            <p className="text-[11px] text-[#275653]">{media.legalRights.attributionText}</p>
          </figcaption>
        </figure>
      )}

      {/* Optional Data-Driven Interactive Widgets */}
      {chapter.widgets && chapter.widgets.length > 0 && (
        <div
          className="mt-6 space-y-4"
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

      {/* Chapter Variant Body */}
      <div className="mt-6 min-w-0">{children}</div>

      {/* Compact Evidence Summary & Drawer Trigger (avoids duplicating claim prose inline) */}
      <footer className="mt-6 border-t border-[#275653]/25 pt-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[#113536]">{claimCountLabel}</span>
            {levelCounts.map(([level, count]) => (
              <span key={level} className="inline-flex items-center gap-1">
                <EvidenceBadge level={level} locale={locale} />
                <span className="tabular-nums text-[11px] font-semibold text-[#275653]">
                  ×{count}
                </span>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenEvidence}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[#275653] bg-[#113536] px-4 text-xs font-semibold text-[#F5F1E9] transition-colors hover:border-[#B58C4F] hover:bg-[#184849] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid={`chapter-evidence-btn-${chapter.id}`}
          >
            <BookOpen className="h-4 w-4 text-[#d2b27b]" aria-hidden="true" />
            <span>
              {copy.story.navigation.whyWeKnowThis} ({claimCountLabel})
            </span>
          </button>
        </div>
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
): ReactNode {
  const copy = getUiCopy(locale);

  switch (chapter.kind) {
    case 'narrative':
      return (
        <div className="max-w-prose space-y-3 text-base leading-relaxed text-[#182E2C]">
          <p>{resolveText(chapter.body, locale)}</p>
        </div>
      );

    case 'comparison':
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {chapter.items.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#113536]">
                  {resolveText(item.label, locale)}
                </h3>
                <EvidenceBadge level={item.evidenceLevel} locale={locale} />
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[#275653]">
                {resolveText(item.metric, locale)}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(item.detail, locale)}
              </p>
            </div>
          ))}
        </div>
      );

    case 'evidence_breakdown':
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                {copy.story.fields.preservedElements}
              </h3>
              <EvidenceBadge level="observed" locale={locale} />
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#182E2C]">
              {resolveText(chapter.preservedElements, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                {copy.story.fields.inferredElements}
              </h3>
              <EvidenceBadge level="inferred" locale={locale} />
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#182E2C]">
              {resolveText(chapter.inferredElements, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-[#B58C4F]/50 bg-white/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                {copy.story.fields.uncertainQuestions}
              </h3>
              <EvidenceBadge level="uncertain" locale={locale} />
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#182E2C]">
              {resolveText(chapter.uncertainQuestions, locale)}
            </p>
          </div>
        </div>
      );

    case 'timeline_sequence':
      return (
        <ol className="space-y-3 border-l-2 border-[#B58C4F] pl-4 sm:pl-5">
          {chapter.stages.map((stage, idx) => (
            <li key={idx} className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#113536]">
                  {idx + 1}. {resolveText(stage.label, locale)}
                </h3>
                <EvidenceBadge level={stage.evidenceLevel} locale={locale} />
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(stage.detail, locale)}
              </p>
            </li>
          ))}
        </ol>
      );

    case 'ontogeny':
      return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {chapter.stages.map((stage, idx) => (
            <div key={idx} className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#113536]">
                  {resolveText(stage.stageName, locale)}
                </h3>
                <EvidenceBadge level={stage.evidenceLevel} locale={locale} />
              </div>
              <p className="mt-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#275653]">
                {copy.story.fields.estimatedSize}: {resolveText(stage.estimatedSize, locale)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(stage.notes, locale)}
              </p>
            </div>
          ))}
        </div>
      );

    case 'biomechanics': {
      const hasVisualMeter = Boolean(
        chapter.widgets?.some((w) => w.kind === 'range_meter' || w.kind === 'stat_callout')
      );
      const cardsGrid = (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {chapter.measurements.map((measurement, idx) => (
            <div key={idx} className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#275653]">
                  {resolveText(measurement.label, locale)}
                </h3>
                <EvidenceBadge level={measurement.evidenceLevel} locale={locale} />
              </div>
              <p className="font-display mt-2 text-2xl font-semibold text-[#113536]">
                {resolveText(measurement.value, locale)}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#182E2C]">
                <strong className="font-semibold text-[#113536]">
                  {copy.story.fields.method}:{' '}
                </strong>
                {resolveText(measurement.method, locale)}
              </p>
            </div>
          ))}
        </div>
      );

      if (!hasVisualMeter) {
        return cardsGrid;
      }

      return (
        <details className="group rounded-2xl border border-[#275653]/25 bg-white/60">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-xs font-semibold text-[#113536] hover:text-[#275653] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F]">
            <span>
              {copy.story.widgets.studyMethodsToggle} ({chapter.measurements.length})
            </span>
            <span className="text-[#B58C4F] transition-transform group-open:rotate-180" aria-hidden="true">
              ▾
            </span>
          </summary>
          <div className="border-t border-[#275653]/20 p-4">{cardsGrid}</div>
        </details>
      );
    }

    case 'ecology':
      return (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
              {copy.story.fields.coexistingTaxa}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
              {resolveText(chapter.coexistingTaxaNote, locale)}
            </p>
          </div>

          {chapter.linkedSpeciesSlugs.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
                {copy.story.fields.linkedSpecies}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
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
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-white/85 px-4 text-xs font-semibold text-[#113536] transition-colors hover:border-[#B58C4F] hover:bg-[#113536] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                      data-testid={`ecology-link-${linkedSlug}`}
                    >
                      <span className="italic">
                        {linkedSpecies ? linkedSpecies.binomialName : linkedSlug}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#B58C4F]" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );

    case 'fossil_evidence':
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#275653]/25 bg-white/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                  {copy.story.fields.recoveredSummary}
                </h3>
                <EvidenceBadge level="observed" locale={locale} />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(chapter.recoveredSummary, locale)}
              </p>
            </div>

            <div className="rounded-2xl border border-[#B58C4F]/50 bg-white/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#113536]">
                  {copy.story.fields.reconstructedSummary}
                </h3>
                <EvidenceBadge level="inferred" locale={locale} />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                {resolveText(chapter.reconstructedSummary, locale)}
              </p>
            </div>
          </div>

          {chapter.specimenIds.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
                {copy.story.fields.specimensHeading}
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {chapter.specimenIds.map((specId) => {
                  const specimen = getSpecimenById(specId, registry);
                  if (!specimen) {
                    return (
                      <div
                        key={specId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#275653]/30 bg-white/70 px-3.5 py-2.5 text-xs"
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
                  return (
                    <div
                      key={specId}
                      className="flex flex-col rounded-xl border border-[#275653]/30 bg-white/80 p-3.5 text-xs"
                      data-testid={`specimen-card-${specId}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-semibold text-[#113536]">
                          {specimen.catalogNumber}
                          {specimen.nickname ? ` (${specimen.nickname})` : ''}
                        </span>
                        <VerificationBadge
                          state={specimen.scientificEvaluation.verificationState}
                          locale={locale}
                        />
                      </div>
                      <p className="mt-1 text-[#275653]">
                        {specimen.formation} · {resolveText(specimen.localityLabel, locale)} (
                        {specimen.ageRangeMa[0]}–{specimen.ageRangeMa[1]} Ma)
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#182E2C]">
                        {resolveText(specimen.preservedMaterial, locale)}
                      </p>
                      <p className="mt-1 text-[11px] text-[#275653]">{specimen.repository}</p>
                      <div className="mt-3 border-t border-[#275653]/15 pt-2">
                        <Link
                          href={inspectHref}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#113536] px-3.5 text-xs font-semibold text-[#F5F1E9] transition-colors hover:border-[#B58C4F] hover:bg-[#184849] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                          data-testid={`inspect-specimen-${specimen.id}`}
                        >
                          <span>{copy.fossilRecord.inspectSpecimenCta}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#d2b27b]" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );

    case 'adaptive_trait':
      return (
        <div className="rounded-2xl border border-[#B58C4F]/55 bg-white/80 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
            {copy.story.fields.traitName}
          </p>
          <h3 className="font-display mt-1 text-2xl font-semibold text-[#113536]">
            {resolveText(chapter.traitName, locale)}
          </h3>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
            {copy.story.fields.evolutionaryContext}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#182E2C]">
            {resolveText(chapter.evolutionaryContext, locale)}
          </p>
        </div>
      );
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

  return (
    <>
      <ChapterFrame
        chapter={chapter}
        chapterIndex={chapterIndex}
        locale={locale}
        media={media}
        silhouetteMedia={silhouetteMedia}
        onOpenEvidence={handleOpenEvidence}
      >
        {renderChapterBody(chapter, speciesSlug, locale, originMa, originRegion, registry)}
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
