'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { locationFor, specimenPresentation } from '@/content/specimen-presentation';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';
import type { FossilSpecimenRecord, SpeciesCollectionSummary } from '@/lib/schemas/science';
import type { ContentRegistry } from '@/content/registry';
import { specimenStoryHref } from '@/lib/state/destinations';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { CitationList } from '@/components/ui/CitationList';
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';

export type SpecimenTabId = 'found' | 'reconstructed' | 'reveals' | 'sources';

const TAB_ORDER: SpecimenTabId[] = ['found', 'reconstructed', 'reveals', 'sources'];

export function SpecimenDetailTabs({
  specimen,
  activeTab,
  onTabChange,
  species,
  colocatedSpecimens = [],
  onSelectSpecimen,
  registry,
  originRegion,
  locale = 'en',
}: {
  specimen: FossilSpecimenRecord;
  activeTab: SpecimenTabId;
  onTabChange: (tab: SpecimenTabId) => void;
  species?: SpeciesCollectionSummary;
  colocatedSpecimens?: FossilSpecimenRecord[];
  onSelectSpecimen?: (specimenId: string) => void;
  registry?: ContentRegistry;
  originRegion?: string;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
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
    onTabChange(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const speciesStoryHref = specimenStoryHref(specimen, { region: originRegion, locale, registry });

  const location = locationFor(specimen);
  const labels = specimenPresentation(specimen, locale);

  return (
    <section
      className="@container min-w-0 bg-[#F5F1E9] text-[#182E2C] [overflow-wrap:anywhere]"
      data-testid="specimen-detail-sheet"
    >
      {/* Header */}
      <div className="space-y-1">
        <p className="text-sm font-medium text-[#275653] italic">
          {species?.binomialName ?? specimen.speciesSlug}
        </p>

        <h2 className="font-display text-2xl leading-tight font-semibold @lg:text-3xl text-[#113536]">
          {specimen.catalogNumber}
          {labels.title !== specimen.catalogNumber && ` · ${labels.title}`}
        </h2>

        <p className="text-sm text-[#275653]">
          {labels.formation} · {resolveText(specimen.localityLabel, locale)} (
          {specimen.ageRangeMa[0]}–{specimen.ageRangeMa[1]} Ma)
        </p>

        <div className="flex items-center">
          <span
            className="inline-flex items-center gap-1.5 py-1 text-xs font-semibold text-[#113536]"
            data-testid="specimen-precision-badge"
            data-locality-precision={location.kind === 'reference' ? location.precision : location.kind}
          >
            {location.kind === 'reference' && <MapPin className="h-3 w-3 text-[#B58C4F]" aria-hidden="true" />}
            <span>{labels.status}</span>
          </span>
        </div>
      </div>

      {/* 4-Tab Bar */}
      <div
        role="tablist"
        aria-label={copy.fossilRecord.tabsAriaLabel}
        className="mt-3 grid grid-cols-2 gap-1 @min-[34rem]:grid-cols-4"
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
              onClick={() => onTabChange(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`flex min-h-11 min-w-11 items-center justify-center rounded-lg border px-1.5 py-1 text-center text-[13px] leading-tight font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113536] ${
                isSelected
                  ? 'border-[#113536] bg-[#113536] text-[#F5F1E9]'
                  : 'border-[#275653]/30 text-[#113536] hover:bg-[#275653]/10'
              }`}
              data-testid={`specimen-tab-${tabId}`}
            >
              {copy.fossilRecord.tabs[tabId]}
            </button>
          );
        })}
      </div>

      <TabPanel id="found" activeTab={activeTab}>
        <div className="space-y-3">
          <p>{resolveText(specimen.preservedMaterial, locale)}</p>
          <dl className="grid grid-cols-1 gap-2 border-t border-[#275653]/15 pt-3 text-sm @sm:grid-cols-2">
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
      </TabPanel>

      <TabPanel id="reconstructed" activeTab={activeTab}>
        <p>{resolveText(specimen.reconstructedNote, locale)}</p>
      </TabPanel>

      <TabPanel id="reveals" activeTab={activeTab}>
        <div className="space-y-4">
          <p>{resolveText(specimen.revealsNote, locale)}</p>
          <Link
            href={speciesStoryHref}
            className="inline-flex min-h-11 min-w-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#113536] px-4 text-xs font-semibold text-[#F5F1E9] transition-colors hover:border-[#B58C4F] hover:bg-[#184849] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113536]"
            data-testid={`specimen-story-link-${specimen.speciesSlug}`}
          >
            <span>
              {copy.fossilRecord.readSpeciesStoryCta.replace(
                '{name}', species?.binomialName ?? specimen.speciesSlug
              )}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#d2b27b]" aria-hidden="true" />
          </Link>
        </div>
      </TabPanel>

      <TabPanel id="sources" activeTab={activeTab}>
        <div className="space-y-3 text-sm">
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
      </TabPanel>

      <div className="mt-4 flex flex-wrap border-t border-[#275653]/20 pt-3 items-center gap-1.5">
        <EvidenceBadge level={specimen.scientificEvaluation.status} locale={locale} />
        <VerificationBadge
          state={specimen.scientificEvaluation.verificationState}
          locale={locale}
        />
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
                  className={`inline-flex min-h-11 min-w-11 items-center rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113536] ${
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
    </section>
  );
}

function TabPanel({ id, activeTab, children }: {
  id: SpecimenTabId;
  activeTab: SpecimenTabId;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`specimen-tabpanel-${id}`}
      aria-labelledby={`specimen-tab-${id}`}
      hidden={id !== activeTab}
      tabIndex={0}
      className="mt-3 text-base leading-relaxed text-[#182E2C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#113536]"
      data-testid={`specimen-tabpanel-${id}`}
    >
      {id === activeTab && children}
    </div>
  );
}
