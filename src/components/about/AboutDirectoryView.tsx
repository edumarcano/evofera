'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowDown, ArrowRight, Link2 } from 'lucide-react';
import { PaperFrame } from '@/components/layout/PaperFrame';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { MapSourcesButton, ProvenanceModal } from '@/components/map/ProvenanceModal';
import { CitationList } from '@/components/ui/CitationList';
import { EvidenceBadge, MediaOriginBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';
import { aboutCopy } from '@/content/locales/about';
import { getUiCopy, resolveText } from '@/content/locales/en';
import { CONTENT_REGISTRY, type ContentRegistry } from '@/content/registry';
import { specimenPresentation } from '@/content/specimen-presentation';
import type { LocaleCode, ScientificEvaluation } from '@/lib/schemas/science';
import { mapHref, resolveMapContext, specimenHref } from '@/lib/state/destinations';
import { parseExploreState } from '@/lib/state/explore-url';

const link = 'inline-flex min-h-11 min-w-11 items-center gap-2 font-medium text-[#175750] underline underline-offset-4';
const summary = 'cursor-pointer py-3 font-semibold leading-6 text-[#175750]';
const target = 'scroll-mt-[calc(var(--header-height)+1rem)]';

function Credit({ id, name, locale, children }: {
  id: string;
  name: string;
  locale: LocaleCode;
  children: ReactNode;
}) {
  return (
    <article id={id} tabIndex={-1} aria-label={name}
      className={`${target} border-t border-[#275653]/20 py-3 text-base leading-relaxed target:border-[#85480e]`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-display text-xl font-semibold">{name}</h4>
        <a href={`#${id}`} aria-label={`${aboutCopy[locale].permalink} · ${name}`}
          className={`${link} shrink-0 justify-center`}>
          <Link2 aria-hidden="true" size={18} />
        </a>
      </div>
      {children}
    </article>
  );
}

function Evaluation({ evaluation, locale }: {
  evaluation: ScientificEvaluation;
  locale: LocaleCode;
}) {
  return (
    <div className="mt-3 space-y-2 [&_ul]:text-sm [&_a]:min-w-11">
      <div className="flex flex-wrap gap-2">
        <EvidenceBadge level={evaluation.status} locale={locale} />
        <VerificationBadge state={evaluation.verificationState} locale={locale} />
      </div>
      <p>{resolveText(evaluation.evidenceBasis, locale)}</p>
      {evaluation.notes && <p>{resolveText(evaluation.notes, locale)}</p>}
      <CitationList citations={evaluation.citations} locale={locale} />
    </div>
  );
}

export function AboutDirectoryView({ registry = CONTENT_REGISTRY }: { registry?: ContentRegistry }) {
  const params = useSearchParams();
  const locale = parseExploreState(params).locale ?? 'en';
  const copy = aboutCopy[locale];
  const ui = getUiCopy(locale);
  const { snapshot, region } = resolveMapContext(params, registry);
  const [sourceSnapshot, setSourceSnapshot] = useState<typeof snapshot>();
  const back = mapHref({ ma: snapshot.plateModelAgeMa, region: region?.slug, locale, registry });
  const animals = [...registry.speciesSummaries].sort((a, b) => a.binomialName.localeCompare(b.binomialName));
  const example = registry.specimens.find(s => s.id === 'amnh-5895');

  // The static export can hydrate after the browser's first fragment lookup.
  useEffect(() => {
    function reveal() {
      const record = document.getElementById(window.location.hash.slice(1));
      if (!record?.closest('#about')) return;
      const group = record.closest('details');
      if (group) group.open = true;
      record.focus({ preventScroll: true });
      record.scrollIntoView?.({ block: 'start' });
    }
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [locale]);

  return (
    <>
      <SiteHeader locale={locale} />
      <PaperFrame>
        <div id="about" className="mx-auto max-w-3xl" data-testid="about-provenance-directory">
          <div className="mb-5 flex flex-wrap justify-between gap-x-4 text-sm">
            <Link href={back} className={link} data-testid="back-to-map-link">
              <ArrowLeft size={16} aria-hidden="true" />{ui.about.backToMap}
            </Link>
            <a href="#credits" className={link}>{copy.credits}<ArrowDown size={16} aria-hidden="true" /></a>
          </div>
          <p className="text-sm font-semibold text-[#85480e]">{copy.eyebrow}</p>
          <h1 className="font-display mt-2 text-4xl font-semibold sm:text-5xl">{copy.title}</h1>
          <p className="my-4 text-lg leading-relaxed sm:text-xl">{copy.intro}</p>
          {example && (
            <>
              <p className="leading-relaxed">{copy.example}</p>
              <Link className={`${link} my-2`} href={specimenHref({ specimen: example.id, locale, registry })}>
                {copy.explore}<ArrowRight className="shrink-0" size={16} aria-hidden="true" />
              </Link>
            </>
          )}
          {[[copy.evidence, copy.observation], [copy.dates, copy.maps], [copy.images, copy.art]].map(([title, body]) => (
            <details key={title} className="border-t border-[#275653]/20">
              <summary className={summary}>{title}</summary>
              <p className="pb-4 leading-relaxed">{body}</p>
            </details>
          ))}

          <h2 id="credits" tabIndex={-1} className={`${target} font-display mt-8 text-3xl font-semibold`}>
            {ui.about.title}
          </h2>
          <section data-testid="about-snapshots-section" aria-label={copy.mapCredits}>
            <h3 className="mt-6 mb-2 text-lg font-semibold">{copy.mapCredits} ({registry.snapshots.length})</h3>
            {registry.snapshots.map(snap => (
              <details key={snap.id} className="border-t border-[#275653]/20">
                <summary className={summary}>{snap.plateModelAgeMa} Ma · {resolveText(snap.eraLabel, locale)}</summary>
                <Credit id={`map-${snap.id}`} name={resolveText(snap.title, locale)} locale={locale}>
                  <p>{resolveText(snap.stratigraphicAgeNote, locale)}</p>
                  <p>{resolveText(snap.intendedCollectionWindow, locale)}</p>
                  <ul className="my-3 list-disc pl-5">
                    {snap.limitations.map((note, i) => <li key={i}>{resolveText(note, locale)}</li>)}
                  </ul>
                  <div className="flex flex-wrap gap-4">
                    <MapSourcesButton locale={locale} snapshot={snap} onOpen={() => setSourceSnapshot(snap)} />
                    <Link data-testid={`about-map-${snap.id}`} className={link} href={mapHref({ ma: snap.plateModelAgeMa, locale, registry })}>
                      {ui.about.openMapPrefix} {snap.plateModelAgeMa} {ui.about.openMapSuffix}
                    </Link>
                  </div>
                </Credit>
                {snap.datasets.map(ds => (
                  <Credit key={ds.id} id={`dataset-${snap.id}-${ds.id}`} name={resolveText(ds.title, locale)} locale={locale}>
                    <p>{ds.citation}</p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <a className={link} href={ds.sourceUrl}>{ui.story.drawer.sourceRecordLabel}</a>
                      <a className={link} href={ds.legalRights.licenseUrl}>{ds.legalRights.license}</a>
                      <EvidenceBadge level={ds.scientificEvaluation.status} locale={locale} />
                      <VerificationBadge state={ds.scientificEvaluation.verificationState} locale={locale} />
                    </div>
                    <p>{resolveText(ds.scientificEvaluation.notes, locale)}</p>
                  </Credit>
                ))}
              </details>
            ))}
          </section>
          <section data-testid="about-media-section" aria-label={copy.artCredits}>
            <h3 className="mt-6 mb-2 text-lg font-semibold">{copy.artCredits} ({registry.mediaAssets.length})</h3>
            {animals.map(animal => {
              const assets = registry.mediaAssets.filter(a => a.id === animal.heroMediaId || a.id === animal.silhouetteMediaId);
              if (!assets.length) return null;
              return (
                <details key={animal.slug} className="border-t border-[#275653]/20">
                  <summary className={summary}><i>{animal.binomialName}</i></summary>
                  {assets.map(asset => (
                    <Credit key={asset.id} id={`media-${asset.id}`} name={resolveText(asset.alt, locale)} locale={locale}>
                      <div className="my-2 flex flex-wrap items-center gap-4">
                        <img src={asset.src} alt={resolveText(asset.alt, locale)} className="h-24 w-36 object-contain" />
                        <MediaOriginBadge asset={asset} locale={locale} />
                      </div>
                      <p>{resolveText(asset.legalRights.attributionText, locale)}</p>
                      {asset.legalRights.rightsNotes && <p>{resolveText(asset.legalRights.rightsNotes, locale)}</p>}
                      <div className="flex flex-wrap gap-x-4">
                        <a className={link} href={asset.src}>{copy.file}</a>
                        <a className={link} href={asset.legalRights.sourceUrl}>{ui.story.drawer.sourceRecordLabel}</a>
                        <a className={link} href={asset.legalRights.licenseUrl}>{asset.legalRights.license}</a>
                      </div>
                      <Evaluation evaluation={asset.scientificEvaluation} locale={locale} />
                    </Credit>
                  ))}
                </details>
              );
            })}
          </section>
          <section data-testid="about-specimens-section" aria-label={copy.fossils}>
            <h3 className="mt-6 mb-2 text-lg font-semibold">{copy.fossils} ({registry.specimens.length})</h3>
            {animals.map(animal => {
              const specimens = registry.specimens.filter(s => s.speciesSlug === animal.slug);
              if (!specimens.length) return null;
              return (
                <details key={animal.slug} className="border-t border-[#275653]/20">
                  <summary className={summary}>
                    <i>{animal.binomialName}</i> · {specimens.map(s => s.catalogNumber).join(', ')}
                  </summary>
                  {specimens.map(spec => {
                    const display = specimenPresentation(spec, locale);
                    return (
                      <Credit key={spec.id} id={`specimen-${spec.id}`} name={`${spec.catalogNumber} · ${display.title}`} locale={locale}>
                        <p>{display.repository} · {display.formation} · {display.status}</p>
                        <Link data-testid={`about-record-${spec.id}`} className={link} href={specimenHref({ specimen: spec.id, locale, registry })}>
                          {copy.record} · {spec.catalogNumber}
                        </Link>
                        <p>{resolveText(spec.preservedMaterial, locale)}</p>
                        <p>{resolveText(spec.reconstructedNote, locale)}</p>
                        <Evaluation evaluation={spec.scientificEvaluation} locale={locale} />
                      </Credit>
                    );
                  })}
                </details>
              );
            })}
          </section>
        </div>
      </PaperFrame>
      <ProvenanceModal
        open={Boolean(sourceSnapshot)}
        onClose={() => setSourceSnapshot(undefined)}
        snapshot={sourceSnapshot ?? snapshot}
        locale={locale}
      />
    </>
  );
}
