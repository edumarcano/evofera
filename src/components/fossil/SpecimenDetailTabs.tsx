'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { locationFor, specimenPresentation } from '@/content/specimen-presentation';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';
import type { FossilSpecimenRecord, SpeciesCollectionSummary } from '@/lib/schemas/science';
import type { ContentRegistry } from '@/content/registry';
import { storyHref } from '@/lib/state/destinations';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { CitationList } from '@/components/ui/CitationList';
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';

export type SpecimenTabId = 'found' | 'reconstructed' | 'reveals' | 'sources';

const TAB_ORDER: SpecimenTabId[] = ['found', 'reconstructed', 'reveals', 'sources'];

export function SpecimenDetailTabs({
  specimen,
  species,
  colocatedSpecimens = [],
  onSelectSpecimen,
  registry,
  originRegion,
  locale = 'en',
}: {
  specimen: FossilSpecimenRecord;
  species?: SpeciesCollectionSummary;
  colocatedSpecimens?: FossilSpecimenRecord[];
  onSelectSpecimen?: (specimenId: string) => void;
  registry?: ContentRegistry;
  originRegion?: string;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const [activeTab, setActiveTab] = useState<SpecimenTabId>('found');
  const tabRefs = useRef<Record<SpecimenTabId, HTMLButtonElement | null>>({
    found: null,
    reconstructed: null,
    reveals: null,
    sources: null,
  });

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    else if (e.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_ORDER.length - 1;

    if (nextIndex === null) return;
    e.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const speciesStoryHref = storyHref(specimen.speciesSlug, { region: originRegion, locale, registry });

  const location = locationFor(specimen);
  const labels = specimenPresentation(specimen, locale);

  return (
    <section
      className="rounded-2xl border border-[#275653] bg-[#F5F1E9] p-4 text-[#182E2C] shadow-lg sm:p-5"
      data-testid="specimen-detail-sheet"
    >
      {/* Header */}
      <div className="border-b border-[#275653]/25 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#275653] italic">
            {species ? species.binomialName : specimen.speciesSlug}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <EvidenceBadge level={specimen.scientificEvaluation.status} locale={locale} />
            <VerificationBadge
              state={specimen.scientificEvaluation.verificationState}
              locale={locale}
            />
          </div>
        </div>

        <h2 className="font-display mt-1 text-2xl font-semibold text-[#113536]">
          {specimen.catalogNumber}
          {labels.title !== specimen.catalogNumber && ` · ${labels.title}`}
        </h2>

        <p className="mt-1 text-xs text-[#275653]">
          {labels.formation} · {resolveText(specimen.localityLabel, locale)} (
          {specimen.ageRangeMa[0]}–{specimen.ageRangeMa[1]} Ma)
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[#B58C4F]/65 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#113536]"
            data-testid="specimen-precision-badge"
            data-locality-precision={location.kind === 'reference' ? location.precision : location.kind}
          >
            {location.kind === 'reference' && <MapPin className="h-3 w-3 text-[#B58C4F]" aria-hidden="true" />}
            <span>{labels.status}</span>
          </span>
        </div>

        {/* Co-located Specimen Switcher */}
        {colocatedSpecimens.length > 1 && onSelectSpecimen && (
          <div
            className="mt-3 rounded-xl border border-[#B58C4F]/50 bg-white/75 p-3 text-xs"
            data-testid="colocated-specimens-bar"
          >
            <p className="font-semibold text-[#113536]">
              {copy.fossilRecord.colocatedHeading}
            </p>
            <p className="mt-0.5 text-[11px] text-[#275653]">
              {copy.fossilRecord.colocatedNotice}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {colocatedSpecimens.map((item) => {
                const isActive = item.id === specimen.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSpecimen(item.id)}
                    aria-pressed={isActive}
                    className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                      isActive
                        ? 'border-[#B58C4F] bg-[#113536] text-[#F5F1E9]'
                        : 'border-[#275653]/40 bg-[#F5F1E9] text-[#113536] hover:border-[#B58C4F]'
                    }`}
                    data-testid={`select-colocated-${item.id}`}
                  >
                    {item.catalogNumber}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 4-Tab Bar */}
      <div
        role="tablist"
        aria-label={copy.fossilRecord.tabsAriaLabel}
        className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {TAB_ORDER.map((tabId, idx) => {
          const isSelected = activeTab === tabId;
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[tabId] = el;
              }}
              type="button"
              role="tab"
              id={`specimen-tab-${tabId}`}
              aria-selected={isSelected}
              aria-controls={`specimen-tabpanel-${tabId}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`flex min-h-11 items-center justify-center rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                isSelected
                  ? 'border-[#113536] bg-[#113536] text-[#F5F1E9]'
                  : 'border-[#275653]/30 bg-white/75 text-[#113536] hover:border-[#B58C4F]'
              }`}
              data-testid={`specimen-tab-${tabId}`}
            >
              {copy.fossilRecord.tabs[tabId]}
            </button>
          );
        })}
      </div>

      {/* Active Tab Panel */}
      <div
        role="tabpanel"
        id={`specimen-tabpanel-${activeTab}`}
        aria-labelledby={`specimen-tab-${activeTab}`}
        tabIndex={0}
        className="mt-4 rounded-xl border border-[#275653]/25 bg-white/80 p-4 text-sm leading-relaxed text-[#182E2C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
        data-testid={`specimen-tabpanel-${activeTab}`}
      >
        {activeTab === 'found' && (
          <div className="space-y-3">
            <p>{resolveText(specimen.preservedMaterial, locale)}</p>
            <dl className="grid grid-cols-1 gap-2 border-t border-[#275653]/15 pt-3 text-xs sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-[#113536]">
                  {copy.fossilRecord.fields.formation}
                </dt>
                <dd className="text-[#275653]">{labels.formation}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#113536]">
                  {copy.fossilRecord.fields.ageRange}
                </dt>
                <dd className="text-[#275653]">
                  {specimen.ageRangeMa[0]}–{specimen.ageRangeMa[1]} Ma
                </dd>
              </div>
            </dl>
          </div>
        )}

        {activeTab === 'reconstructed' && (
          <p>{resolveText(specimen.reconstructedNote, locale)}</p>
        )}

        {activeTab === 'reveals' && (
          <div className="space-y-4">
            <p>{resolveText(specimen.revealsNote, locale)}</p>
            <Link
              href={speciesStoryHref}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#113536] px-4 text-xs font-semibold text-[#F5F1E9] transition-colors hover:border-[#B58C4F] hover:bg-[#184849] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid={`specimen-story-link-${specimen.speciesSlug}`}
            >
              <span>
                {copy.fossilRecord.readSpeciesStoryCta}:{' '}
                <span className="italic">{species ? species.binomialName : specimen.speciesSlug}</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#d2b27b]" aria-hidden="true" />
            </Link>
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="space-y-3 text-xs">
            <dl className="space-y-1.5">
              <div>
                <dt className="inline font-semibold text-[#113536]">
                  {copy.fossilRecord.fields.repository}:{' '}
                </dt>
                <dd className="inline text-[#182E2C]">{labels.repository}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#113536]">
                  {copy.fossilRecord.fields.locality}:{' '}
                </dt>
                <dd className="inline text-[#182E2C]">
                  {resolveText(specimen.localityLabel, locale)}
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#113536]">
                  {copy.fossilRecord.fields.precision}:{' '}
                </dt>
                <dd className="inline text-[#182E2C]">{labels.status}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[#113536]">
                  {copy.fossilRecord.fields.coordinates}:{' '}
                </dt>
                <dd className="inline font-mono text-[#275653]">
                  {location.kind === 'reference'
                    ? location.coordinates.map((value) => value.toFixed(2)).join(', ')
                    : copy.fossilRecord.fields.coordinatesUnavailable}
                </dd>
              </div>
            </dl>
            {location.kind === 'withheld' && (
              <p className="leading-relaxed text-[#275653]">{copy.fossilRecord.fields.sourceMapNote}</p>
            )}

            <div className="border-t border-[#275653]/15 pt-2.5">
              <p className="leading-relaxed text-[#182E2C]">
                <strong className="font-semibold text-[#113536]">
                  {copy.story.drawer.evidenceBasisLabel}:{' '}
                </strong>
                {resolveText(specimen.scientificEvaluation.evidenceBasis, locale)}
              </p>
              {specimen.scientificEvaluation.notes && (
                <p className="mt-1.5 leading-relaxed text-[#275653]">
                  {resolveText(specimen.scientificEvaluation.notes, locale)}
                </p>
              )}
            </div>

            <div className="border-t border-[#275653]/15 pt-2.5">
              <CitationList
                citations={specimen.scientificEvaluation.citations}
                variant="paper"
                heading={copy.story.drawer.citationsHeading}
                locale={locale}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
