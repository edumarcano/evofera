'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, BookOpen, Compass, Info, Sparkles } from 'lucide-react';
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
      { rootMargin: '-120px 0px -55% 0px', threshold: 0 }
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

  const hasHeroWidgets = Boolean(story?.heroWidgets && story.heroWidgets.length > 0);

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

      <div className="mx-auto max-w-[1260px] px-4 pt-32 pb-16 sm:px-6 md:pt-24 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:items-start lg:gap-10">
        {/* Quiet Left Editorial Rail (desktop sticky TOC) / Compact Inline Strip (mobile) */}
        <aside className="mb-4 lg:sticky lg:top-[92px] lg:mb-0 lg:self-start">
          {/* Quiet Back Links */}
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:flex-col lg:items-start lg:gap-0.5"
            data-testid="story-breadcrumbs"
          >
            {backToRegionHref && (
              <Link
                href={backToRegionHref}
                className="inline-flex min-h-11 max-w-full items-center gap-1.5 text-xs font-medium text-[#d2e7e4] transition-colors hover:text-[#ebd2a4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="back-to-region-link"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#B58C4F]" aria-hidden="true" />
                <span className="truncate">
                  {resolvedRegion ? resolveText(resolvedRegion.name, locale) : copy.story.backToRegion}
                </span>
              </Link>
            )}

            <Link
              href={backToMapHref}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-[#9ec2be] transition-colors hover:text-[#ebd2a4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid="back-to-map-link"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {copy.story.backToMap}
                {resolvedMa ? ` (${resolvedMa} Ma)` : ''}
              </span>
            </Link>
          </div>

          {/* Single Responsive Chapter Jump Navigation (underline tabs mobile, left-rule rail desktop) */}
          {story && story.chapters.length > 1 && (
            <nav
              aria-label={copy.story.navigation.jumpToChapterAria}
              className="mt-1 flex items-center gap-2.5 overflow-x-auto border-b border-[#275653]/50 pb-1 lg:mt-6 lg:flex-col lg:items-stretch lg:gap-0.5 lg:overflow-visible lg:border-t lg:border-b-0 lg:border-[#275653]/45 lg:pt-5 lg:pb-0"
              data-testid="story-chapter-jump-nav"
            >
              <p className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-[#9ec2be] lg:mb-2 lg:block lg:pl-3">
                {story.chapters.length} {copy.story.chaptersCountSuffix}
              </p>
              {story.chapters.map((chapter, idx) => {
                const isActive = activeChapterId === chapter.id;
                return (
                  <a
                    key={chapter.id}
                    href={`#chapter-${chapter.id}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => setActiveChapterId(chapter.id)}
                    className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 border-b-2 text-[11px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:gap-2 sm:text-xs lg:justify-start lg:border-b-0 lg:border-l-2 lg:pl-3 ${
                      isActive
                        ? 'border-[#B58C4F] font-semibold text-[#ebd2a4]'
                        : 'border-transparent text-[#b8d4d1] hover:text-[#F5F1E9]'
                    }`}
                  >
                    <span className="tabular-nums text-[11px] opacity-80">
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
                className="inline-flex min-h-11 shrink-0 items-center gap-1 border-b-2 border-transparent text-[11px] font-medium text-[#d2b27b] transition-colors hover:text-[#ebd2a4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:gap-1.5 sm:text-xs lg:mt-3 lg:border-t lg:border-b-0 lg:border-[#275653]/40 lg:pt-3 lg:pl-3"
              >
                <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">{copy.story.navigation.jumpToFossils}</span>
              </Link>
            </nav>
          )}
        </aside>

        {/* Continuous Warm Paper Museum Folio */}
        <main className="min-w-0">
          <div
            className="overflow-hidden rounded-3xl border border-[#275653]/65 bg-[#F5F1E9] text-[#182E2C] shadow-2xl"
            data-testid="story-warm-paper-surface"
          >
            {/* Hero Image */}
            <div
              className={`relative w-full overflow-hidden bg-[#061415] ${
                heroMedia ? 'aspect-video max-h-[380px] sm:max-h-[440px]' : 'min-h-24'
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
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08181a]/65 via-transparent to-transparent"
              />
              <div className="absolute top-3 left-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#08181a]/78 px-3 py-1 text-xs font-medium text-[#F5F1E9] backdrop-blur-sm">
                  <span>{resolveText(copy.diets[species.dietCategory], locale)}</span>
                  <span aria-hidden="true" className="text-[#B58C4F]">·</span>
                  <span className="tabular-nums text-[#ebd2a4]">
                    {species.ageRangeMa[0]}–{species.ageRangeMa[1]} Ma
                  </span>
                </span>
              </div>
              {silhouetteMedia && (
                <div
                  className="absolute right-3 bottom-3 rounded-lg bg-[#08181a]/65 px-2 py-1 backdrop-blur-sm"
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

            {/* Hero Editorial Intro */}
            <header className="px-5 pt-6 pb-8 sm:px-10 sm:pt-8 sm:pb-10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#275653]">
                  {resolveText(species.cladeLabel, locale)}
                </p>
                {!story && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <EvidenceBadge level={species.scientificEvaluation.status} locale={locale} />
                    <VerificationBadge
                      state={species.scientificEvaluation.verificationState}
                      locale={locale}
                    />
                  </div>
                )}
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
                  <p className="font-display mt-1.5 text-xl font-medium text-[#275653] sm:text-2xl">
                    {resolveText(story.subtitle, locale)}
                  </p>

                  {species.wowFact && (
                    <p
                      className="mt-5 max-w-[65ch] border-l-2 border-[#B58C4F] pl-4 text-base font-medium leading-relaxed text-[#113536] sm:text-lg"
                      data-testid="story-wow-fact"
                    >
                      {resolveText(species.wowFact, locale)}
                    </p>
                  )}

                  {species.quickStats && species.quickStats.length > 0 && (
                    <dl
                      className="mt-7 grid grid-cols-1 gap-4 border-y border-[#275653]/18 py-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[#275653]/18"
                      data-testid="story-quick-stats"
                    >
                      {species.quickStats.map((stat, idx) => (
                        <div
                          key={idx}
                          className={idx === 0 ? 'sm:pr-6' : 'sm:px-6'}
                        >
                          <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#275653]">
                            {resolveText(stat.label, locale)}
                          </dt>
                          <dd className="font-display mt-1 text-2xl font-semibold text-[#113536]">
                            {resolveText(stat.value, locale)}
                          </dd>
                          {stat.analogy && (
                            <p className="mt-0.5 text-xs leading-snug text-[#275653]">
                              {resolveText(stat.analogy, locale)}
                            </p>
                          )}
                        </div>
                      ))}
                    </dl>
                  )}

                  {/* Crisp Overview paired horizontally with Hero Visual Widget on desktop */}
                  <div
                    className={`mt-6 ${
                      hasHeroWidgets
                        ? 'grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start lg:gap-10'
                        : ''
                    }`}
                  >
                    <p className="max-w-[62ch] text-base leading-relaxed text-[#182E2C]">
                      {resolveText(story.overview, locale)}
                    </p>

                    {hasHeroWidgets && story.heroWidgets && (
                      <div
                        aria-label={copy.story.navigation.bonusFactsHeading}
                        className="space-y-5"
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
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <p className="mt-3 max-w-3xl text-lg leading-relaxed text-[#182E2C]">
                    {resolveText(species.hook, locale)}
                  </p>

                  <div
                    className="mt-5 flex items-start gap-3 border-l-2 border-[#B58C4F] bg-[#ebe4d4]/60 px-4 py-3 text-sm"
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

                  <dl className="mt-6 grid grid-cols-1 gap-5 border-t border-[#275653]/18 pt-5 text-sm sm:grid-cols-2">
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

              {/* Quiet media provenance & dossier evidence trigger */}
              <div className="mt-7 flex flex-col gap-3 border-t border-[#275653]/18 pt-4 sm:flex-row sm:items-center sm:justify-between">
                {heroMedia ? (
                  <ProvenanceTag
                    legalRights={heroMedia.legalRights}
                    scientificEvaluation={heroMedia.scientificEvaluation}
                    isConceptIllustration={heroMedia.isConceptIllustration}
                    compact={true}
                    locale={locale}
                  />
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => setDrawerTarget({ kind: 'dossier' })}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[#275653]/45 px-4 text-xs font-semibold text-[#113536] transition-colors hover:border-[#B58C4F] hover:bg-[#113536] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  data-testid="species-evidence-btn"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#9c7435]" aria-hidden="true" />
                  <span>{copy.story.dossierEvidenceButton}</span>
                </button>
              </div>
            </header>

            {/* Continuous Editorial Chapters separated by calm hairlines */}
            {story && story.chapters.length > 0 && (
              <section aria-label={copy.story.chaptersAriaLabel}>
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
          </div>

          {/* Guided Next Steps Bridge on Dark Teal Desk */}
          {story && (
            <section
              className="mt-10 px-1 text-[#F5F1E9]"
              data-testid="story-explore-next"
            >
              <h2 className="font-display text-2xl font-semibold text-[#ebd2a4]">
                {copy.story.navigation.nextHeading}
              </h2>
              <p className="mt-1 text-sm text-[#a9cac6]">{copy.story.navigation.nextSubtitle}</p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Link
                  href={fossilRecordHref}
                  className="flex min-h-11 flex-col justify-between gap-2 rounded-2xl border border-[#B58C4F]/65 bg-[#113536]/60 p-4 transition-colors hover:bg-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  data-testid="story-next-fossil-record"
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold text-[#F5F1E9]">
                    <span>{copy.story.navigation.exploreFossilRecord}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#ebd2a4]" aria-hidden="true" />
                  </span>
                  <span className="text-xs text-[#d2e7e4]">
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
                      className="flex min-h-11 flex-col justify-between gap-2 rounded-2xl border border-[#275653]/80 bg-[#0d2829]/75 p-4 transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                    >
                      <span className="flex items-center justify-between gap-2 text-sm font-semibold italic text-[#F5F1E9]">
                        <span>{linkedSpecies.binomialName}</span>
                        <ArrowUpRight className="h-4 w-4 text-[#d2b27b]" aria-hidden="true" />
                      </span>
                      <span className="line-clamp-2 text-xs text-[#a9cac6]">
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
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#275653]/70 bg-[#0d2829]/80 px-4 py-3 text-xs text-[#b8d4d1]">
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
      </div>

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
