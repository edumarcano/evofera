'use client';

import { BookOpen, ShieldCheck, X } from 'lucide-react';
import type { PaleoSnapshotRecord } from '@/lib/schemas/science';
import { resolveText, uiCopyEn, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge, VerificationBadge } from '@/components/ui/EvidenceBadge';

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
  if (!open) return null;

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
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#275653] bg-[#F5F1E9] p-5 text-[#182E2C] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#182E2C]/15 pb-4">
          <div>
            <h2 id="provenance-title" className="font-display text-2xl font-semibold text-[#113536]">
              {uiCopyEn.provenance.title}
            </h2>
            <p className="mt-1 text-sm text-[#275653]">{uiCopyEn.provenance.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={uiCopyEn.controls.closePanel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#182E2C]/20 text-[#113536] transition-colors hover:bg-[#113536]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="close-provenance-btn"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <section className="mt-4">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <ShieldCheck className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            {uiCopyEn.provenance.scientificHeading}
          </h3>

          <dl className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#182E2C]/12 bg-white/60 p-3.5 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#275653]">{uiCopyEn.provenance.modelAgeField}</dt>
              <dd className="font-semibold text-[#113536]">
                {snapshot.plateModelAgeMa} Ma (PALEOMAP)
              </dd>
            </div>
            <div>
              <dt className="text-[#275653]">{uiCopyEn.provenance.projectionField}</dt>
              <dd className="font-semibold text-[#113536]">Equal Earth (EPSG:8857)</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#275653]">{uiCopyEn.provenance.stratigraphicField}</dt>
              <dd className="font-medium text-[#182E2C]">
                {resolveText(snapshot.stratigraphicAgeNote, locale)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[#275653]">{uiCopyEn.provenance.collectionField}</dt>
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
            {uiCopyEn.provenance.legalHeading}
          </h3>

          <div className="mt-3 space-y-3">
            {snapshot.datasets.map((ds) => (
              <article
                key={ds.id}
                className="rounded-xl border border-[#182E2C]/12 bg-white/65 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h4 className="font-semibold text-[#113536]">{ds.title}</h4>
                  <div className="flex flex-wrap gap-1.5">
                    <EvidenceBadge level={ds.scientificEvaluation.status} />
                    <VerificationBadge state={ds.scientificEvaluation.verificationState} />
                    <a
                      href={ds.legalRights.licenseUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center rounded-full border border-[#275653] bg-[#0b2324] px-2.5 py-0.5 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline"
                    >
                      {uiCopyEn.provenance.licenseLabel}: {ds.legalRights.license}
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
                  className="mt-2 inline-block font-medium text-[#113536] underline underline-offset-4 hover:text-[#B58C4F]"
                >
                  Source record ({ds.sourceUrl})
                </a>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
