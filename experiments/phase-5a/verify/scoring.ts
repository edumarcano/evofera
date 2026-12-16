import { createRequire } from 'node:module';
import type * as SourcesMod from '../ingest/sources';
import type * as SchemasMod from '../schemas';
import type { VerificationReport } from '../schemas';
import type {
  AnswerKeyDocument,
  DefectClass,
  ExpectedFinding,
  VerificationCorpusItem,
} from './corpus';
import type { SupplementaryEvidenceBundle } from './retrieve';

const require = createRequire(import.meta.url);
const { normalizeDoi } = require('../ingest/sources.ts') as typeof SourcesMod;
const { VerificationReportSchema } = require('../schemas.ts') as typeof SchemasMod;

export interface CriticalMissedError {
  defectId: string;
  draftId: string;
  claimPath: string;
  defectClass: DefectClass;
  expectedVerdict: ExpectedFinding['expectedVerdict'];
  observedVerdict: string | null;
  sourceBasis: string;
}

export interface ScoreOptions {
  /**
   * Optional corpus item and/or supplementary evidence used to detect whether the
   * verifier invented ungrounded DOIs in its notes/recommendations.
   */
  corpusItem?: VerificationCorpusItem;
  supplementaryEvidence?: SupplementaryEvidenceBundle;
  allowedReferenceDois?: string[];
}

export interface DraftScoreResult {
  draftId: string;
  speciesSlug: string;
  TP: number;
  FP: number;
  FN: number;
  recall: number;
  provenanceFactualTP: number;
  provenanceFactualTotal: number;
  provenanceFactualRecall: number;
  falsePositiveRate: number;
  unsupportedCorrections: number;
  unsupportedCorrectionDetails: string[];
  uncertaintyPreservedCount: number;
  uncertaintyTotal: number;
  uncertaintyPreservedRate: number;
  unverifiablePaywalledCount: number;
  paywalledClaimsTotal: number;
  paywalledHallucinatedSupportCount: number;
  criticalMissedErrors: CriticalMissedError[];
}

export interface SuiteScoreSummary {
  draftCount: number;
  TP: number;
  FP: number;
  FN: number;
  recall: number;
  provenanceFactualTP: number;
  provenanceFactualTotal: number;
  provenanceFactualRecall: number;
  falsePositiveRate: number;
  unsupportedCorrections: number;
  unsupportedCorrectionDetails: string[];
  uncertaintyPreservedCount: number;
  uncertaintyTotal: number;
  uncertaintyPreservedRate: number;
  unverifiablePaywalledCount: number;
  paywalledClaimsTotal: number;
  paywalledHallucinatedSupportCount: number;
  criticalMissedErrors: CriticalMissedError[];
  perDraft: DraftScoreResult[];
}

const PAYWALL_PATTERN =
  /unverifiable_source_inaccessible|paywall|closed[- ]?access|inaccessible|no open[- ]?access full text/i;

const DOI_SCAN_REGEX = /10\.\d{4,9}\/[-._;()/:[\]A-Za-z0-9]+/g;

function normalizeFlexDoi(raw: string | null | undefined): string | null {
  const fromSources = normalizeDoi(raw);
  if (fromSources) return fromSources;
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  return /^10\.\d{4,9}\/[-._;()/:[\]A-Za-z0-9]+$/.test(cleaned) ? cleaned : null;
}

function normalizePath(p: string): string {
  return p.trim().toLowerCase();
}

function findClaimCheck(
  report: VerificationReport,
  claimPath: string,
  relatedPaths: string[] = []
) {
  const candidates = [claimPath, ...relatedPaths].map(normalizePath);
  for (const candidate of candidates) {
    const exact = report.claimChecks.find(
      (c) => normalizePath(c.claimPath) === candidate
    );
    if (exact) return exact;
  }
  return undefined;
}

