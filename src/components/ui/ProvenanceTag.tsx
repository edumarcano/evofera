import type { LegalRights, ScientificEvaluation } from '@/lib/schemas/science';
import {
  ConceptIllustrationBadge,
  EvidenceBadge,
  VerificationBadge,
} from '@/components/ui/EvidenceBadge';
import { uiCopyEn } from '@/content/locales/en';

export function ProvenanceTag({
  legalRights,
  scientificEvaluation,
  isConceptIllustration = false,
  compact = false,
}: {
  legalRights: LegalRights;
  scientificEvaluation: ScientificEvaluation;
  isConceptIllustration?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="provenance-tag">
      {isConceptIllustration && <ConceptIllustrationBadge />}
      <EvidenceBadge level={scientificEvaluation.status} />
      {!compact && <VerificationBadge state={scientificEvaluation.verificationState} />}
      <span
        className="inline-flex items-center rounded-full border border-[#275653] bg-[#0b2324] px-2.5 py-0.5 text-[11px] font-medium text-[#c8e0dd]"
        data-license={legalRights.license}
      >
        {uiCopyEn.provenance.licenseLabel}: {legalRights.license}
      </span>
    </div>
  );
}
