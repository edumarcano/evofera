'use client';

import { useEffect, useRef } from 'react';
import { BookOpen, ExternalLink, ShieldCheck, X } from 'lucide-react';
import type {
  MediaAssetRecord,
  ScientificEvaluation,
  StoryChapter,
} from '@/lib/schemas/science';
import { resolveText, uiCopyEn, type LocaleCode } from '@/content/locales/en';
import { CitationList } from '@/components/ui/CitationList';
import {
  ConceptIllustrationBadge,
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
  scientificEvaluation?: ScientificEvaluation;
  media?: MediaAssetRecord;
  silhouetteMedia?: MediaAssetRecord;
  locale?: LocaleCode;
}

export function EvidenceDrawer({
  open,
  onClose,
  title,
  subtitle = uiCopyEn.story.drawer.subtitle,
  claims = [],
  scientificEvaluation,
  media,
  silhouetteMedia,
  locale = 'en',
}: EvidenceDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      if (!wasOpenRef.current) {
        previouslyFocusedRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      wasOpenRef.current = true;
      closeBtnRef.current?.focus();

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const previous = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (previous && previous.isConnected) {
        previous.focus();
      }
    }
    return undefined;
  }, [open, onClose]);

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
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[#275653] bg-[#F5F1E9] p-5 text-[#182E2C] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-[#275653]/25 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#275653]">
              {uiCopyEn.story.drawer.title}
            </p>
            <h2
              id="evidence-drawer-title"
              className="font-display mt-0.5 text-2xl font-semibold text-[#113536]"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-[#275653]">{subtitle}</p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={uiCopyEn.story.drawer.closeLabel}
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
            <span>{uiCopyEn.story.drawer.scientificSectionTitle}</span>
          </h3>

          {scientificEvaluation && (
            <div className="mt-3 space-y-2.5 rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <EvidenceBadge level={scientificEvaluation.status} showDescription={true} />
                <VerificationBadge state={scientificEvaluation.verificationState} />
              </div>
              <p className="leading-relaxed text-[#182E2C]">
                <strong className="font-semibold text-[#113536]">
                  {uiCopyEn.story.drawer.evidenceBasisLabel}:{' '}
                </strong>
                {scientificEvaluation.evidenceBasis}
              </p>
              {scientificEvaluation.notes && (
                <p className="leading-relaxed text-[#275653]">
                  {resolveText(scientificEvaluation.notes, locale)}
                </p>
              )}
              <CitationList
                citations={scientificEvaluation.citations}
                variant="paper"
                heading={uiCopyEn.story.drawer.citationsHeading}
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
                    <EvidenceBadge level={claim.evidenceLevel} showDescription={true} />
                    <VerificationBadge state={claim.verificationState} />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#182E2C]">
                    {resolveText(claim.text, locale)}
                  </p>
                  <div className="mt-2.5 border-t border-[#275653]/15 pt-2">
                    <CitationList
                      citations={claim.citations}
                      variant="paper"
                      heading={uiCopyEn.story.drawer.citationsHeading}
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
            <span>{uiCopyEn.story.drawer.mediaSectionTitle}</span>
          </h3>

          {media ? (
            <div className="mt-3 space-y-3">
              {/* Legal Rights */}
              <div
                className="rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
                data-testid="evidence-drawer-media-legal"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[#113536]">
                    {uiCopyEn.story.drawer.legalRightsHeading}
                  </p>
                  <a
                    href={media.legalRights.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                    data-license={media.legalRights.license}
                  >
                    <span>
                      {uiCopyEn.provenance.licenseLabel}: {media.legalRights.license}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
                <dl className="mt-2.5 space-y-1.5 text-[#182E2C]">
                  <div>
                    <dt className="inline font-semibold text-[#113536]">
                      {uiCopyEn.story.drawer.creatorLabel}:{' '}
                    </dt>
                    <dd className="inline">{media.legalRights.creator}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-[#113536]">
                      {uiCopyEn.story.drawer.attributionLabel}:{' '}
                    </dt>
                    <dd className="inline">{media.legalRights.attributionText}</dd>
                  </div>
                </dl>
                <p className="mt-2 text-[#275653]">
                  {media.legalRights.derivativesPermitted
                    ? uiCopyEn.story.drawer.derivativesYes
                    : uiCopyEn.story.drawer.derivativesNo}
                </p>
                {media.legalRights.rightsNotes && (
                  <p className="mt-1.5 leading-relaxed text-[#275653]">
                    {media.legalRights.rightsNotes}
                  </p>
                )}
                <a
                  href={media.legalRights.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-medium text-[#113536] underline underline-offset-4 hover:text-[#275653] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                >
                  <span>{uiCopyEn.story.drawer.sourceRecordLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              </div>

              {/* Media Scientific Reliability (strictly separated from legal rights) */}
              <div
                className="rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
                data-testid="evidence-drawer-media-science"
              >
                <p className="font-semibold text-[#113536]">
                  {uiCopyEn.story.drawer.mediaScienceHeading}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {media.isConceptIllustration && <ConceptIllustrationBadge />}
                  <EvidenceBadge level={media.scientificEvaluation.status} showDescription={true} />
                  <VerificationBadge state={media.scientificEvaluation.verificationState} />
                </div>
                <p className="mt-2 leading-relaxed text-[#182E2C]">
                  {media.scientificEvaluation.evidenceBasis}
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
                    heading={uiCopyEn.story.drawer.citationsHeading}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-3 rounded-xl border border-[#275653]/20 bg-white/60 p-3.5 text-xs text-[#275653]">
              {uiCopyEn.story.drawer.noMediaAttached}
            </p>
          )}

          {silhouetteMedia && (
            <div
              className="mt-3 rounded-xl border border-[#275653]/25 bg-white/75 p-4 text-xs"
              data-testid="evidence-drawer-silhouette"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#113536]">
                  {uiCopyEn.story.drawer.silhouetteHeading}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <VerificationBadge state={silhouetteMedia.scientificEvaluation.verificationState} />
                  <a
                    href={silhouetteMedia.legalRights.licenseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0b2324] px-3 text-[11px] font-medium text-[#c8e0dd] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                    data-license={silhouetteMedia.legalRights.license}
                  >
                    <span>
                      {uiCopyEn.provenance.licenseLabel}: {silhouetteMedia.legalRights.license}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
              <p className="mt-2 text-[#182E2C]">
                <strong className="font-semibold text-[#113536]">
                  {uiCopyEn.story.drawer.attributionLabel}:{' '}
                </strong>
                {silhouetteMedia.legalRights.attributionText}
              </p>
              <a
                href={silhouetteMedia.legalRights.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-medium text-[#113536] underline underline-offset-4 hover:text-[#275653] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              >
                <span>{uiCopyEn.story.drawer.sourceRecordLabel}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
