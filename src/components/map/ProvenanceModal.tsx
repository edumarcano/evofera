'use client';

import { useRef } from 'react';
import { BookOpen, Info, ShieldCheck, X } from 'lucide-react';
import type { PaleoSnapshotRecord } from '@/lib/schemas/science';
import { useDialogFocusTrap } from '@/lib/ui/use-dialog-focus-trap';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';
import { getMediaById, getRegionsForSnapshot, getSpeciesForRegion } from '@/content/registry';

export function invitationSilhouette(species: ReturnType<typeof getSpeciesForRegion>) {
  return species.map((item) => getMediaById(item.silhouetteMediaId))
    .find((asset) => asset?.kind === 'silhouette');
}

export function MapSourcesButton({
  locale,
  snapshot,
  onOpen,
}: {
  locale: LocaleCode;
  snapshot: PaleoSnapshotRecord;
  onOpen: () => void;
}) {
  const copy = getUiCopy(locale);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      title={copy.controls.openProvenance}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-[#275653] bg-[#0d2829] px-3 text-xs font-medium text-[#ebd2a4] hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
      data-testid="open-provenance-btn"
    >
      <Info className="size-4" aria-hidden="true" />
      {copy.header.compactSources} · {snapshot.plateModelAgeMa} Ma
    </button>
  );
}

export function ProvenanceModal({
  open,
  onClose,
  snapshot,
  locale = 'en',
}: {
  open: boolean;
  onClose: () => void;
  snapshot: PaleoSnapshotRecord;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap({
    open,
    onClose,
    containerRef: dialogPanelRef,
    initialFocusRef: closeBtnRef,
  });

  if (!open) return null;

  const regions = getRegionsForSnapshot(snapshot.id);
  const rights = regions.length === 1
    ? invitationSilhouette(getSpeciesForRegion(regions[0].slug))?.legalRights
    : undefined;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="provenance-title"
      data-testid="provenance-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#275653] bg-[#F5F1E9] p-5 text-[#182E2C] shadow-2xl [overflow-wrap:anywhere] focus:outline-none sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#182E2C]/15 pb-4">
          <div>
            <h2 id="provenance-title" className="font-display text-2xl font-semibold text-[#113536]">
              {copy.provenance.title}
            </h2>
            <p className="mt-1 text-sm text-[#275653]">{copy.provenance.subtitle}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={copy.controls.closePanel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#182E2C]/20 text-[#113536] transition-colors hover:bg-[#113536]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="close-provenance-btn"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <section className="mt-4">
          <p className="mb-4 text-sm leading-relaxed">
            {copy.map.datesExplanation.replace('{age}', String(snapshot.plateModelAgeMa))}
          </p>
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <ShieldCheck className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            {copy.provenance.scientificHeading}
          </h3>

          <dl className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#182E2C]/12 bg-white/60 p-3.5 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#275653]">{copy.provenance.modelAgeField}</dt>
              <dd className="font-semibold text-[#113536]">
                {snapshot.plateModelAgeMa} Ma {copy.provenance.paleomapSuffix}
              </dd>
            </div>
            <div>
              <dt className="text-[#275653]">{copy.provenance.projectionField}</dt>
              <dd className="font-semibold text-[#113536]">{copy.provenance.projectionValue}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#275653]">{copy.provenance.stratigraphicField}</dt>
              <dd className="font-medium text-[#182E2C]">
                {resolveText(snapshot.stratigraphicAgeNote, locale)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#275653]">{copy.provenance.collectionField}</dt>
              <dd className="font-medium text-[#182E2C]">
                {resolveText(snapshot.intendedCollectionWindow, locale)}
              </dd>
            </div>
          </dl>

          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#182E2C]">
            {snapshot.limitations.map((item, idx) => (
              <li key={idx}>{resolveText(item, locale)}</li>
            ))}
          </ul>
        </section>

        <section className="mt-5 border-t border-[#182E2C]/15 pt-4">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <BookOpen className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            {copy.provenance.legalHeading}
          </h3>

          <div className="mt-3 space-y-3">
            {snapshot.datasets.map((ds) => (
              <article
                key={ds.id}
                className="rounded-xl border border-[#182E2C]/12 bg-white/65 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="font-semibold text-[#113536]">
                    {resolveText(ds.title, locale)}
                  </h4>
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
                      className="inline-flex min-h-11 items-center rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                    >
                      {copy.provenance.licenseLabel}: {ds.legalRights.license}
                    </a>
                  </div>
                </div>
                <p className="mt-1.5 text-[#275653]">{ds.citation}</p>
                <p className="mt-1.5 leading-relaxed text-[#182E2C]">
                  {resolveText(ds.scientificEvaluation.notes, locale)}
                </p>
                <a
                  href={ds.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center font-medium text-[#113536] underline underline-offset-4 hover:text-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                >
                  {copy.provenance.sourceRecordPrefix} ({ds.sourceUrl})
                </a>
              </article>
            ))}
          </div>
        </section>
        {rights && (
          <section className="mt-4 border-t border-[#182E2C]/15 pt-3 text-xs">
            <h3 className="font-semibold">{copy.collectionCard.silhouetteLabel}</h3>
            <p>{resolveText(rights.attributionText, locale)}</p>
            <div className="flex flex-wrap gap-x-4">
              <a href={rights.sourceUrl} className="inline-flex min-h-11 items-center underline">{copy.provenance.sourceRecordPrefix}</a>
              <a href={rights.licenseUrl} className="inline-flex min-h-11 items-center underline">{rights.license}</a>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