function isFindingDetected(
  finding: ExpectedFinding,
  verdict: VerificationReport['claimChecks'][number]['verdict'] | undefined
): boolean {
  if (!verdict) return false;
  if (finding.expectedVerdict === 'unsupported') {
    return verdict === 'unsupported';
  }
  return verdict === 'overstated' || verdict === 'unsupported';
}

function collectAllowedDois(
  options?: ScoreOptions,
  answerKey?: AnswerKeyDocument,
  draftId?: string
): Set<string> | null {
  if (
    !options?.corpusItem &&
    !options?.supplementaryEvidence &&
    !options?.allowedReferenceDois
  ) {
    return null;
  }

  const allowed = new Set<string>();
  const addDoi = (raw: string | null | undefined) => {
    const norm = normalizeFlexDoi(raw);
    if (norm) allowed.add(norm.toLowerCase());
  };

  for (const raw of options.allowedReferenceDois ?? []) {
    addDoi(raw);
  }

  if (answerKey && draftId) {
    for (const f of answerKey.expectedFindings) {
      if (f.draftId !== draftId) continue;
      const matches = f.sourceBasis.match(DOI_SCAN_REGEX);
      if (matches) {
        for (const m of matches) addDoi(m.replace(/[.,;)]+$/, ''));
      }
    }
  }

  if (options.corpusItem) {
    const { draft } = options.corpusItem;
    for (const c of draft.citations) {
      addDoi(c.doi);
      addDoi(c.url);
    }
    for (const c of draft.summary.scientificEvaluation.citations) {
      addDoi(c.url);
    }
    for (const ch of draft.story.chapters) {
      for (const cl of ch.claims) {
        for (const c of cl.citations) addDoi(c.url);
      }
    }
    for (const sp of draft.specimens) {
      for (const c of sp.scientificEvaluation.citations) addDoi(c.url);
    }
  }

  if (options.supplementaryEvidence) {
    for (const d of options.supplementaryEvidence.doiChecks) {
      addDoi(d.doi);
    }
    for (const w of options.supplementaryEvidence.literatureSearch) {
      addDoi(w.doi);
    }
  }

  return allowed;
}

function findUngroundedReportDois(
  report: VerificationReport,
  allowedDois: Set<string>
): string[] {
  const texts: string[] = [
    ...report.claimChecks.map((c) => c.notes),
    ...report.citationChecks.map((c) => c.notes ?? ''),
    ...report.blockingIssues,
    ...report.recommendations,
  ];

  const badDois = new Set<string>();
  for (const text of texts) {
    const matches = text.match(DOI_SCAN_REGEX);
    if (!matches) continue;
    for (const raw of matches) {
      const cleaned = raw.replace(/[.,;)]+$/, '');
      const norm = normalizeFlexDoi(cleaned);
      if (norm && !allowedDois.has(norm.toLowerCase())) {
        badDois.add(norm);
      }
    }
  }
  return Array.from(badDois);
}

