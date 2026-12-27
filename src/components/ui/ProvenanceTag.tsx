import type { LegalRights, LocaleCode, ScientificEvaluation } from '@/lib/schemas/science';
import {
  ConceptIllustrationBadge,
  EvidenceBadge,
  VerificationBadge,
} from '@/components/ui/EvidenceBadge';
import { getUiCopy } from '@/content/locales/en';

export function ProvenanceTag({
  legalRights,
  scientificEvaluation,
  isConceptIllustration = false,
  compact = false,
  inline = false,
  locale = 'en',
}: {
  legalRights: LegalRights;
  scientificEvaluation: ScientificEvaluation;
  isConceptIllustration?: boolean;
  compact?: boolean;
  inline?: boolean;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);

  if (inline) {
    const evidenceLabels = copy.provenance.evidenceLabels;
    return (
      <p
        className="text-[11px] leading-snug text-[#9ec2be]"
        data-testid="provenance-tag"
        data-license={legalRights.license}
        data-evidence-level={scientificEvaluation.status}
      >
        {isConceptIllustration && (
          <>
            <span className="text-[#ebd2a4]">{copy.provenance.conceptIllustration}</span>
            <span aria-hidden="true"> · </span>
          </>
        )}
        <span>{evidenceLabels[scientificEvaluation.status]}</span>
        <span aria-hidden="true"> · </span>
        <span>
          {copy.provenance.licenseLabel}: {legalRights.license}
        </span>
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="provenance-tag">
      {isConceptIllustration && <ConceptIllustrationBadge locale={locale} />}
      <EvidenceBadge level={scientificEvaluation.status} locale={locale} />
      {!compact && (
        <VerificationBadge state={scientificEvaluation.verificationState} locale={locale} />
      )}
      <span
        className="inline-flex items-center rounded-full border border-[#275653] bg-[#0b2324] px-2.5 py-0.5 text-[11px] font-medium text-[#c8e0dd]"
        data-license={legalRights.license}
      >
        {copy.provenance.licenseLabel}: {legalRights.license}
      </span>
    </div>
  );
}
