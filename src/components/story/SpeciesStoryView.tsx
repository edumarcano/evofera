'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, BookOpen, Compass, Info, Layers, Sparkles } from 'lucide-react';
import type { SpeciesStoryRecord, StoryChapter } from '@/lib/schemas/science';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getMediaById,
  getRegionBySlug,
  getSnapshotById,
  getSpeciesBySlug,
  getStoryForSpecies,
  type ContentRegistry,
} from '@/content/registry';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { SiteHeader, type NavLinkItem } from '@/components/layout/SiteHeader';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';
import { ProvenanceTag } from '@/components/ui/ProvenanceTag';
import { StoryChapterRenderer } from '@/components/story/StoryChapterRenderer';
import { EvidenceDrawer } from '@/components/story/EvidenceDrawer';
import { StoryWidgetRenderer } from '@/components/story/widgets/StoryWidgetRenderer';

type DrawerTarget =
  | { kind: 'dossier' }
  | { kind: 'chapter'; chapter: StoryChapter }
  | null;

export function SpeciesStoryView({
  slug,
  story: storyOverride,
  registry = CONTENT_REGISTRY,
}: {
  slug: string;
  story?: SpeciesStoryRecord;
  registry?: ContentRegistry;
}) {
  const searchParams = useSearchParams();
  const originState = useMemo(() => parseExploreState(searchParams), [searchParams]);
  const locale = originState.locale ?? 'en';
  const copy = getUiCopy(locale);

  const species = useMemo(() => getSpeciesBySlug(slug, registry), [slug, registry]);
  const story = useMemo(
    () => storyOverride ?? (species ? getStoryForSpecies(species.slug, registry) : undefined),
    [storyOverride, species, registry]
  );

  const heroMedia = useMemo(
    () => (species?.heroMediaId ? getMediaById(species.heroMediaId, registry) : undefined),
    [species, registry]
  );
  const silhouetteMedia = useMemo(
    () =>
      species?.silhouetteMediaId ? getMediaById(species.silhouetteMediaId, registry) : undefined,
    [species, registry]
  );

  const resolvedRegionSlug = originState.region ?? species?.regionSlugs[0];
  const resolvedRegion = useMemo(
    () => (resolvedRegionSlug ? getRegionBySlug(resolvedRegionSlug, registry) : undefined),
    [resolvedRegionSlug, registry]
  );
  const snapshot = useMemo(
    () =>
      (resolvedRegion ? getSnapshotById(resolvedRegion.snapshotId, registry) : undefined) ??
      registry.snapshots[0],
    [resolvedRegion, registry]
  );
  const resolvedMa = originState.ma ?? snapshot?.plateModelAgeMa;

  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [drawerTarget, setDrawerTarget] = useState<DrawerTarget>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(
    story?.chapters[0]?.id ?? null
  );

  useEffect(() => {
    if (!story || story.chapters.length === 0 || typeof IntersectionObserver === 'undefined') {
      return;
    }
    setActiveChapterId(story.chapters[0].id);
    const elements = story.chapters
      .map((ch) => document.getElementById(`chapter-${ch.id}`))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveChapterId(visible[0].target.id.replace(/^chapter-/, ''));
        }
      },
      { rootMargin: '-140px 0px -55% 0px', threshold: 0 }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [story]);

  const linkedSpeciesSlugs = useMemo(() => {
    if (!story || !species) return [];
    const seen = new Set<string>();
    for (const ch of story.chapters) {
      if (ch.kind === 'ecology') {
        for (const s of ch.linkedSpeciesSlugs) {
          if (s !== species.slug) seen.add(s);
        }
      }
    }
    return Array.from(seen);
  }, [story, species]);

  if (!species) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[#08181a] px-6 text-center text-[#F5F1E9]">
        <h1 className="font-display text-3xl font-semibold">{copy.story.notFoundTitle}</h1>
        <p className="mt-2 max-w-md text-sm text-[#a9cac6]">{copy.story.notFoundBody}</p>
        <Link
          href={buildExploreUrl('/', { locale })}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#B58C4F] px-5 text-sm font-medium text-[#ebd2a4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{copy.story.returnHome}</span>
        </Link>
      </main>
    );
  }

  const backToMapHref = buildExploreUrl('/', {
    ma: resolvedMa,
    region: resolvedRegionSlug,
    locale,
  });

  const backToRegionHref = resolvedRegionSlug
    ? buildExploreUrl(
        `/ecosystems/${resolvedRegionSlug}`,
        {
          ma: resolvedMa,
          region: resolvedRegionSlug,
          locale,
        },
        { asOriginContext: true }
      )
    : undefined;

  const currentStoryHref = buildExploreUrl(
    `/species/${species.slug}`,
    {
      ma: resolvedMa,
      region: resolvedRegionSlug,
      locale,
    },
    { asOriginContext: true }
  );

  const navLinks: NavLinkItem[] = [
    {
      id: 'explore',
      label: copy.nav.explore,
      href: backToMapHref,
    },
    ...(backToRegionHref
      ? [
          {
            id: 'ecosystems' as const,
            label: copy.nav.ecosystems,
            href: backToRegionHref,
          },
        ]
      : []),
    {
      id: 'species',
      label: copy.nav.species,
      href: currentStoryHref,
      active: true,
    },
    {
      id: 'fossil-record',
      label: copy.nav.fossilRecord,
      href: buildExploreUrl(
        '/fossil-record',
        {
          ma: resolvedMa,
          region: resolvedRegionSlug,
          species: species.slug,
          locale,
        },
        { asOriginContext: true }
      ),
    },
    {
      id: 'about',
      label: copy.nav.about,
      href: buildExploreUrl('/about', {
        ma: resolvedMa,
        region: resolvedRegionSlug,
        locale,
      }),
    },
  ];

  const activeChapter = drawerTarget?.kind === 'chapter' ? drawerTarget.chapter : undefined;
  const activeChapterMedia = activeChapter?.mediaId
    ? getMediaById(activeChapter.mediaId, registry)
    : undefined;

  const fossilRecordHref = buildExploreUrl(
    '/fossil-record',
    {
      ma: resolvedMa,
      region: resolvedRegionSlug,
      species: species.slug,
      locale,
    },
    { asOriginContext: true }
  );

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#08181a] text-[#F5F1E9]">
      <SiteHeader
        locale={locale}
        eraBadge={snapshot ? resolveText(snapshot.eraLabel, locale) : copy.snapshot.eraBadge}
        modelAgePill={
          snapshot
            ? `~${snapshot.plateModelAgeMa} ${copy.snapshot.modelReconstructionSuffix}`
            : copy.snapshot.modelAgePill
        }
        navLinks={navLinks}
        onOpenSources={snapshot ? () => setProvenanceOpen(true) : undefined}
        sourcesLabel={copy.controls.openProvenance}
        originMa={resolvedMa}
        originRegion={resolvedRegionSlug}
        solidBackdrop={true}
      />

      <div className="mx-auto max-w-5xl px-4 pt-32 sm:px-6 md:pt-24">
        {/* Back Breadcrumbs */}
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-3"
          data-testid="story-breadcrumbs"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {backToRegionHref && (
              <Link
                href={backToRegionHref}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#B58C4F]/75 bg-[#113536] px-4 text-xs font-medium text-[#F5F1E9] transition-colors hover:border-[#ebd2a4] hover:bg-[#174647] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="back-to-region-link"
              >
                <ArrowLeft className="h-4 w-4 text-[#d2b27b]" aria-hidden="true" />
                <span>
                  {copy.story.backToRegion}
                  {resolvedRegion ? ` · ${resolveText(resolvedRegion.name, locale)}` : ''}
                </span>
              </Link>
            )}

            <Link
              href={backToMapHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#275653] bg-[#0d2829] px-4 text-xs font-medium text-[#ebd2a4] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid="back-to-map-link"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>
                {copy.story.backToMap}
                {resolvedMa ? ` (${resolvedMa} Ma)` : ''}
              </span>
            </Link>
          </div>

          {story && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#275653] bg-[#0b2324] px-3 py-1 text-xs text-[#a9cac6]">
              <Layers className="h-3.5 w-3.5 text-[#B58C4F]" aria-hidden="true" />
              <span>
                {story.chapters.length} {copy.story.chaptersCountSuffix}
              </span>
            </span>
          )}
        </div>

        {/* Warm Paper Species Hero & Overview / Dossier */}
        <section
          className="overflow-hidden rounded-3xl border border-[#275653] bg-[#F5F1E9] text-[#182E2C] shadow-2xl"
          data-testid="story-warm-paper-surface"
        >
          <div
            className={`relative w-full overflow-hidden bg-[#061415] ${
              heroMedia ? 'aspect-video max-h-[340px] sm:max-h-[400px]' : 'min-h-28'
            }`}
          >
            {heroMedia && (
              <img
                src={heroMedia.src}
                alt={resolveText(heroMedia.alt, locale)}
                className="h-full w-full object-cover"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08181a]/80 via-transparent to-transparent"
            />
            <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full border border-[#275653] bg-[#08181a]/85 px-3 py-1 text-xs font-medium text-[#d2e7e4] backdrop-blur-sm">
                {resolveText(copy.diets[species.dietCategory], locale)}
              </span>
              <span className="rounded-full border border-[#B58C4F]/60 bg-[#08181a]/85 px-3 py-1 text-xs font-medium text-[#ebd2a4] backdrop-blur-sm">
                {species.ageRangeMa[0]}–{species.ageRangeMa[1]} Ma
              </span>
            </div>
            {silhouetteMedia && (
              <div
                className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-xl bg-[#08181a]/80 px-2.5 py-1.5 backdrop-blur-sm"
                title={silhouetteMedia.legalRights.attributionText}
              >
                <img
                  src={silhouetteMedia.src}
                  alt={resolveText(silhouetteMedia.alt, locale)}
                  className="h-7 w-auto brightness-0 invert opacity-90"
                />
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
                {resolveText(species.cladeLabel, locale)}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <EvidenceBadge level={species.scientificEvaluation.status} locale={locale} />
                <VerificationBadge
                  state={species.scientificEvaluation.verificationState}
                  locale={locale}
                />
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="font-display text-3xl font-semibold italic text-[#113536] sm:text-5xl">
                {species.binomialName}
              </h1>
              {species.commonLabel && (
                <span className="text-base font-medium text-[#275653]">
                  ({resolveText(species.commonLabel, locale)})
                </span>
              )}
            </div>

            {story ? (
              <>
                <p className="font-display mt-2 text-xl font-medium text-[#275653] sm:text-2xl">
                  {resolveText(story.subtitle, locale)}
                </p>

                {species.wowFact && (
                  <p
                    className="mt-4 rounded-2xl border border-[#B58C4F]/60 bg-[#113536] px-4 py-3 text-sm font-medium leading-relaxed text-[#F5F1E9] sm:text-base"
                    data-testid="story-wow-fact"
                  >
                    {resolveText(species.wowFact, locale)}
                  </p>
                )}

                {species.quickStats && species.quickStats.length > 0 && (
                  <dl
                    className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
                    data-testid="story-quick-stats"
                  >
                    {species.quickStats.map((stat, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[#275653]/25 bg-white/80 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#275653]">
                            {resolveText(stat.label, locale)}
                          </dt>
                          <EvidenceBadge level={stat.evidenceLevel} locale={locale} />
                        </div>
                        <dd className="font-display mt-1 text-xl font-semibold text-[#113536]">
                          {resolveText(stat.value, locale)}
                        </dd>
                        {stat.analogy && (
                          <p className="mt-1 text-xs leading-snug text-[#275653]">
                            {resolveText(stat.analogy, locale)}
                          </p>
                        )}
                      </div>
                    ))}
                  </dl>
                )}

                <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#182E2C]">
                  {resolveText(story.overview, locale)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 max-w-3xl text-lg leading-relaxed text-[#182E2C]">
                  {resolveText(species.hook, locale)}
                </p>

                <div
                  className="mt-5 flex items-start gap-3 rounded-2xl border border-[#B58C4F]/60 bg-white/80 p-4 text-sm"
                  data-testid="story-fallback-notice"
                >
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#113536]">
                      {copy.story.fallbackNoticeTitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#275653]">
                      {copy.story.fallbackNoticeBody}
                    </p>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-[#275653]/25 bg-white/75 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
                      {copy.story.keyTraitLabel}
                    </dt>
                    <dd className="mt-1 leading-relaxed text-[#182E2C]">
                      {resolveText(species.distinguishingFeature, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-[#275653]">
                      {copy.story.paleoecologyLabel}
                    </dt>
                    <dd className="mt-1 leading-relaxed text-[#182E2C]">
                      {resolveText(species.ecologicalSummary, locale)}
                    </dd>
                  </div>
                </dl>
              </>
            )}

            {/* Media provenance & dossier evidence drawer trigger */}
            <div className="mt-6 flex flex-col gap-3 border-t border-[#275653]/25 pt-5 sm:flex-row sm:items-center sm:justify-between">
              {heroMedia ? (
                <ProvenanceTag
                  legalRights={heroMedia.legalRights}
                  scientificEvaluation={heroMedia.scientificEvaluation}
                  isConceptIllustration={heroMedia.isConceptIllustration}
                  locale={locale}
                />
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => setDrawerTarget({ kind: 'dossier' })}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[#275653] bg-[#113536] px-4 text-xs font-semibold text-[#F5F1E9] transition-colors hover:border-[#B58C4F] hover:bg-[#184849] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="species-evidence-btn"
              >
                <BookOpen className="h-4 w-4 text-[#d2b27b]" aria-hidden="true" />
                <span>{copy.story.dossierEvidenceButton}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Full-Width Anchored Chapter Navigation Bar (flush below solid header on lg+) */}
      {story && story.chapters.length > 1 && (
        <nav
          aria-label={copy.story.navigation.jumpToChapterAria}
          className="mt-6 w-full border-y border-[#275653]/65 bg-[#08181a]/95 backdrop-blur-md lg:sticky lg:top-[71px] lg:z-20 lg:border-t-0"
          data-testid="story-chapter-jump-nav"
        >
          <div className="mx-auto flex max-w-5xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6 lg:justify-center">
            {story.chapters.map((chapter, idx) => {
              const isActive = activeChapterId === chapter.id;
              return (
                <a
                  key={chapter.id}
                  href={`#chapter-${chapter.id}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => setActiveChapterId(chapter.id)}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                    isActive
                      ? 'border-[#B58C4F] bg-[#B58C4F]/22 text-[#ebd2a4]'
                      : 'border-[#275653] bg-[#0e2d2e] text-[#e6e1d7] hover:border-[#B58C4F] hover:text-[#F5F1E9]'
                  }`}
                >
                  <span className="tabular-nums font-semibold text-[#d2b27b]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="whitespace-nowrap">
                    {resolveText(chapter.shortTitle ?? chapter.title, locale)}
                  </span>
                </a>
              );
            })}
            <Link
              href={fossilRecordHref}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#B58C4F]/75 bg-[#B58C4F]/15 px-3.5 text-xs font-semibold text-[#ebd2a4] transition-colors hover:bg-[#B58C4F]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="whitespace-nowrap">{copy.story.navigation.jumpToFossils}</span>
            </Link>
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
        {/* Hero Visual Widgets & Quick Discoveries */}
        {story && story.heroWidgets && story.heroWidgets.length > 0 && (
          <section
            aria-label={copy.story.navigation.bonusFactsHeading}
            className="mt-6 space-y-4"
            data-testid="story-hero-widgets"
          >
            {story.heroWidgets.map((widget) => (
              <StoryWidgetRenderer
                key={widget.id}
                widget={widget}
                locale={locale}
                silhouetteMedia={silhouetteMedia}
              />
            ))}
          </section>
        )}

        {/* Story Chapters */}
        {story && story.chapters.length > 0 && (
          <section aria-label={copy.story.chaptersAriaLabel} className="mt-8 space-y-6">
            {story.chapters.map((chapter, idx) => (
              <StoryChapterRenderer
                key={chapter.id}
                chapter={chapter}
                chapterIndex={idx}
                speciesSlug={species.slug}
                locale={locale}
                originMa={resolvedMa}
                originRegion={resolvedRegionSlug}
                registry={registry}
                silhouetteMedia={silhouetteMedia}
                onInspectEvidence={(selectedChapter) =>
                  setDrawerTarget({ kind: 'chapter', chapter: selectedChapter })
                }
              />
            ))}
          </section>
        )}

        {/* Guided Next Steps Bridge */}
        {story && (
          <section
            className="mt-10 rounded-3xl border border-[#275653] bg-[#0e2d2e]/95 p-6 text-[#F5F1E9] shadow-xl sm:p-8"
            data-testid="story-explore-next"
          >
            <h2 className="font-display text-2xl font-semibold text-[#ebd2a4]">
              {copy.story.navigation.nextHeading}
            </h2>
            <p className="mt-1 text-sm text-[#c7dedb]">{copy.story.navigation.nextSubtitle}</p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Link
                href={fossilRecordHref}
                className="flex min-h-11 flex-col justify-between gap-2 rounded-2xl border border-[#B58C4F]/75 bg-[#B58C4F]/18 p-4 transition-colors hover:bg-[#B58C4F]/28 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="story-next-fossil-record"
              >
                <span className="flex items-center justify-between gap-2 text-sm font-semibold text-[#F5F1E9]">
                  <span>{copy.story.navigation.exploreFossilRecord}</span>
                  <ArrowUpRight className="h-4 w-4 text-[#ebd2a4]" aria-hidden="true" />
                </span>
                <span className="text-xs text-[#e6e1d7]">
                  {copy.story.navigation.exploreFossilRecordDesc}
                </span>
              </Link>

              {linkedSpeciesSlugs.map((linkedSlug) => {
                const linkedSpecies = getSpeciesBySlug(linkedSlug, registry);
                if (!linkedSpecies) return null;
                const href = buildExploreUrl(
                  `/species/${linkedSlug}`,
                  { ma: resolvedMa, region: resolvedRegionSlug, locale },
                  { asOriginContext: true }
                );
                return (
                  <Link
                    key={linkedSlug}
                    href={href}
                    className="flex min-h-11 flex-col justify-between gap-2 rounded-2xl border border-[#275653] bg-[#08181a]/75 p-4 transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  >
                    <span className="flex items-center justify-between gap-2 text-sm font-semibold italic text-[#F5F1E9]">
                      <span>{linkedSpecies.binomialName}</span>
                      <ArrowUpRight className="h-4 w-4 text-[#d2b27b]" aria-hidden="true" />
                    </span>
                    <span className="line-clamp-2 text-xs text-[#b8d4d1]">
                      {resolveText(linkedSpecies.wowFact ?? linkedSpecies.hook, locale)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Fallback hint to check global paleomap provenance */}
        {!story && snapshot && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#275653]/80 bg-[#0d2829]/85 px-4 py-3 text-xs text-[#b8d4d1]">
            <span>
              {snapshot.plateModelName} · {resolveText(snapshot.intendedCollectionWindow, locale)}
            </span>
            <button
              type="button"
              onClick={() => setProvenanceOpen(true)}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#275653] px-3.5 text-xs font-medium text-[#ebd2a4] hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.controls.openProvenance}</span>
            </button>
          </div>
        )}
      </main>

      {/* Scoped Evidence & Media Provenance Drawer */}
      <EvidenceDrawer
        open={drawerTarget !== null}
        onClose={() => setDrawerTarget(null)}
        title={activeChapter ? resolveText(activeChapter.title, locale) : species.binomialName}
        claims={activeChapter ? activeChapter.claims : undefined}
        scientificEvaluation={
          drawerTarget?.kind === 'dossier' ? species.scientificEvaluation : undefined
        }
        media={drawerTarget?.kind === 'chapter' ? activeChapterMedia : heroMedia}
        silhouetteMedia={drawerTarget?.kind === 'dossier' ? silhouetteMedia : undefined}
        locale={locale}
      />

      {snapshot && (
        <ProvenanceModal
          open={provenanceOpen}
          onClose={() => setProvenanceOpen(false)}
          snapshot={snapshot}
          locale={locale}
        />
      )}
    </div>
  );
}
