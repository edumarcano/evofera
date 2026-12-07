import type { EvidenceLevel, VerificationState } from '@/lib/schemas/science';
import { uiCopyEn } from '@/content/locales/en';

const EVIDENCE_STYLES: Record<
  EvidenceLevel,
  { label: string; description: string; className: string }
> = {
  observed: {
    label: uiCopyEn.provenance.evidenceLabels.observed,
    description: uiCopyEn.provenance.evidenceLabels.observedDesc,
    className: 'border-emerald-400/50 bg-[#0d2a23] text-emerald-100',
  },
  inferred: {
    label: uiCopyEn.provenance.evidenceLabels.inferred,
    description: uiCopyEn.provenance.evidenceLabels.inferredDesc,
    className: 'border-[#B58C4F]/60 bg-[#2a2214] text-[#f3dfb7]',
  },
  uncertain: {
    label: uiCopyEn.provenance.evidenceLabels.uncertain,
    description: uiCopyEn.provenance.evidenceLabels.uncertainDesc,
    className: 'border-amber-400/60 bg-[#32210d] text-amber-100',
  },
  model_reconstruction: {
    label: uiCopyEn.provenance.evidenceLabels.model_reconstruction,
    description: uiCopyEn.provenance.evidenceLabels.modelReconstructionDesc,
    className: 'border-teal-300/50 bg-[#113536] text-teal-100',
  },
};

const VERIFICATION_STYLES: Record<
  VerificationState,
  { label: string; className: string }
> = {
  verified: {
    label: uiCopyEn.provenance.verificationLabels.verified,
    className: 'border-emerald-400/45 bg-[#0f2d27] text-emerald-100',
  },
  provisional: {
    label: uiCopyEn.provenance.verificationLabels.provisional,
    className: 'border-[#B58C4F]/55 bg-[#261f13] text-[#ecd4a4]',
  },
  placeholder: {
    label: uiCopyEn.provenance.verificationLabels.placeholder,
    className: 'border-rose-400/50 bg-[#35141c] text-rose-100',
  },
};

export function EvidenceBadge({
  level,
  showDescription = false,
}: {
  level: EvidenceLevel;
  showDescription?: boolean;
}) {
  const cfg = EVIDENCE_STYLES[level];
  return (
    <span
      title={cfg.description}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${cfg.className}`}
      data-evidence-level={level}
    >
      <span>{cfg.label}</span>
      {showDescription && <span className="sr-only">: {cfg.description}</span>}
    </span>
  );
}

export function VerificationBadge({ state }: { state: VerificationState }) {
  const cfg = VERIFICATION_STYLES[state];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cfg.className}`}
      data-verification-state={state}
    >
      {cfg.label}
    </span>
  );
}

export function ConceptIllustrationBadge() {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-300/50 bg-[#2a2214] px-2.5 py-0.5 text-[11px] font-medium text-[#f5dfb2]">
      {uiCopyEn.provenance.conceptIllustration}
    </span>
  );
}
