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
  locale = 'en',
}: {
  legalRights: LegalRights;
  scientificEvaluation: ScientificEvaluation;
  isConceptIllustration?: boolean;
  compact?: boolean;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);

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