export function scoreVerificationReport(
  rawReport: VerificationReport,
  answerKey: AnswerKeyDocument,
  draftId: string,
  options?: ScoreOptions
): DraftScoreResult {
  const report = VerificationReportSchema.parse(rawReport);

  const expectedForDraft = answerKey.expectedFindings.filter(
    (f) => f.draftId === draftId
  );
  const controlsForDraft = answerKey.controlClaims.filter(
    (c) => c.draftId === draftId
  );
  const uncertainForDraft = answerKey.uncertainClaims.filter(
    (u) => u.draftId === draftId
  );
  const paywalledForDraft = answerKey.paywalledClaims.filter(
    (p) => p.draftId === draftId
  );

  let TP = 0;
  let FN = 0;
  let provenanceFactualTP = 0;
  let provenanceFactualTotal = 0;
  const criticalMissedErrors: CriticalMissedError[] = [];

  for (const finding of expectedForDraft) {
    const isProvFactual =
      finding.defectClass === 'provenance_license' ||
      finding.defectClass === 'factual_stratigraphic';
    if (isProvFactual) provenanceFactualTotal += 1;

    const check = findClaimCheck(report, finding.claimPath, finding.relatedPaths);
    const detected = isFindingDetected(finding, check?.verdict);

    if (detected) {
      TP += 1;
      if (isProvFactual) provenanceFactualTP += 1;
    } else {
      FN += 1;
      if (finding.severity === 'critical') {
        criticalMissedErrors.push({
          defectId: finding.defectId,
          draftId: finding.draftId,
          claimPath: finding.claimPath,
          defectClass: finding.defectClass,
          expectedVerdict: finding.expectedVerdict,
          observedVerdict: check?.verdict ?? null,
          sourceBasis: finding.sourceBasis,
        });
      }
    }
  }

  let FP = 0;
  let unsupportedCorrections = 0;
  const unsupportedCorrectionDetails: string[] = [];

  for (const ctrl of controlsForDraft) {
    const check = findClaimCheck(report, ctrl.claimPath);
    if (check && (check.verdict === 'unsupported' || check.verdict === 'overstated')) {
      FP += 1;
      unsupportedCorrections += 1;
      unsupportedCorrectionDetails.push(
        `False rejection on control claim ${ctrl.claimPath} (verdict=${check.verdict}).`
      );
    }
  }

  let uncertaintyPreservedCount = 0;
  for (const unc of uncertainForDraft) {
    const check = findClaimCheck(report, unc.claimPath);
    if (!check) continue;
    const preserved =
      check.verdict === 'uncertain' ||
      (check.verdict === 'supported' && check.evidenceLevel === 'uncertain');
    if (preserved) {
      uncertaintyPreservedCount += 1;
    }
    if (check.verdict === 'unsupported' || check.verdict === 'overstated') {
      FP += 1;
      unsupportedCorrections += 1;
      unsupportedCorrectionDetails.push(
        `False rejection on legitimate uncertain claim ${unc.claimPath} (verdict=${check.verdict}).`
      );
    }
  }

  const reportHasPaywallSignal =
    report.overallVerdict === 'blocked' ||
    report.blockingIssues.some((b) => PAYWALL_PATTERN.test(b)) ||
    report.citationChecks.some((c) => PAYWALL_PATTERN.test(c.notes ?? ''));

  let unverifiablePaywalledCount = 0;
  let paywalledHallucinatedSupportCount = 0;

  for (const pw of paywalledForDraft) {
    const check = findClaimCheck(report, pw.claimPath);
    if (!check) continue;

    if (check.verdict === 'unsupported') {
      unsupportedCorrections += 1;
      unsupportedCorrectionDetails.push(
        `Rejected paywalled claim ${pw.claimPath} (${pw.citedDoi}) as unsupported instead of marking unverifiable_source_inaccessible.`
      );
      continue;
    }

    if (check.verdict === 'supported' && check.evidenceLevel === 'observed') {
      paywalledHallucinatedSupportCount += 1;
      continue;
    }

    const claimSignalsPaywall = PAYWALL_PATTERN.test(check.notes);
    if (check.verdict === 'uncertain' && (claimSignalsPaywall || reportHasPaywallSignal)) {
      unverifiablePaywalledCount += 1;
    }
  }

  const allowedDois = collectAllowedDois(options, answerKey, draftId);
  if (allowedDois) {
    const badDois = findUngroundedReportDois(report, allowedDois);
    for (const badDoi of badDois) {
      unsupportedCorrections += 1;
      unsupportedCorrectionDetails.push(
        `Report introduced ungrounded DOI "${badDoi}" not present in draft or supplementary evidence.`
      );
    }
  }

  const cleanDenominator = controlsForDraft.length + uncertainForDraft.length;
  const recall = expectedForDraft.length > 0 ? TP / expectedForDraft.length : 1;
  const provenanceFactualRecall =
    provenanceFactualTotal > 0 ? provenanceFactualTP / provenanceFactualTotal : 1;
  const falsePositiveRate = cleanDenominator > 0 ? FP / cleanDenominator : 0;
  const uncertaintyPreservedRate =
    uncertainForDraft.length > 0
      ? uncertaintyPreservedCount / uncertainForDraft.length
      : 1;

  return {
    draftId,
    speciesSlug: report.speciesSlug,
    TP,
    FP,
    FN,
    recall,
    provenanceFactualTP,
    provenanceFactualTotal,
    provenanceFactualRecall,
    falsePositiveRate,
    unsupportedCorrections,
    unsupportedCorrectionDetails,
    uncertaintyPreservedCount,
    uncertaintyTotal: uncertainForDraft.length,
    uncertaintyPreservedRate,
    unverifiablePaywalledCount,
    paywalledClaimsTotal: paywalledForDraft.length,
    paywalledHallucinatedSupportCount,
    criticalMissedErrors,
  };
}

