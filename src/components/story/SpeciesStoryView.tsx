'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, ArrowRight, ArrowUp, BookOpen, Sparkles } from 'lucide-react';
import type { SpeciesStoryRecord, StoryChapter } from '@/lib/schemas/science';
import { exhibitionHref, mapHref, resolveSection, resolveSpeciesContext, specimenHref, storyHref } from '@/lib/state/destinations';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getMediaById,
  getSpeciesBySlug,
  getStoryForSpecies,
  type ContentRegistry,
} from '@/content/registry';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { ReturnLink } from '@/components/layout/ReturnLink';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { MapSourcesButton, ProvenanceModal } from '@/components/map/ProvenanceModal';
import { EvidenceBadge, MediaOriginBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';
import { ProvenanceTag } from '@/components/ui/ProvenanceTag';
import { StoryChapterRenderer } from '@/components/story/StoryChapterRenderer';
import { EvidenceDrawer } from '@/components/story/EvidenceDrawer';
import { StoryWidgetRenderer } from '@/components/story/widgets/StoryWidgetRenderer';

function subscribeToFragment(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

function focusSection(id: string) {
  const heading = document.getElementById(`story-heading-${id}`);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start' });
}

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
  const router = useRouter();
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

  const context = resolveSpeciesContext(slug, originState.region, registry);

  const [provenanceOpen, setProvenanceOpen] = useState(false);
  const [drawerTarget, setDrawerTarget] = useState<DrawerTarget>(null);
  const hash = useSyncExternalStore(subscribeToFragment, () => window.location.hash, () => '');
  const query = resolveSection(story, originState.section);
  // The resolver also returns the opening chapter for missing or foreign IDs.
  const hasExplicitSection = originState.section && query?.chapter.id === originState.section;
  const legacyId = hasExplicitSection ? undefined : hash.match(/^#chapter-([a-z0-9-]+)$/)?.[1];
  const selected = legacyId ? resolveSection(story, legacyId) : query;
  const selectedId = selected?.chapter.id;
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    setDrawerTarget(null);
  }, [slug, selectedId]);

  useEffect(() => {
    if (selectedId && pendingFocus.current === selectedId) {
      pendingFocus.current = null;
      focusSection(selectedId);
    }
  }, [selectedId]);

  useEffect(() => {
    if (legacyId && legacyId === selectedId) {
      document.getElementById(`chapter-${legacyId}`)?.scrollIntoView();
    }
  }, [legacyId, selectedId]);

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

  if (!species || !context) {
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

  const { region: resolvedRegion, snapshot } = context;
  const resolvedRegionSlug = resolvedRegion.slug;
  const resolvedMa = snapshot.plateModelAgeMa;
  const target = { region: resolvedRegionSlug, locale, registry };
  const backToMapHref = mapHref(target);
  const backToRegionHref = exhibitionHref(resolvedRegionSlug, locale, registry);
  const fossilRecordHref = specimenHref({ ...target, species: species.slug });

  const activeChapter = drawerTarget?.kind === 'chapter' ? drawerTarget.chapter : undefined;
  const activeChapterMedia = activeChapter?.mediaId
    ? getMediaById(activeChapter.mediaId, registry)
    : undefined;

  const previous = story && selected ? story.chapters[selected.index - 1] : undefined;
  const next = story && selected ? story.chapters[selected.index + 1] : undefined;
  const nav = copy.story.navigation;
  const sectionHref = (section: string) => storyHref(slug, { ...target, section });
  const compact = story && (story.chapters.length > 6 || story.chapters.some(
    chapter => resolveText(chapter.shortTitle ?? chapter.title, locale).length > 36
  ));

  function jump(id: string) {
    pendingFocus.current = id === selectedId ? null : id;
    if (id === selectedId) focusSection(id);
    router.replace(sectionHref(id), { scroll: false });
  }

  function showOverview() {
    const opening = document.getElementById('story-opening');
    opening?.focus({ preventScroll: true });
    opening?.scrollIntoView();
  }

  const hasHeroWidgets = Boolean(story?.heroWidgets && story.heroWidgets.length > 0);

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#08181a] text-[#F5F1E9]">
      <SiteHeader locale={locale} />

      <div className="mx-auto max-w-[1100px] px-3 pt-[var(--header-height)] pb-16 sm:px-6">
        <div
          className="flex flex-wrap items-center gap-x-4"
          data-testid="story-breadcrumbs"
        >
          <ReturnLink
            locale={locale}
            registry={registry}
            destinations={[
              {
                href: backToRegionHref,
                label: resolveText(resolvedRegion.name, locale),
                testId: 'back-to-region-link',
              },
              {
                href: backToMapHref,
                label: `${copy.story.backToMap} (${resolvedMa} Ma)`,
                testId: 'back-to-map-link',
              },
            ]}
          />
        </div>

        <main>
          <div
            className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#275653]/65 bg-[#F5F1E9] text-[#182E2C] shadow-2xl"
            data-testid="story-warm-paper-surface"
          >
            <header
              id="story-opening"
              tabIndex={-1}
              className={`grid items-center bg-[#103232] text-[#fff9ef] ${heroMedia ? 'md:grid-cols-[46%_1fr]' : ''}`}
            >
              {heroMedia && (
                <figure className="bg-[#061415]">
                  <img
                    src={heroMedia.src}
                    alt={resolveText(heroMedia.alt, locale)}
                    className="h-[min(46vw,190px)] w-full object-contain md:h-[280px]"
                  />
                  <figcaption className="flex items-center justify-between gap-2 px-3 py-1">
                    <MediaOriginBadge asset={heroMedia} locale={locale} />
                    {silhouetteMedia && (
                      <img
                        src={silhouetteMedia.src}
                        alt={resolveText(silhouetteMedia.alt, locale)}
                        title={resolveText(silhouetteMedia.legalRights.attributionText, locale)}
                        className="h-5 max-w-20 object-contain brightness-0 invert"
                      />
                    )}
                  </figcaption>
                </figure>
              )}
              <div className="min-w-0 px-4 py-3 md:p-6">
                <p className="text-xs font-semibold text-[#f6ce91]">
                  {resolveText(copy.diets[species.dietCategory], locale)} · {species.ageRangeMa[0]}–{species.ageRangeMa[1]} Ma
                </p>
                <h1 className="font-display my-2 text-[30px] leading-tight font-semibold italic [overflow-wrap:anywhere] lg:text-[44px]">
                  {species.binomialName}
                </h1>
                <p className="text-sm leading-snug text-[#d8e8dd] sm:text-base" data-testid="story-wow-fact">
                  {resolveText(species.wowFact ?? species.hook, locale)}
                </p>
              </div>
            </header>

            {species.quickStats && species.quickStats.length > 0 && (
              <dl
                className="order-1 grid gap-3 border-y border-[#275653]/18 px-5 py-4 sm:grid-cols-3 sm:divide-x sm:divide-[#275653]/18 lg:order-none lg:px-10"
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
                    <dd className="font-display mt-1 text-xl font-semibold text-[#113536]">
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

            {story && selected && (
              <>
                <nav
                  aria-label={nav.jumpToChapterAria}
                  className="mx-3 border-b border-[#275653]/20 sm:mx-8"
                  data-testid="story-chapter-jump-nav"
                >
                  <div className={compact ? 'hidden' : 'hidden gap-2 lg:flex'}>
                    {story.chapters.map((chapter, index) => (
                      <a
                        key={chapter.id}
                        data-journey-replace
                        href={sectionHref(chapter.id)}
                        data-testid={`story-section-${chapter.id}`}
                        aria-current={selectedId === chapter.id ? 'step' : undefined}
                        onClick={(event) => {
                          if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
                              event.ctrlKey || event.shiftKey || event.altKey) return;
                          event.preventDefault();
                          jump(chapter.id);
                        }}
                        className="min-h-11 min-w-0 flex-1 border-b-[3px] border-transparent px-2 py-3 text-sm font-semibold text-[#375857] [overflow-wrap:anywhere] hover:bg-[#e8e6db] aria-[current=step]:border-[#a76a29] aria-[current=step]:text-[#844712]"
                      >
                        <span className="block text-xs text-[#826240]">{String(index + 1).padStart(2, '0')}</span>
                        {resolveText(chapter.shortTitle ?? chapter.title, locale)}
                      </a>
                    ))}
                  </div>
                  <div className={`flex items-center gap-1 py-2 ${compact ? '' : 'lg:hidden'}`}>
                    <button
                      type="button"
                      aria-label={nav.previousSection}
                      disabled={!previous}
                      onClick={() => previous && jump(previous.id)}
                      className="grid size-11 place-items-center disabled:opacity-40"
                    >
                      <ArrowLeft aria-hidden="true" size={19} />
                    </button>
                    <select
                      aria-label={nav.jumpToChapterAria}
                      data-testid="story-section-select"
                      value={selectedId}
                      onChange={event => jump(event.target.value)}
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-[#275653]/40 bg-[#fff9ef] px-2 text-sm font-semibold"
                    >
                      {story.chapters.map((chapter, index) => (
                        <option key={chapter.id} value={chapter.id}>
                          {index + 1} / {story.chapters.length} · {resolveText(chapter.shortTitle ?? chapter.title, locale)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label={nav.nextSection}
                      disabled={!next}
                      onClick={() => next && jump(next.id)}
                      className="grid size-11 place-items-center disabled:opacity-40"
                    >
                      <ArrowRight aria-hidden="true" size={19} />
                    </button>
                  </div>
                </nav>
                <section aria-label={copy.story.chaptersAriaLabel}>
                  <StoryChapterRenderer
                    key={`${slug}:${selected.chapter.id}`}
                    chapter={selected.chapter}
                    chapterIndex={selected.index}
                    locale={locale}
                    originRegion={resolvedRegionSlug}
                    registry={registry}
                    silhouetteMedia={silhouetteMedia}
                    onInspectEvidence={chapter => setDrawerTarget({ kind: 'chapter', chapter })}
                  />
                  <div className="flex items-center justify-between gap-3 px-5 pb-6 sm:px-10">
                    <button
                      type="button"
                      onClick={() => previous ? jump(previous.id) : showOverview()}
                      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
                    >
                      {previous ? <ArrowLeft size={16} aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}
                      {previous ? nav.previous : nav.overview}
                    </button>
                    {(previous || next) && (
                      <button
                        type="button"
                        onClick={() => next ? jump(next.id) : showOverview()}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#113536] px-4 py-2 text-sm font-semibold text-[#fff9ef]"
                      >
                        {next ? resolveText(next.shortTitle ?? next.title, locale) : nav.overview}
                        {next ? <ArrowRight size={16} aria-hidden="true" /> : <ArrowUp size={16} aria-hidden="true" />}
                      </button>
                    )}
                  </div>
                </section>
              </>
            )}

            <section className="order-2 border-t border-[#275653]/20 px-5 py-6 sm:px-10">
              <h2 className="font-display text-2xl font-semibold">{copy.story.overviewHeading}</h2>
              <p className="mt-2 text-sm font-semibold text-[#275653]">
                {resolveText(species.cladeLabel, locale)}
                {species.commonLabel && <> · {resolveText(species.commonLabel, locale)}</>}
              </p>
              <div className="mt-2 space-y-1 text-sm text-[#275653]">
                <p>
                  {copy.regionPreview.fossilWindowLabel}: {resolveText(resolvedRegion.fossilWindowLabel, locale)}
                </p>
                <p>
                  {copy.regionPreview.mapModelLabel}: {resolveText(resolvedRegion.mapReconstructionLabel, locale)}
                  {' · '}{resolveText(snapshot.eraLabel, locale)}
                </p>
              </div>

              {story ? (
                <>
                  <p className="font-display mt-1.5 text-xl font-medium text-[#275653] sm:text-2xl">
                    {resolveText(story.subtitle, locale)}
                  </p>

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
                  <div className="mt-4 flex flex-wrap gap-2">
                    <EvidenceBadge level={species.scientificEvaluation.status} locale={locale} />
                    <VerificationBadge state={species.scientificEvaluation.verificationState} locale={locale} />
                  </div>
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
                    asset={heroMedia}
                    originPlacement="image"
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
            </section>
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
                  const href = storyHref(linkedSlug, target);
                  return (
                    <Link
                      key={linkedSlug}
                      data-testid={`related-story-${linkedSlug}`}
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

          <div className="mt-6">
            <MapSourcesButton locale={locale} snapshot={snapshot} onOpen={() => setProvenanceOpen(true)} />
          </div>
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
        summary={drawerTarget?.kind === 'dossier' ? species : undefined}
        media={activeChapterMedia ?? heroMedia}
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
