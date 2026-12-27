'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, BookOpen, ExternalLink, Layers, ShieldCheck } from 'lucide-react';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getSnapshotByMa,
  type ContentRegistry,
} from '@/content/registry';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { SiteHeader, type NavLinkItem } from '@/components/layout/SiteHeader';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';
import {
  ConceptIllustrationBadge,
  EvidenceBadge,
  VerificationBadge,
} from '@/components/ui/EvidenceBadge';
import { CitationList } from '@/components/ui/CitationList';

export function AboutDirectoryView({
  registry = CONTENT_REGISTRY,
}: {
  registry?: ContentRegistry;
}) {
  const searchParams = useSearchParams();
  const originState = useMemo(() => parseExploreState(searchParams), [searchParams]);
  const locale = originState.locale ?? 'en';
  const copy = getUiCopy(locale);

  const snapshot = useMemo(
    () =>
      (originState.ma ? getSnapshotByMa(originState.ma, registry) : undefined) ??
      registry.snapshots[0],
    [originState.ma, registry]
  );

  const [provenanceOpen, setProvenanceOpen] = useState(false);

  const backToMapHref = buildExploreUrl('/', {
    ma: originState.ma ?? snapshot.plateModelAgeMa,
    region: originState.region,
    locale,
  });

  const primaryRegionSlug = originState.region ?? registry.regions[0]?.slug;
  const primarySpeciesSlug = registry.speciesSummaries[0]?.slug;

  const navLinks: NavLinkItem[] = [
    {
      id: 'explore',
      label: copy.nav.explore,
      href: backToMapHref,
    },
    ...(primaryRegionSlug
      ? [
          {
            id: 'ecosystems' as const,
            label: copy.nav.ecosystems,
            href: buildExploreUrl(
              `/ecosystems/${primaryRegionSlug}`,
              { ma: originState.ma ?? snapshot.plateModelAgeMa, region: primaryRegionSlug, locale },
              { asOriginContext: true }
            ),
          },
        ]
      : []),
    ...(primarySpeciesSlug
      ? [
          {
            id: 'species' as const,
            label: copy.nav.species,
            href: buildExploreUrl(
              `/species/${primarySpeciesSlug}`,
              { ma: originState.ma ?? snapshot.plateModelAgeMa, region: primaryRegionSlug, locale },
              { asOriginContext: true }
            ),
          },
        ]
      : []),
    {
      id: 'fossil-record',
      label: copy.nav.fossilRecord,
      href: buildExploreUrl(
        '/fossil-record',
        { ma: originState.ma ?? snapshot.plateModelAgeMa, region: primaryRegionSlug, locale },
        { asOriginContext: true }
      ),
    },
    {
      id: 'about',
      label: copy.nav.about,
      href: buildExploreUrl('/about', { ma: originState.ma, region: originState.region, locale }),
      active: true,
    },
  ];

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#08181a] text-[#F5F1E9]">
      <SiteHeader
        locale={locale}
        eraBadge={copy.about.shortBadge}
        navLinks={navLinks}
        onOpenSources={() => setProvenanceOpen(true)}
        sourcesLabel={copy.controls.openProvenance}
        originMa={originState.ma ?? snapshot.plateModelAgeMa}
        originRegion={originState.region ?? primaryRegionSlug}
      />

      <main className="mx-auto max-w-5xl px-4 pt-32 pb-16 sm:px-6 md:pt-24">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backToMapHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#275653] bg-[#0d2829] px-4 text-xs font-medium text-[#ebd2a4] transition-colors hover:border-[#B58C4F] hover:text-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="back-to-map-link"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{copy.about.backToMap}</span>
          </Link>
        </div>

        {/* Hero Warm Paper Integrity Banner */}
        <section
          className="rounded-3xl border border-[#275653] bg-[#F5F1E9] p-6 text-[#182E2C] shadow-2xl sm:p-8"
          data-testid="about-provenance-directory"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#275653]">
            {copy.about.eyebrow}
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold text-[#113536] sm:text-5xl">
            {copy.about.title}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#182E2C]">
            {copy.about.intro}
          </p>

          <h2 className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <ShieldCheck className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            <span>{copy.about.principlesHeading}</span>
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
            {copy.about.principles.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl border border-[#275653]/25 bg-white/80 p-4 text-xs"
              >
                <h3 className="font-display text-lg font-semibold text-[#113536]">{p.title}</h3>
                <p className="mt-1.5 leading-relaxed text-[#182E2C]">{p.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* PALEOMAP Snapshots & Datasets */}
        <section
          aria-label={copy.about.snapshotsHeading}
          className="mt-8 rounded-3xl border border-[#275653] bg-[#F5F1E9] p-6 text-[#182E2C] shadow-xl sm:p-8"
          data-testid="about-snapshots-section"
        >
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <Layers className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            <span>
              {copy.about.snapshotsHeading} ({registry.snapshots.length})
            </span>
          </h2>
          <div className="mt-4 space-y-4">
            {registry.snapshots.map((snap) => (
              <article
                key={snap.id}
                className="rounded-2xl border border-[#275653]/25 bg-white/80 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#113536]">
                    {resolveText(snap.title, locale)}
                  </h3>
                  <Link
                    href={buildExploreUrl('/', { ma: snap.plateModelAgeMa, locale })}
                    className="inline-flex min-h-11 items-center rounded-full border border-[#275653] bg-[#113536] px-3.5 text-xs font-semibold text-[#F5F1E9] hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  >
                    {copy.about.openMapPrefix} {snap.plateModelAgeMa} {copy.about.openMapSuffix}
                  </Link>
                </div>
                <p className="mt-1 text-[#275653]">
                  {resolveText(snap.stratigraphicAgeNote, locale)}
                </p>
                <div className="mt-3 space-y-2">
                  {snap.datasets.map((ds) => (
                    <div
                      key={ds.id}
                      className="rounded-xl border border-[#275653]/18 bg-[#F5F1E9]/65 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#113536]">
                          {resolveText(ds.title, locale)}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <EvidenceBadge level={ds.scientificEvaluation.status} locale={locale} />
                          <VerificationBadge
                            state={ds.scientificEvaluation.verificationState}
                            locale={locale}
                          />
                          <a
                            href={ds.legalRights.licenseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                          >
                            <span>{ds.legalRights.license}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                      <p className="mt-1 text-[#275653]">{ds.citation}</p>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Media Assets Provenance */}
        <section
          aria-label={copy.about.mediaHeading}
          className="mt-8 rounded-3xl border border-[#275653] bg-[#F5F1E9] p-6 text-[#182E2C] shadow-xl sm:p-8"
          data-testid="about-media-section"
        >
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <BookOpen className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            <span>
              {copy.about.mediaHeading} ({registry.mediaAssets.length})
            </span>
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {registry.mediaAssets.map((asset) => (
              <article
                key={asset.id}
                className="rounded-2xl border border-[#275653]/25 bg-white/80 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  {asset.isConceptIllustration && <ConceptIllustrationBadge locale={locale} />}
                  <EvidenceBadge level={asset.scientificEvaluation.status} locale={locale} />
                  <VerificationBadge
                    state={asset.scientificEvaluation.verificationState}
                    locale={locale}
                  />
                  <a
                    href={asset.legalRights.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  >
                    <span>{asset.legalRights.license}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
                <h3 className="mt-2 font-semibold text-[#113536]">{asset.id}</h3>
                <p className="mt-1 text-[#182E2C]">
                  {resolveText(asset.legalRights.attributionText, locale)}
                </p>
                {asset.scientificEvaluation.notes && (
                  <p className="mt-1.5 text-[#275653]">
                    {resolveText(asset.scientificEvaluation.notes, locale)}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Specimen Repositories */}
        <section
          aria-label={copy.about.specimensHeading}
          className="mt-8 rounded-3xl border border-[#275653] bg-[#F5F1E9] p-6 text-[#182E2C] shadow-xl sm:p-8"
          data-testid="about-specimens-section"
        >
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <ShieldCheck className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            <span>
              {copy.about.specimensHeading} ({registry.specimens.length})
            </span>
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {registry.specimens.map((spec) => (
              <article
                key={spec.id}
                className="rounded-2xl border border-[#275653]/25 bg-white/80 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-[#113536]">
                    {spec.catalogNumber}
                    {spec.nickname ? ` · "${spec.nickname}"` : ''}
                  </h3>
                  <VerificationBadge
                    state={spec.scientificEvaluation.verificationState}
                    locale={locale}
                  />
                </div>
                <p className="mt-1 text-[#275653]">
                  {spec.repository} · {spec.formation} · {resolveText(spec.localityLabel, locale)}
                </p>
                <div className="mt-2">
                  <CitationList
                    citations={spec.scientificEvaluation.citations}
                    variant="paper"
                    locale={locale}
                  />
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <ProvenanceModal
        open={provenanceOpen}
        onClose={() => setProvenanceOpen(false)}
        snapshot={snapshot}
        locale={locale}
      />
    </div>
  );
}
