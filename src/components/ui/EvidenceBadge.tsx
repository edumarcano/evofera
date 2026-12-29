import type { EvidenceLevel, LocaleCode, MediaAssetRecord, VerificationState } from '@/lib/schemas/science';
import { mediaOrigin } from '@/content/media-origin';
import { getUiCopy } from '@/content/locales/en';

const EVIDENCE_CLASSES: Record<EvidenceLevel, string> = {
  observed: 'border-emerald-400/50 bg-[#0d2a23] text-emerald-100',
  inferred: 'border-[#B58C4F]/60 bg-[#2a2214] text-[#f3dfb7]',
  uncertain: 'border-amber-400/60 bg-[#32210d] text-amber-100',
  model_reconstruction: 'border-teal-300/50 bg-[#113536] text-teal-100',
};

const VERIFICATION_CLASSES: Record<VerificationState, string> = {
  verified: 'border-emerald-400/45 bg-[#0f2d27] text-emerald-100',
  provisional: 'border-[#B58C4F]/55 bg-[#261f13] text-[#ecd4a4]',
  placeholder: 'border-rose-400/50 bg-[#35141c] text-rose-100',
};

export function EvidenceBadge({
  level,
  showDescription = false,
  locale = 'en',
}: {
  level: EvidenceLevel;
  showDescription?: boolean;
  locale?: LocaleCode;
}) {
  const { evidenceLabels } = getUiCopy(locale).provenance;
  const labelMap: Record<EvidenceLevel, { label: string; description: string }> = {
    observed: {
      label: evidenceLabels.observed,
      description: evidenceLabels.observedDesc,
    },
    inferred: {
      label: evidenceLabels.inferred,
      description: evidenceLabels.inferredDesc,
    },
    uncertain: {
      label: evidenceLabels.uncertain,
      description: evidenceLabels.uncertainDesc,
    },
    model_reconstruction: {
      label: evidenceLabels.model_reconstruction,
      description: evidenceLabels.modelReconstructionDesc,
    },
  };
  const cfg = labelMap[level];

  return (
    <span
      title={cfg.description}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${EVIDENCE_CLASSES[level]}`}
      data-evidence-level={level}
    >
      <span>{cfg.label}</span>
      {showDescription && <span className="sr-only">: {cfg.description}</span>}
    </span>
  );
}

export function VerificationBadge({
  state,
  locale = 'en',
}: {
  state: VerificationState;
  locale?: LocaleCode;
}) {
  const label = getUiCopy(locale).provenance.verificationLabels[state];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${VERIFICATION_CLASSES[state]}`}
      data-verification-state={state}
    >
      {label}
    </span>
  );
}

export function MediaOriginBadge({ asset, locale }: { asset: Pick<MediaAssetRecord, 'id'>; locale: LocaleCode }) {
  const origin = mediaOrigin(asset);
  return (
    <span
      data-media-origin={origin.kind}
      data-needs-review={origin.needsReview || undefined}
      className="inline-flex rounded-full bg-[#08181a] px-2.5 py-1 text-[11px] font-medium text-[#f5dfb2]"
    >
      {origin.label[locale]}
    </span>
  );
}

export function ConceptIllustrationBadge({ locale = 'en' }: { locale?: LocaleCode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-300/50 bg-[#2a2214] px-2.5 py-0.5 text-[11px] font-medium text-[#f5dfb2]">
      {getUiCopy(locale).provenance.conceptIllustration}
    </span>
  );
}
