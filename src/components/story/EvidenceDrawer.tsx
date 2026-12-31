'use client';

import { SourceLinks } from '@/components/ui/ArtworkCredits';
import { useRef } from 'react';
import { BookOpen, ExternalLink, ShieldCheck, X } from 'lucide-react';
import type {
  MediaAssetRecord,
  ScientificEvaluation,
  SpeciesCollectionSummary,
  StoryChapter,
} from '@/lib/schemas/science';
import { useDialogFocusTrap } from '@/lib/ui/use-dialog-focus-trap';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { CitationList } from '@/components/ui/CitationList';
import {
  ConceptIllustrationBadge,
  MediaOriginBadge,
  EvidenceBadge,
  VerificationBadge,
} from '@/components/ui/EvidenceBadge';

export type StoryClaimItem = StoryChapter['claims'][number];

export interface EvidenceDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  claims?: StoryClaimItem[];
  summary?: Pick<
    SpeciesCollectionSummary,
    'distinguishingFeature' | 'ecologicalSummary' | 'nameDetails'
  >;
  scientificEvaluation?: ScientificEvaluation;
  media?: MediaAssetRecord;
  silhouetteMedia?: MediaAssetRecord;
  locale?: LocaleCode;
}

export function EvidenceDrawer({
  open,
  onClose,
  title,
  subtitle,
  claims = [],
  summary,
  scientificEvaluation,
  media,
  silhouetteMedia,
  locale = 'en',
}: EvidenceDrawerProps) {
  const copy = getUiCopy(locale);
  const resolvedSubtitle = subtitle ?? copy.story.drawer.subtitle;
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap({
    open,
    onClose,
    containerRef: dialogPanelRef,
    initialFocusRef: closeBtnRef,
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="evidence-drawer-title"
      data-testid="evidence-drawer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#275653] bg-[#F5F1E9] p-5 text-[#182E2C] shadow-2xl [overflow-wrap:anywhere] focus:outline-none sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#275653]/25 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#275653]">
              {copy.story.drawer.title}
            </p>
            <h2
              id="evidence-drawer-title"
              className="font-display mt-0.5 text-2xl font-semibold text-[#113536]"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-[#275653]">{resolvedSubtitle}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={copy.story.drawer.closeLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#275653]/35 bg-white/70 text-[#113536] transition-colors hover:border-[#B58C4F] hover:bg-[#113536]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="close-evidence-drawer-btn"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scientific Evaluation Section */}
        <section className="mt-5" data-testid="evidence-drawer-scientific">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <ShieldCheck className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            <span>{copy.story.drawer.scientificSectionTitle}</span>
          </h3>

          {summary && (
            <div className="mt-3 space-y-2 text-sm leading-relaxed">
              <p>
                <strong>{copy.collectionCard.keyTraitLabel}</strong>
                {resolveText(summary.distinguishingFeature, locale)}
              </p>
              <p>
                <strong>{copy.collectionCard.paleoecologyLabel}</strong>
                {resolveText(summary.ecologicalSummary, locale)}
              </p>
            </div>
          )}

          {summary?.nameDetails && (
            <div
              className="mt-3 space-y-2 rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
              data-testid="evidence-drawer-etymology"
            >
              <p className="font-semibold text-[#113536]">
                {copy.story.drawer.nameEtymologyHeading}
              </p>
              <dl className="space-y-1 text-[#182E2C]">
                <div>
                  <dt className="inline font-semibold text-[#113536]">
                    {copy.story.pronunciationLabel}:{' '}
                  </dt>
                  <dd className="inline">{resolveText(summary.nameDetails.pronunciation, locale)}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-[#113536]">
                    {copy.story.nameMeaningLabel}:{' '}
                  </dt>
                  <dd className="inline">{resolveText(summary.nameDetails.meaning, locale)}</dd>
                </div>
              </dl>
              {summary.nameDetails.etymologyNote && (
                <p className="leading-relaxed text-[#275653]">
                  {resolveText(summary.nameDetails.etymologyNote, locale)}
                </p>
              )}
              <CitationList
                citations={summary.nameDetails.citations}
                variant="paper"
                heading={copy.story.drawer.citationsHeading}
                locale={locale}
              />
            </div>
          )}

          {scientificEvaluation && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <EvidenceBadge
                  level={scientificEvaluation.status}
                  showDescription={true}
                  locale={locale}
                />
                <VerificationBadge
                  state={scientificEvaluation.verificationState}
                  locale={locale}
                />
              </div>
              <p className="leading-relaxed text-[#182E2C]">
                <strong className="font-semibold text-[#113536]">
                  {copy.story.drawer.evidenceBasisLabel}:{' '}
                </strong>
                {resolveText(scientificEvaluation.evidenceBasis, locale)}
              </p>
              {scientificEvaluation.notes && (
                <p className="leading-relaxed text-[#275653]">
                  {resolveText(scientificEvaluation.notes, locale)}
                </p>
              )}
              <CitationList
                citations={scientificEvaluation.citations}
                variant="paper"
                heading={copy.story.drawer.citationsHeading}
                locale={locale}
              />
            </div>
          )}

          {claims.length > 0 && (
            <div className="mt-3 space-y-3">
              {claims.map((claim, idx) => (
                <article
                  key={idx}
                  className="rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <EvidenceBadge
                      level={claim.evidenceLevel}
                      showDescription={true}
                      locale={locale}
                    />
                    <VerificationBadge state={claim.verificationState} locale={locale} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                    {resolveText(claim.text, locale)}
                  </p>
                  <div className="mt-2.5 border-t border-[#275653]/15 pt-2">
                    <CitationList
                      citations={claim.citations}
                      variant="paper"
                      heading={copy.story.drawer.citationsHeading}
                      locale={locale}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Media Legal Rights & Provenance Section */}
        <section
          className="mt-6 border-t border-[#275653]/25 pt-5"
          data-testid="evidence-drawer-media"
        >
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#275653]">
            <BookOpen className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            <span>{copy.story.drawer.mediaSectionTitle}</span>
          </h3>

          {media ? (
            <div className="mt-3 space-y-3">
              <MediaOriginBadge asset={media} locale={locale} />
              <p className="text-sm leading-relaxed text-[#275653]">
                {resolveText(media.caption ?? media.alt, locale)}
              </p>
              {/* Legal Rights */}
              <div
                className="rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
                data-testid="evidence-drawer-media-legal"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#113536]">
                    {copy.story.drawer.legalRightsHeading}
                  </p>
                  <a
                    href={media.legalRights.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                    data-license={media.legalRights.license}
                  >
                    <span>
                      {copy.provenance.licenseLabel}: {media.legalRights.license}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
                <dl className="mt-2.5 space-y-1.5 text-[#182E2C]">
                  <div>
                    <dt className="inline font-semibold text-[#113536]">
                      {copy.story.drawer.creatorLabel}:{' '}
                    </dt>
                    <dd className="inline">{media.legalRights.creator}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-[#113536]">
                      {copy.story.drawer.attributionLabel}:{' '}
                    </dt>
                    <dd className="inline">{resolveText(media.legalRights.attributionText, locale)}</dd>
                  </div>
                </dl>
                <p className="mt-2 text-[#275653]">
                  {media.legalRights.derivativesPermitted
                    ? copy.story.drawer.derivativesYes
                    : copy.story.drawer.derivativesNo}
                </p>
                {media.legalRights.rightsNotes && (
                  <p className="mt-1.5 leading-relaxed text-[#275653]">
                    {resolveText(media.legalRights.rightsNotes, locale)}
                  </p>
                )}
                <SourceLinks asset={media} locale={locale} />
              </div>

              {/* Media Scientific Reliability (strictly separated from legal rights) */}
              <div
                className="rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
                data-testid="evidence-drawer-media-science"
              >
                <p className="font-semibold text-[#113536]">
                  {copy.story.drawer.mediaScienceHeading}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {media.isConceptIllustration && <ConceptIllustrationBadge locale={locale} />}
                  <EvidenceBadge
                    level={media.scientificEvaluation.status}
                    showDescription={true}
                    locale={locale}
                  />
                  <VerificationBadge
                    state={media.scientificEvaluation.verificationState}
                    locale={locale}
                  />
                </div>
                <p className="mt-2 leading-relaxed text-[#182E2C]">
                  {resolveText(media.scientificEvaluation.evidenceBasis, locale)}
                </p>
                {media.scientificEvaluation.notes && (
                  <p className="mt-1.5 leading-relaxed text-[#275653]">
                    {resolveText(media.scientificEvaluation.notes, locale)}
                  </p>
                )}
                <div className="mt-2.5 border-t border-[#275653]/15 pt-2">
                  <CitationList
                    citations={media.scientificEvaluation.citations}
                    variant="paper"
                    heading={copy.story.drawer.citationsHeading}
                    locale={locale}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-[#275653]/20 bg-white/60 p-3.5 text-xs text-[#275653]">
              {copy.story.drawer.noMediaAttached}
            </p>
          )}

          {silhouetteMedia && (
            <div
              className="mt-3 rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
              data-testid="evidence-drawer-silhouette"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#113536]">
                  {copy.story.drawer.silhouetteHeading}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <VerificationBadge
                    state={silhouetteMedia.scientificEvaluation.verificationState}
                    locale={locale}
                  />
                  <a
                    href={silhouetteMedia.legalRights.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                    data-license={silhouetteMedia.legalRights.license}
                  >
                    <span>
                      {copy.provenance.licenseLabel}: {silhouetteMedia.legalRights.license}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
              <p className="mt-2 text-[#182E2C]">
                <strong className="font-semibold text-[#113536]">
                  {copy.story.drawer.attributionLabel}:{' '}
                </strong>
                {resolveText(silhouetteMedia.legalRights.attributionText, locale)}
              </p>
              <a
                href={silhouetteMedia.legalRights.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-medium text-[#113536] underline underline-offset-4 hover:text-[#275653] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              >
                <span>{copy.story.drawer.sourceRecordLabel}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