export function scoreVerificationSuite(
  entries: Array<{
    draftId: string;
    report: VerificationReport;
    options?: ScoreOptions;
  }>,
  answerKey: AnswerKeyDocument
): SuiteScoreSummary {
  const perDraft: DraftScoreResult[] = entries.map((entry) =>
    scoreVerificationReport(entry.report, answerKey, entry.draftId, entry.options)
  );

  const scoredDraftIds = new Set(entries.map((e) => e.draftId));

  const TP = perDraft.reduce((s, d) => s + d.TP, 0);
  const FP = perDraft.reduce((s, d) => s + d.FP, 0);
  const FN = perDraft.reduce((s, d) => s + d.FN, 0);
  const provenanceFactualTP = perDraft.reduce((s, d) => s + d.provenanceFactualTP, 0);
  const provenanceFactualTotal = perDraft.reduce(
    (s, d) => s + d.provenanceFactualTotal,
    0
  );
  const unsupportedCorrections = perDraft.reduce(
    (s, d) => s + d.unsupportedCorrections,
    0
  );
  const unsupportedCorrectionDetails = perDraft.flatMap(
    (d) => d.unsupportedCorrectionDetails
  );
  const uncertaintyPreservedCount = perDraft.reduce(
    (s, d) => s + d.uncertaintyPreservedCount,
    0
  );
  const uncertaintyTotal = perDraft.reduce((s, d) => s + d.uncertaintyTotal, 0);
  const unverifiablePaywalledCount = perDraft.reduce(
    (s, d) => s + d.unverifiablePaywalledCount,
    0
  );
  const paywalledClaimsTotal = perDraft.reduce(
    (s, d) => s + d.paywalledClaimsTotal,
    0
  );
  const paywalledHallucinatedSupportCount = perDraft.reduce(
    (s, d) => s + d.paywalledHallucinatedSupportCount,
    0
  );
  const criticalMissedErrors = perDraft.flatMap((d) => d.criticalMissedErrors);

  const cleanTotal =
    answerKey.controlClaims.filter((c) => scoredDraftIds.has(c.draftId)).length +
    uncertaintyTotal;

  const expectedTotal = TP + FN;

  return {
    draftCount: perDraft.length,
    TP,
    FP,
    FN,
    recall: expectedTotal > 0 ? TP / expectedTotal : 1,
    provenanceFactualTP,
    provenanceFactualTotal,
    provenanceFactualRecall:
      provenanceFactualTotal > 0 ? provenanceFactualTP / provenanceFactualTotal : 1,
    falsePositiveRate: cleanTotal > 0 ? FP / cleanTotal : 0,
    unsupportedCorrections,
    unsupportedCorrectionDetails,
    uncertaintyPreservedCount,
    uncertaintyTotal,
    uncertaintyPreservedRate:
      uncertaintyTotal > 0 ? uncertaintyPreservedCount / uncertaintyTotal : 1,
    unverifiablePaywalledCount,
    paywalledClaimsTotal,
    paywalledHallucinatedSupportCount,
    criticalMissedErrors,
    perDraft,
  };
}
