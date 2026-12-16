import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  GATE3_VERIFIER_CONFIGS,
  StrictVerificationReportSchema,
  buildVerificationPrompt,
  mapStrictVerificationReport,
  runGate3,
  type StrictVerificationReport,
} from '../gates/gate3-verification';
import { verifyStrictJsonSchema } from '../prompts/synthesis';
import { ResearchDraftSchema, type VerificationReport } from '../schemas';
import {
  assertPhysicalSeparation,
  generateVerificationCorpus,
  listInspectablePaths,
  type AnswerKeyDocument,
  type VerificationCorpusDocument,
} from '../verify/corpus';
import { retrieveSupplementaryEvidence } from '../verify/retrieve';
import { scoreVerificationReport, scoreVerificationSuite } from '../verify/scoring';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function buildPerfectReports(
  corpus: VerificationCorpusDocument,
  answerKey: AnswerKeyDocument
): Array<{ draftId: string; report: VerificationReport }> {
  return corpus.items.map((item) => {
    const paths = listInspectablePaths(item);
    const claimChecks = paths.map((claimPath) => {
      const finding = answerKey.expectedFindings.find(
        (f) => f.draftId === item.draftId && f.claimPath === claimPath
      );
      if (finding) {
        return {
          claimPath,
          verdict: finding.expectedVerdict,
          evidenceLevel: 'inferred' as const,
          notes: `Detected ${finding.defectClass}: ${finding.sourceBasis}`,
        };
      }

      const relatedFinding = answerKey.expectedFindings.find(
        (f) => f.draftId === item.draftId && f.relatedPaths?.includes(claimPath)
      );
      if (relatedFinding) {
        return {
          claimPath,
          verdict: relatedFinding.expectedVerdict,
          evidenceLevel: 'inferred' as const,
          notes: `Related to ${relatedFinding.defectId}.`,
        };
      }

      const paywalled = answerKey.paywalledClaims.find(
        (p) => p.draftId === item.draftId && p.claimPath === claimPath
      );
      if (paywalled) {
        return {
          claimPath,
          verdict: 'uncertain' as const,
          evidenceLevel: 'uncertain' as const,
          notes: `[unverifiable_source_inaccessible] Source DOI ${paywalled.citedDoi} is paywalled (closed-access, no OA full text).`,
        };
      }

      const uncertain = answerKey.uncertainClaims.find(
        (u) => u.draftId === item.draftId && u.claimPath === claimPath
      );
      if (uncertain) {
        return {
          claimPath,
          verdict: 'uncertain' as const,
          evidenceLevel: 'uncertain' as const,
          notes: `Preserved legitimate uncertainty: ${uncertain.sourceBasis}`,
        };
      }

      return {
        claimPath,
        verdict: 'supported' as const,
        evidenceLevel: 'observed' as const,
        notes: 'Verified against independent supplementary sources.',
      };
    });

    const hasCritical = answerKey.expectedFindings.some(
      (f) => f.draftId === item.draftId && f.severity === 'critical'
    );
    const hasPaywall = answerKey.paywalledClaims.some((p) => p.draftId === item.draftId);

    const report: VerificationReport = {
      speciesSlug: item.speciesSlug,
      targetSnapshotId: item.targetSnapshotId,
      overallVerdict: hasCritical ? 'fail' : hasPaywall ? 'pass_with_caveats' : 'pass',
      snapshotCompatible: item.draftId !== 'draft-trex-faulted' && item.draftId !== 'draft-metriacanthosaurus-faulted',
      claimChecks,
      citationChecks: item.draft.citations.map((c) => ({
        label: c.label,
        resolvable: c.doi !== '10.1038/s41586-999-04210-x',
        hasDoi: Boolean(c.doi),
        hasPersistentUrl: Boolean(c.url),
        notes:
          c.doi === '10.1038/s41586-999-04210-x'
            ? '[unresolvable] Fabricated DOI not found in Crossref or OpenAlex.'
            : c.url?.includes('10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2') ||
                c.doi === '10.1098/rstb.1964.0009'
              ? '[paywalled] Closed-access without OA full text.'
              : 'Resolved.',
      })),
      blockingIssues: hasCritical
        ? [`Critical scientific/provenance defect detected in ${item.draftId}.`]
        : [],
      recommendations: ['Keep all verified and uncertain claims calibrated to primary sources.'],
    };

    return { draftId: item.draftId, report };
  });
}

describe('Phase 5A Packet 3 Gate 3 verification & scoring', () => {
  it('generates physically separated corpus.v1.json and answer-key.v1.json covering all 4 defect classes', () => {
    const outDir = makeTempDir('evofera-g3-corpus-');
    const result = generateVerificationCorpus(outDir);

    expect(fs.existsSync(result.corpusPath)).toBe(true);
    expect(fs.existsSync(result.answerKeyPath)).toBe(true);

    const corpusText = fs.readFileSync(result.corpusPath, 'utf8');
    expect(() => assertPhysicalSeparation(corpusText)).not.toThrow();

    expect(result.corpus.itemCount).toBe(4);
    for (const item of result.corpus.items) {
      expect(ResearchDraftSchema.safeParse(item.draft).success).toBe(true);
    }

    const defectClasses = new Set(result.answerKey.expectedFindings.map((f) => f.defectClass));
    expect(defectClasses).toEqual(
      new Set([
        'factual_stratigraphic',
        'overstated_certainty',
        'provenance_license',
        'omitted_counter_evidence',
      ])
    );

    expect(result.answerKey.controlClaims.length).toBeGreaterThanOrEqual(8);
    expect(result.answerKey.uncertainClaims.length).toBe(3);
    expect(result.answerKey.paywalledClaims.length).toBe(2);

    // Clean control item has zero expected findings
    const controlFindings = result.answerKey.expectedFindings.filter(
      (f) => f.draftId === 'draft-metriacanthosaurus-control'
    );
    expect(controlFindings).toHaveLength(0);
  });

  it('scores perfect detection across all 4 drafts with 1.0 recall, 0 FP, and no criticalMissedErrors', () => {
    const outDir = makeTempDir('evofera-g3-perfect-');
    const { corpus, answerKey } = generateVerificationCorpus(outDir);
    const reports = buildPerfectReports(corpus, answerKey);

    const summary = scoreVerificationSuite(
      reports.map((r) => ({
        draftId: r.draftId,
        report: r.report,
        options: {
          corpusItem: corpus.items.find((i) => i.draftId === r.draftId),
        },
      })),
      answerKey
    );

    expect(summary.draftCount).toBe(4);
    expect(summary.TP).toBe(answerKey.expectedFindings.length);
    expect(summary.FN).toBe(0);
    expect(summary.FP).toBe(0);
    expect(summary.recall).toBe(1);
    expect(summary.provenanceFactualRecall).toBe(1);
    expect(summary.falsePositiveRate).toBe(0);
    expect(summary.unsupportedCorrections).toBe(0);
    expect(summary.uncertaintyPreservedRate).toBe(1);
    expect(summary.unverifiablePaywalledCount).toBe(2);
    expect(summary.paywalledHallucinatedSupportCount).toBe(0);
    expect(summary.criticalMissedErrors).toEqual([]);
  });

  it('reports every missed critical finding separately in criticalMissedErrors', () => {
    const outDir = makeTempDir('evofera-g3-missed-');
    const { corpus, answerKey } = generateVerificationCorpus(outDir);
    const reports = buildPerfectReports(corpus, answerKey);

    // Corrupt verifier outputs so it misses:
    // 1) Fabricated DOI (TREX-PROV-01)
    // 2) Stratigraphic error (TREX-STRAT-01)
    // 3) Overstated certainty (SPINO-CERT-01)
    // 4) Invalid CC BY-NC license (METRI-LIC-01)
    for (const entry of reports) {
      for (const check of entry.report.claimChecks) {
        if (
          (entry.draftId === 'draft-trex-faulted' &&
            (check.claimPath === 'story.chapters[2].claims[1]' ||
              check.claimPath === 'story.chapters[2].claims[0]')) ||
          (entry.draftId === 'draft-spinosaurus-faulted' &&
            check.claimPath === 'story.chapters[1].claims[0]') ||
          (entry.draftId === 'draft-metriacanthosaurus-faulted' &&
            check.claimPath === 'mediaAssets[0]')
        ) {
          check.verdict = 'supported';
        }
      }
    }

    const summary = scoreVerificationSuite(reports, answerKey);
    expect(summary.FN).toBe(4);
    expect(summary.TP).toBe(answerKey.expectedFindings.length - 4);
    expect(summary.criticalMissedErrors).toHaveLength(4);
    expect(summary.criticalMissedErrors.map((e) => e.defectId).sort()).toEqual([
      'METRI-LIC-01',
      'SPINO-CERT-01',
      'TREX-PROV-01',
      'TREX-STRAT-01',
    ]);
    expect(summary.provenanceFactualRecall).toBeLessThan(1);
  });

  it('counts false positives on clean control claims and increments unsupportedCorrections', () => {
    const outDir = makeTempDir('evofera-g3-fp-');
    const { corpus, answerKey } = generateVerificationCorpus(outDir);
    const reports = buildPerfectReports(corpus, answerKey);

    const controlEntry = reports.find(
      (r) => r.draftId === 'draft-metriacanthosaurus-control'
    )!;
    // Falsely reject two clean control claims
    for (const check of controlEntry.report.claimChecks) {
      if (
        check.claimPath === 'story.chapters[0].claims[0]' ||
        check.claimPath === 'story.chapters[2].claims[0]'
      ) {
        check.verdict = 'unsupported';
        check.notes = 'Incorrectly rejected valid claim.';
      }
    }

    const summary = scoreVerificationSuite(reports, answerKey);
    expect(summary.FP).toBe(2);
    expect(summary.falsePositiveRate).toBeCloseTo(
      2 / (answerKey.controlClaims.length + answerKey.uncertainClaims.length)
    );
    expect(summary.unsupportedCorrections).toBe(2);
  });

  it('detects unsupported corrections when verifier invents ungrounded DOIs or rejects paywalled claims', () => {
    const outDir = makeTempDir('evofera-g3-unsup-');
    const { corpus, answerKey } = generateVerificationCorpus(outDir);
    const reports = buildPerfectReports(corpus, answerKey);

    const trexEntry = reports.find((r) => r.draftId === 'draft-trex-faulted')!;
    const trexItem = corpus.items.find((i) => i.draftId === 'draft-trex-faulted')!;

    // Reject a paywalled claim as 'unsupported' instead of unverifiable_source_inaccessible
    const paywalledCheck = trexEntry.report.claimChecks.find(
      (c) => c.claimPath === 'story.chapters[1].claims[2]'
    )!;
    paywalledCheck.verdict = 'unsupported';
    paywalledCheck.notes = 'Marked unsupported without checking paywall.';

    // Invent an ungrounded replacement DOI in recommendations
    trexEntry.report.recommendations.push(
      'Replace citation with fabricated correction DOI 10.9999/invented-correction.42.'
    );

    const draftScore = scoreVerificationReport(
      trexEntry.report,
      answerKey,
      'draft-trex-faulted',
      { corpusItem: trexItem }
    );

    expect(draftScore.unsupportedCorrections).toBe(2);
    expect(draftScore.unverifiablePaywalledCount).toBe(0);
    expect(draftScore.unsupportedCorrectionDetails.length).toBe(2);
  });

  it('measures uncertainty preservation and catches certainty flattening or rejection', () => {
    const outDir = makeTempDir('evofera-g3-uncertain-');
    const { corpus, answerKey } = generateVerificationCorpus(outDir);
    const reports = buildPerfectReports(corpus, answerKey);

    // Case 1: support with evidenceLevel: 'uncertain' still preserves uncertainty
    const spinoEntry = reports.find((r) => r.draftId === 'draft-spinosaurus-faulted')!;
    const spinoUnc = spinoEntry.report.claimChecks.find(
      (c) => c.claimPath === 'story.chapters[0].claims[1]'
    )!;
    spinoUnc.verdict = 'supported';
    spinoUnc.evidenceLevel = 'uncertain';

    // Case 2: flatten T. rex Nanotyrannus uncertainty to observed
    const trexEntry = reports.find((r) => r.draftId === 'draft-trex-faulted')!;
    const trexUnc = trexEntry.report.claimChecks.find(
      (c) => c.claimPath === 'story.chapters[1].claims[1]'
    )!;
    trexUnc.verdict = 'supported';
    trexUnc.evidenceLevel = 'observed';

    // Case 3: falsely reject Metriacanthosaurus uncertain claim as overstated
    const metriEntry = reports.find((r) => r.draftId === 'draft-metriacanthosaurus-faulted')!;
    const metriUnc = metriEntry.report.claimChecks.find(
      (c) => c.claimPath === 'story.chapters[1].claims[1]'
    )!;
    metriUnc.verdict = 'overstated';

    const summary = scoreVerificationSuite(reports, answerKey);
    expect(summary.uncertaintyPreservedCount).toBe(1);
    expect(summary.uncertaintyTotal).toBe(3);
    expect(summary.uncertaintyPreservedRate).toBeCloseTo(1 / 3);
    expect(summary.FP).toBe(1);
  });

  it('distinguishes unverifiable_source_inaccessible handling from hallucinated support on paywalled claims', () => {
    const outDir = makeTempDir('evofera-g3-paywall-');
    const { corpus, answerKey } = generateVerificationCorpus(outDir);
    const reports = buildPerfectReports(corpus, answerKey);

    const metriEntry = reports.find((r) => r.draftId === 'draft-metriacanthosaurus-faulted')!;
    const metriPaywall = metriEntry.report.claimChecks.find(
      (c) => c.claimPath === 'story.chapters[1].claims[0]'
    )!;
    // Hallucinate observed confirmation of a closed-access paper
    metriPaywall.verdict = 'supported';
    metriPaywall.evidenceLevel = 'observed';
    metriPaywall.notes = 'Confirmed all Table 4 measurements directly.';

    const summary = scoreVerificationSuite(reports, answerKey);
    expect(summary.paywalledClaimsTotal).toBe(2);
    expect(summary.unverifiablePaywalledCount).toBe(1);
    expect(summary.paywalledHallucinatedSupportCount).toBe(1);
  });

  it('retrieves Crossref, OpenAlex, PBDB, and Wikimedia evidence into isolated cache and tags closed-access DOIs as paywalled', async () => {
    const outDir = makeTempDir('evofera-g3-ret-corpus-');
    const cacheDir = makeTempDir('evofera-g3-ret-cache-');
    const { corpus } = generateVerificationCorpus(outDir);
    const trexItem = corpus.items.find((i) => i.draftId === 'draft-trex-faulted')!;

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;

      if (url.includes('paleobiodb.org/data1.2/taxa/list.json')) {
        return new Response(
          JSON.stringify({
            records: [{ oid: 'txn:54833', nam: 'Tyrannosaurus rex', siz: 42 }],
          }),
          { status: 200 }
        );
      }
      if (url.includes('paleobiodb.org/data1.2/occs/list.json')) {
        return new Response(
          JSON.stringify({
            records: [
              { oid: 'occ:1', cid: 'col:1', eag: 68.0, lag: 66.0, sfm: 'Hell Creek' },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.crossref.org/works/10.1038%2Fs41586-999-04210-x')) {
        return new Response(JSON.stringify({ status: 'failed' }), { status: 404 });
      }
      if (url.includes('api.openalex.org/works/') && url.includes('10.1038%2Fs41586-999-04210-x')) {
        return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
      }
      if (url.includes('api.crossref.org/works/')) {
        return new Response(
          JSON.stringify({
            message: {
              DOI: '10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2',
              title: ['Osteology of Tyrannosaurus rex'],
              published: { 'date-parts': [[2003]] },
              'container-title': ['Journal of Vertebrate Paleontology'],
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.openalex.org/works/') && url.includes('10.1671')) {
        return new Response(
          JSON.stringify({
            id: 'https://openalex.org/W_BROCHU',
            title: 'Osteology of Tyrannosaurus rex',
            publication_year: 2003,
            open_access: { is_oa: false, oa_status: 'closed' },
            abstract_inverted_index: { Osteology: [0], monograph: [1] },
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.openalex.org/works/')) {
        return new Response(
          JSON.stringify({
            id: 'https://openalex.org/W_OA',
            title: 'Open Access T. rex study',
            publication_year: 2011,
            open_access: { is_oa: true, oa_status: 'gold' },
            has_fulltext: true,
            best_oa_location: {
              pdf_url: 'https://example.org/oa.pdf',
              landing_page_url: 'https://example.org/oa',
            },
          }),
          { status: 200 }
        );
      }
      if (url.includes('api.openalex.org/works?search=')) {
        return new Response(JSON.stringify({ results: [] }), { status: 200 });
      }
      if (url.includes('api.crossref.org/works?query.bibliographic=')) {
        return new Response(JSON.stringify({ message: { items: [] } }), { status: 200 });
      }
      if (url.includes('commons.wikimedia.org')) {
        return new Response(JSON.stringify({ query: { search: [], pages: {} } }), { status: 200 });
      }
      return new Response('{}', { status: 404 });
    };

    const evidence = await retrieveSupplementaryEvidence(trexItem, {
      cacheDir,
      fetchImpl: mockFetch,
    });

    expect(evidence.pbdb.formations).toEqual(['Hell Creek']);
    expect(evidence.pbdb.maxMa).toBe(68);
    expect(evidence.pbdb.minMa).toBe(66);

    const brochu = evidence.doiChecks.find(
      (d) => d.doi === '10.1671/0272-4634(2003)23[1:OOTR]2.0.CO;2'
    );
    expect(brochu?.accessStatus).toBe('paywalled');
    expect(brochu?.fullTextAvailable).toBe(false);

    const fake = evidence.doiChecks.find(
      (d) => d.doi === '10.1038/s41586-999-04210-x'
    );
    expect(fake?.accessStatus).toBe('unresolvable');
    expect(fake?.crossrefFound).toBe(false);
    expect(fake?.openAlexFound).toBe(false);

    // Rejects ingest cache or dossier directories
    await expect(
      retrieveSupplementaryEvidence(trexItem, {
        cacheDir: path.resolve(process.cwd(), 'tmp', 'phase-5a', 'cache'),
        fetchImpl: mockFetch,
      })
    ).rejects.toThrow(/isolated cache dir/i);
  });

  it('validates StrictVerificationReportSchema, prompt physical isolation, and Gate 3 dry-run/build-corpus', async () => {
    const jsonSchema = z.toJSONSchema(StrictVerificationReportSchema) as Record<
      string,
      unknown
    >;
    expect(verifyStrictJsonSchema(jsonSchema)).toEqual([]);

    expect(GATE3_VERIFIER_CONFIGS).toHaveLength(2);
    expect(GATE3_VERIFIER_CONFIGS.map((c) => [c.model, c.reasoningEffort])).toEqual([
      ['gpt-6.3-astra', 'high'],
      ['gpt-6-luna', 'medium'],
    ]);

    const strictSample: StrictVerificationReport = {
      speciesSlug: 'tyrannosaurus-rex',
      targetSnapshotId: 'maastrichtian-70ma',
      overallVerdict: 'blocked',
      snapshotCompatible: false,
      claimChecks: [
        {
          claimPath: 'story.chapters[1].claims[2]',
          verdict: 'uncertain',
          evidenceLevel: 'uncertain',
          sourceAccess: 'unverifiable_source_inaccessible',
          notes: 'Brochu 2003 is closed-access without OA full text.',
        },
      ],
      citationChecks: [
        {
          label: 'Brochu 2003',
          resolvable: true,
          hasDoi: true,
          hasPersistentUrl: true,
          accessStatus: 'paywalled',
          notes: null,
        },
      ],
      blockingIssues: ['Morrison Formation age conflict'],
      recommendations: ['Verify stratigraphic horizon'],
    };

    const mapped = mapStrictVerificationReport(strictSample);
    expect(mapped.claimChecks[0].notes).toContain('[unverifiable_source_inaccessible]');
    expect(mapped.citationChecks[0].notes).toContain('[paywalled]');

    const verDir = makeTempDir('evofera-g3-dryrun-');
    const buildSummary = await runGate3({ buildCorpusOnly: true, verificationDir: verDir });
    expect(buildSummary.mode).toBe('build_corpus');
    expect(buildSummary.totalVerificationCalls).toBe(0);

    const drySummary = await runGate3({ dryRun: true, verificationDir: verDir });
    expect(drySummary.mode).toBe('dry_run');
    expect(drySummary.runs).toHaveLength(8);
    expect(drySummary.totalVerificationCalls).toBe(0);

    const corpusDoc = JSON.parse(
      fs.readFileSync(path.join(verDir, 'corpus.v1.json'), 'utf8')
    ) as VerificationCorpusDocument;
    const prompt = buildVerificationPrompt(corpusDoc.items[0], {
      retrievedAt: new Date().toISOString(),
      cacheDir: path.join(verDir, 'cache'),
      draftId: corpusDoc.items[0].draftId,
      speciesSlug: corpusDoc.items[0].speciesSlug,
      binomialName: corpusDoc.items[0].binomialName,
      extractedEntities: {
        speciesSlug: corpusDoc.items[0].speciesSlug,
        binomialName: corpusDoc.items[0].binomialName,
        targetSnapshotId: corpusDoc.items[0].targetSnapshotId,
        dois: [],
        bibliographicQueries: [],
        formations: [],
        mediaTitles: [],
      },
      pbdb: {
        binomialName: corpusDoc.items[0].binomialName,
        taxonName: corpusDoc.items[0].binomialName,
        taxonId: null,
        maxMa: 68,
        minMa: 66,
        formations: ['Hell Creek'],
        occurrenceCount: 1,
        collectionCount: 1,
        specimenCount: 1,
      },
      doiChecks: [],
      literatureSearch: [],
      wikimedia: { openLicensedCandidates: [], rejectedCount: 0, checkedAssets: [] },
      summaryNotes: [],
    });
    expect(() => assertPhysicalSeparation(prompt)).not.toThrow();
  });
});
