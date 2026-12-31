import type { DnsLookupFn } from '../../../scripts/research/ingest/primary-fetch';
import type {
  HeadlessRunner,
  HeadlessRunnerHealth,
  HeadlessRunnerRequest,
  HeadlessRunnerResult,
} from '../../../scripts/research/runners/types';
import type { StrictSynthesisDraft } from '../../../scripts/research/schemas/draft';
import type { StrictSpanishLocalization } from '../../../scripts/research/schemas/localization';
import { verifyStrictJsonSchema } from '../../../scripts/research/schemas/strict';
import type { StrictVerificationReport } from '../../../scripts/research/schemas/verification';

export const publicDnsLookup: DnsLookupFn = async () => [
  { address: '93.184.216.34', family: 4 },
];

export function createFixtureFetchImpl(options: {
  sparseTaxon?: boolean;
  failTaxon?: string;
} = {}): typeof fetch {
  return (async (input: string | URL) => {
    const url = String(input);

    if (
      url.includes('paleobiodb.org/data1.2/taxa/list.json') ||
      url.includes('paleobiodb.org/data1.2/taxa/single.json')
    ) {
      const nameMatch = url.match(/name=([^&]+)/);
      const name = decodeURIComponent(nameMatch?.[1] ?? 'Allosaurus fragilis');
      if (name.toLowerCase().includes('velociraptor')) {
        return new Response(
          JSON.stringify({ records: [{ nam: 'Velociraptor mongoliensis', tno: 999 }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (name.toLowerCase().includes('giganotosaurus')) {
        return new Response(
          JSON.stringify({ records: [{ nam: 'Giganotosaurus carolinii', tno: 998 }] }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({ records: [{ nam: name, tno: 38613 }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.includes('paleobiodb.org/data1.2/occs/list.json')) {
      if (url.toLowerCase().includes('velociraptor')) {
        const records = [1, 2, 3].map((i) => ({
          oid: String(5000 + i),
          cid: String(6000 + i),
          tna: 'Velociraptor mongoliensis',
          cc2: 'MN',
          stp: 'Mongolia',
          sfm: 'Djadokhta Formation',
          eag: 75,
          lag: 71,
          lng: 103.5,
          lat: 44.1,
          pln: 98.0,
          pla: 42.0,
        }));
        return new Response(JSON.stringify({ records }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }

      if (url.toLowerCase().includes('giganotosaurus')) {
        const records = [1, 2, 3].map((i) => ({
          oid: String(7000 + i),
          cid: String(8000 + i),
          tna: 'Giganotosaurus carolinii',
          cc2: 'AR',
          stp: 'Neuquen',
          sfm: 'Candeleros Formation',
          eag: 67.5,
          lag: 66.5,
          lng: -68.9,
          lat: -39.2,
          pln: -40.0,
          pla: -38.0,
        }));
        return new Response(JSON.stringify({ records }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }

      if (options.sparseTaxon || url.toLowerCase().includes('alioramus') || url.toLowerCase().includes('tyrannosaurus')) {
        const isTrex = url.toLowerCase().includes('tyrannosaurus');
        return new Response(
          JSON.stringify({
            records: [
              {
                oid: '9001',
                cid: '9101',
                tna: isTrex ? 'Tyrannosaurus rex' : 'Alioramus altai',
                cc2: 'US',
                stp: 'MT',
                sfm: 'Hell Creek Formation',
                eag: 67.5,
                lag: 66.5,
                lng: -106.2,
                lat: 47.7,
                pln: -88.0,
                pla: 49.0,
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          records: [
            {
              oid: '101',
              cid: '201',
              tna: 'Allosaurus fragilis',
              cc2: 'US',
              stp: 'WY',
              sfm: 'Morrison Formation',
              eag: 154,
              lag: 149,
              lng: -109.5,
              lat: 40.4,
              pln: -52.0,
              pla: 36.0,
            },
            {
              oid: '102',
              cid: '202',
              tna: 'Allosaurus fragilis',
              cc2: 'US',
              stp: 'UT',
              sfm: 'Morrison Formation',
              eag: 153,
              lag: 150,
              lng: -109.4,
              lat: 40.3,
              pln: -51.5,
              pla: 35.8,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/colls/list.json')) {
      return new Response(
        JSON.stringify({
          records: [
            {
              cid: '201',
              cc2: 'US',
              stp: 'WY',
              sfm: 'Morrison Formation',
              eag: 154,
              lag: 149,
              lng: -109.5,
              lat: 40.4,
              pln: -52.0,
              pla: 36.0,
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('paleobiodb.org/data1.2/specs/list.json')) {
      if (options.sparseTaxon || url.toLowerCase().includes('alioramus')) {
        return new Response(JSON.stringify({ records: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          records: [
            {
              spid: '301',
              idn: 'USNM 4734',
              oid: '101',
              cid: '201',
              sfm: 'Morrison Formation',
              eag: 154,
              lag: 149,
              lng: -109.5,
              lat: 40.4,
              stp: 'CO',
              cc2: 'US',
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('api.openalex.org/works')) {
      const searchMatch = url.match(/search=([^&]+)/);
      const queryText = decodeURIComponent(searchMatch?.[1] ?? 'Allosaurus fragilis').replace(/["']/g, '');
      return new Response(
        JSON.stringify({
          results: [
            {
              id: 'https://openalex.org/W123456',
              doi: 'https://doi.org/10.1038/evofera-test-1',
              title: `Osteology and paleobiology of ${queryText}`,
              publication_year: 2020,
              open_access: { is_oa: true, oa_status: 'gold' },
              best_oa_location: {
                landing_page_url: 'https://example.org/papers/theropod-osteology',
                pdf_url: null,
              },
              abstract_inverted_index: {
                Allosaurus: [0],
                fragilis: [1],
                Alioramus: [2],
                altai: [3],
                Tyrannosaurus: [4],
                rex: [5],
                specimens: [6],
                preserve: [7],
                diagnostic: [8],
                cranial: [9],
                features: [10],
                in: [11],
                Morrison: [12],
                and: [13],
                Hell: [14],
                Creek: [15],
                formations: [16],
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('api.crossref.org/works')) {
      const queryMatch = url.match(/query=([^&]+)/);
      const queryText = decodeURIComponent(queryMatch?.[1] ?? 'Allosaurus fragilis').replace(/["']/g, '');
      return new Response(
        JSON.stringify({
          message: {
            items: [
              {
                DOI: '10.1038/evofera-test-1',
                title: [`Osteology and paleobiology of ${queryText}`],
                URL: 'https://doi.org/10.1038/evofera-test-1',
                published: { 'date-parts': [[2020]] },
              },
            ],
            DOI: '10.1038/evofera-test-1',
            title: [`Osteology and paleobiology of ${queryText}`],
            URL: 'https://doi.org/10.1038/evofera-test-1',
            'container-title': ['Journal of Vertebrate Paleontology'],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('europepmc/webservices/rest/search')) {
      const queryMatch = url.match(/query=([^&]+)/);
      const queryText = decodeURIComponent(queryMatch?.[1] ?? 'Allosaurus fragilis').replace(/["']/g, '');
      return new Response(
        JSON.stringify({
          resultList: {
            result: [
              {
                title: `Fossil review of ${queryText}`,
                doi: '10.1038/evofera-test-1',
                pubYear: '2020',
                isOpenAccess: 'Y',
                abstractText:
                  'Diagnostic cranial features are observed in Allosaurus fragilis, Alioramus altai, and Tyrannosaurus rex specimens from Morrison and Hell Creek formations.',
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('commons.wikimedia.org') || url.includes('api.phylopic.org')) {
      return new Response(
        JSON.stringify({ query: { search: [] }, _embedded: { items: [] } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }

    if (url.includes('example.org/papers/') || url.includes('doi.org/')) {
      return new Response(
        '<html><body><h1>Theropod Osteology</h1><p>Diagnostic cranial and postcranial specimens from the Morrison Formation (154-149 Ma) and Hell Creek Formation (68-66 Ma) support cautious ecological interpretations.</p></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } }
      );
    }

    if (url.includes('paleobiodb.org/classic/')) {
      return new Response(
        '<html><body><p>Paleobiology Database Specimen Record USNM 4734 Morrison Formation.</p></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } }
      );
    }

    if (options.failTaxon && url.includes(options.failTaxon)) {
      return new Response('Not found', { status: 404 });
    }

    return new Response('<html><body><p>Primary source record.</p></body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  }) as typeof fetch;
}

export function buildStrictDraftForPrompt(prompt: string): StrictSynthesisDraft {
  const slugMatch = prompt.match(/speciesSlug="([a-z0-9-]+)"/);
  const snapMatch = prompt.match(/targetSnapshotId="([a-z0-9-]+)"/);
  const regionMatch = prompt.match(/targetRegionSlug="([a-z0-9-]+)"/);
  const slug = slugMatch?.[1] ?? 'allosaurus-fragilis';
  const snapshotId = snapMatch?.[1] ?? 'late-jurassic-150ma';
  const regionSlug = regionMatch?.[1] ?? 'morrison-basin';
  const isSparse = slug.includes('alioramus');
  const ageRange: [number, number] =
    snapshotId === 'maastrichtian-70ma' ? [68, 66] : [154, 149];

  const cit = {
    label: 'Theropod Osteology 2020',
    url: 'https://example.org/papers/theropod-osteology',
    doi: '10.1038/evofera-test-1',
    year: 2020,
  };

  return {
    speciesSlug: slug,
    targetSnapshotId: snapshotId,
    summary: {
      slug,
      binomialName: slug
        .split('-')
        .map((p, i) => (i === 0 ? `${p[0].toUpperCase()}${p.slice(1)}` : p))
        .join(' '),
      commonLabel: null,
      nameDetails: null,
      cladeLabel: { en: 'Theropoda', es: null },
      dietCategory: 'carnivore',
      ageRangeMa: ageRange,
      regionSlugs: [regionSlug],
      hook: { en: 'Cautiously documented theropod from fossil beds.', es: null },
      wowFact: null,
      quickStats: null,
      distinguishingFeature: { en: 'Diagnostic cranial ridges and teeth.', es: null },
      ecologicalSummary: { en: 'Predator within floodplain ecosystems.', es: null },
      heroMediaId: null,
      silhouetteMediaId: null,
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'provisional',
        evidenceBasis: { en: 'PBDB occurrences and open literature.', es: null },
        citations: [cit],
        notes: null,
      },
    },
    story: {
      speciesSlug: slug,
      subtitle: { en: 'Fossil record overview', es: null },
      overview: { en: 'Overview grounded in recovered specimens.', es: null },
      heroWidgets: null,
      chapters: [
        {
          id: 'fossil-record-chapter',
          kind: 'fossil_evidence',
          title: { en: 'Fossil record', es: null },
          shortTitle: null,
          summary: { en: 'Summary of preserved remains.', es: null },
          claims: [
            {
              text: {
                en: isSparse
                  ? 'Known from fragmentary remains (~1 specimen) requiring cautious interpretation.'
                  : 'Diagnostic cranial remains are preserved (~10% completeness variation).',
                es: null,
              },
              evidenceLevel: isSparse ? 'uncertain' : 'observed',
              verificationState: 'provisional',
              citations: [cit],
            },
          ],
          mediaId: null,
          widgets: null,
          narrative: null,
          comparison: null,
          evidenceBreakdown: null,
          timelineSequence: null,
          ontogeny: null,
          biomechanics: null,
          ecology: null,
          fossilEvidence: {
            recoveredSummary: { en: 'Recovered cranial and axial material.', es: null },
            reconstructedSummary: { en: 'Soft tissues are inferred.', es: null },
            specimenIds: isSparse ? [] : [`${slug}-usnm-4734`],
          },
          adaptiveTrait: null,
        },
      ],
    },
    specimens: isSparse
      ? []
      : [
          {
            id: `${slug}-usnm-4734`,
            catalogNumber: 'USNM 4734',
            nickname: null,
            speciesSlug: slug,
            repository: 'Smithsonian NMNH',
            localityLabel: { en: 'Colorado, USA', es: null },
            formation: 'Morrison Formation',
            ageRangeMa: ageRange,
            localityPrecision: 'county',
            coordinatesLonLat: [-109.5, 40.4],
            coordinateProvenance: {
              basis: 'pbdb_verified',
              sourceUrl: 'https://example.org/papers/theropod-osteology',
              note: 'Grounded in retrieved literature and PBDB.',
            },
            preservedMaterial: { en: 'Partial skeleton.', es: null },
            reconstructedNote: { en: 'Missing elements inferred from relatives.', es: null },
            revealsNote: { en: 'Documents pelvic and cranial anatomy.', es: null },
            mediaId: null,
            scientificEvaluation: {
              status: 'observed',
              verificationState: 'provisional',
              evidenceBasis: { en: 'Museum specimen record.', es: null },
              citations: [cit],
              notes: null,
            },
          },
        ],
    citations: [cit],
  };
}

export function buildStrictVerificationForPrompt(
  prompt: string,
  verdict: 'pass' | 'pass_with_caveats' | 'needs_revision' = 'pass',
  followUpRequests: StrictVerificationReport['followUpRequests'] = null
): StrictVerificationReport {
  const slug = prompt.match(/speciesSlug="([a-z0-9-]+)"/)?.[1] ?? 'allosaurus-fragilis';
  const snap = prompt.match(/targetSnapshotId="([a-z0-9-]+)"/)?.[1] ?? 'late-jurassic-150ma';
  const expectedMatch = prompt.match(
    /=== EXPECTED CLAIM PATHS .*?===\n([\s\S]*?)\n=== END EXPECTED CLAIM PATHS ===/
  );
  const expectedPaths = (expectedMatch?.[1] ?? '- summary.scientificEvaluation')
    .split('\n')
    .map((line) => line.replace(/^- /, '').trim())
    .filter((line) => line.length > 0);

  const summaryMatch = prompt.match(
    /<untrusted_evidence source_id="verify-retrieval-summary"[^>]*>\n([\s\S]*?)\n<\/untrusted_evidence>/
  );
  let sourceIds = ['source-1'];
  if (summaryMatch?.[1]) {
    try {
      const parsed = JSON.parse(summaryMatch[1]) as {
        sourcesManifest?: Array<{ id: string }>;
      };
      if (parsed.sourcesManifest && parsed.sourcesManifest.length > 0) {
        sourceIds = parsed.sourcesManifest.map((s) => s.id);
      }
    } catch {
      // Fallback to default sourceIds.
    }
  }

  return {
    speciesSlug: slug,
    targetSnapshotId: snap,
    verdict,
    snapshotCompatible: true,
    geoCompatible: true,
    sourceAccess: sourceIds.map((id) => ({
      sourceId: id,
      url: 'https://example.org/papers/theropod-osteology',
      accessStatus: 'open_access',
      retrievedContentLevel: 'full_text',
      inspected: true,
      note: 'Inspected open source.',
    })),
    inspectedSourceIds: sourceIds,
    claimChecks: expectedPaths.map((claimPath) => ({
      claimPath,
      verificationStatus:
        verdict === 'needs_revision' ? 'overstated_certainty' : 'verified_supported',
      currentEvidenceLevel: 'observed',
      recommendedEvidenceLevel:
        verdict === 'needs_revision' ? 'inferred' : 'observed',
      inspectedSourceIds: sourceIds,
      notes:
        verdict === 'needs_revision'
          ? 'Downgrade certainty to inferred.'
          : 'Supported by inspected sources.',
    })),
    followUpRequests,
    blockingIssues: [],
    recommendations: [],
  };
}

export function buildStrictLocalizationForPrompt(prompt: string): StrictSpanishLocalization {
  const jsonStart = prompt.indexOf('{');
  const payload = JSON.parse(prompt.slice(jsonStart)) as {
    speciesSlug: string;
    summary: {
      commonLabel: string | null;
      nameDetails: {
        pronunciation: string;
        meaning: string;
        etymologyNote: string | null;
      } | null;
      cladeLabel: string;
      hook: string;
      wowFact: string | null;
      quickStats: Array<{ label: string; value: string; analogy: string | null }> | null;
      distinguishingFeature: string;
      ecologicalSummary: string;
      scientificEvaluationEvidenceBasis: string;
      scientificEvaluationNotes: string | null;
    };
    story: {
      subtitle: string;
      overview: string;
      heroWidgets: Array<{
        id: string;
        kind: string;
        scaleComparison: { title: string; analogyText: string; note: string | null } | null;
        rangeMeter: {
          title: string;
          unit: string;
          entries: Array<{ label: string; analogy: string | null; sourceNote: string | null }>;
          note: string | null;
        } | null;
        growthArc: {
          title: string;
          unitLabel: string;
          stages: Array<{ label: string; ageLabel: string | null; sizeLabel: string; detail: string }>;
          debateNote: string | null;
        } | null;
        completenessMatrix: {
          title: string;
          specimenLabel: string | null;
          zones: Array<{ note: string | null }>;
          summaryNote: string | null;
        } | null;
        revealCard: { prompt: string; reveal: string; analogy: string | null } | null;
        statCallout: { headline: string; subtext: string } | null;
      }> | null;
      chapters: Array<{
        id: string;
        kind: string;
        title: string;
        shortTitle: string | null;
        summary: string;
        claims: Array<{ text: string; evidenceLevel: string }>;
        widgets: Array<{
          id: string;
          kind: string;
          scaleComparison: { title: string; analogyText: string; note: string | null } | null;
          rangeMeter: {
            title: string;
            unit: string;
            entries: Array<{ label: string; analogy: string | null; sourceNote: string | null }>;
            note: string | null;
          } | null;
          growthArc: {
            title: string;
            unitLabel: string;
            stages: Array<{ label: string; ageLabel: string | null; sizeLabel: string; detail: string }>;
            debateNote: string | null;
          } | null;
          completenessMatrix: {
            title: string;
            specimenLabel: string | null;
            zones: Array<{ note: string | null }>;
            summaryNote: string | null;
          } | null;
          revealCard: { prompt: string; reveal: string; analogy: string | null } | null;
          statCallout: { headline: string; subtext: string } | null;
        }> | null;
        body: string | null;
        items: Array<{ label: string; metric: string; detail: string }> | null;
        preservedElements: string | null;
        inferredElements: string | null;
        uncertainQuestions: string | null;
        timelineStages: Array<{ label: string; detail: string }> | null;
        ontogenyStages: Array<{ stageName: string; estimatedSize: string; notes: string }> | null;
        measurements: Array<{ label: string; value: string; method: string }> | null;
        coexistingTaxaNote: string | null;
        recoveredSummary: string | null;
        reconstructedSummary: string | null;
        traitName: string | null;
        evolutionaryContext: string | null;
      }>;
    };
    specimens: Array<{
      id: string;
      catalogNumber: string;
      localityLabel: string;
      preservedMaterial: string;
      reconstructedNote: string;
      revealsNote: string;
      scientificEvaluationEvidenceBasis: string;
      scientificEvaluationNotes: string | null;
    }>;
    mediaAssets: Array<{
      id: string;
      alt: string;
      caption: string | null;
      attributionText: string;
      rightsNotes: string | null;
      scientificEvaluationEvidenceBasis: string;
      scientificEvaluationNotes: string | null;
    }>;
  };

  const translateKeepUnits = (text: string): string =>
    text
      .replace(/Tyrannosaurus rex/g, 'Tyrannosaurus rex')
      .replace(/Allosaurus fragilis/g, 'Allosaurus fragilis')
      .replace(/uncertain/gi, 'incierto')
      .replace(/cautious/gi, 'cauteloso')
      .replace(/estimated/gi, 'estimado')
      .replace(/may/gi, 'podría')
      .replace(/likely/gi, 'probable')
      .replace(/inferred/gi, 'inferido')
      .concat(' (en español)');

  const translateWidgets = (
    widgets: typeof payload.story.heroWidgets
  ): StrictSpanishLocalization['story']['heroWidgets'] =>
    widgets
      ? widgets.map((w) => ({
          id: w.id,
          scaleComparison: w.scaleComparison
            ? {
                title: translateKeepUnits(w.scaleComparison.title),
                analogyText: translateKeepUnits(w.scaleComparison.analogyText),
                note: w.scaleComparison.note
                  ? translateKeepUnits(w.scaleComparison.note)
                  : null,
              }
            : null,
          rangeMeter: w.rangeMeter
            ? {
                title: translateKeepUnits(w.rangeMeter.title),
                unit: w.rangeMeter.unit,
                entries: w.rangeMeter.entries.map((e) => ({
                  label: translateKeepUnits(e.label),
                  analogy: e.analogy ? translateKeepUnits(e.analogy) : null,
                  sourceNote: e.sourceNote ? translateKeepUnits(e.sourceNote) : null,
                })),
                note: w.rangeMeter.note ? translateKeepUnits(w.rangeMeter.note) : null,
              }
            : null,
          growthArc: w.growthArc
            ? {
                title: translateKeepUnits(w.growthArc.title),
                unitLabel: translateKeepUnits(w.growthArc.unitLabel),
                stages: w.growthArc.stages.map((s) => ({
                  label: translateKeepUnits(s.label),
                  ageLabel: s.ageLabel ? translateKeepUnits(s.ageLabel) : null,
                  sizeLabel: translateKeepUnits(s.sizeLabel),
                  detail: translateKeepUnits(s.detail),
                })),
                debateNote: w.growthArc.debateNote
                  ? translateKeepUnits(w.growthArc.debateNote)
                  : null,
              }
            : null,
          completenessMatrix: w.completenessMatrix
            ? {
                title: translateKeepUnits(w.completenessMatrix.title),
                specimenLabel: w.completenessMatrix.specimenLabel
                  ? translateKeepUnits(w.completenessMatrix.specimenLabel)
                  : null,
                zones: w.completenessMatrix.zones.map((z) => ({
                  note: z.note ? translateKeepUnits(z.note) : null,
                })),
                summaryNote: w.completenessMatrix.summaryNote
                  ? translateKeepUnits(w.completenessMatrix.summaryNote)
                  : null,
              }
            : null,
          revealCard: w.revealCard
            ? {
                prompt: translateKeepUnits(w.revealCard.prompt),
                reveal: translateKeepUnits(w.revealCard.reveal),
                analogy: w.revealCard.analogy
                  ? translateKeepUnits(w.revealCard.analogy)
                  : null,
              }
            : null,
          statCallout: w.statCallout
            ? {
                headline: translateKeepUnits(w.statCallout.headline),
                subtext: translateKeepUnits(w.statCallout.subtext),
              }
            : null,
        }))
      : null;

  return {
    speciesSlug: payload.speciesSlug,
    summary: {
      commonLabel: payload.summary.commonLabel
        ? translateKeepUnits(payload.summary.commonLabel)
        : null,
      nameDetails: payload.summary.nameDetails
        ? {
            pronunciation: translateKeepUnits(payload.summary.nameDetails.pronunciation),
            meaning: translateKeepUnits(payload.summary.nameDetails.meaning),
            etymologyNote: payload.summary.nameDetails.etymologyNote
              ? translateKeepUnits(payload.summary.nameDetails.etymologyNote)
              : null,
          }
        : null,
      cladeLabel: translateKeepUnits(payload.summary.cladeLabel),
      hook: translateKeepUnits(payload.summary.hook),
      wowFact: payload.summary.wowFact
        ? translateKeepUnits(payload.summary.wowFact)
        : null,
      quickStats: payload.summary.quickStats
        ? payload.summary.quickStats.map((st) => ({
            label: translateKeepUnits(st.label),
            value: translateKeepUnits(st.value),
            analogy: st.analogy ? translateKeepUnits(st.analogy) : null,
          }))
        : null,
      distinguishingFeature: translateKeepUnits(payload.summary.distinguishingFeature),
      ecologicalSummary: translateKeepUnits(payload.summary.ecologicalSummary),
      scientificEvaluationEvidenceBasis: translateKeepUnits(
        payload.summary.scientificEvaluationEvidenceBasis
      ),
      scientificEvaluationNotes: payload.summary.scientificEvaluationNotes
        ? translateKeepUnits(payload.summary.scientificEvaluationNotes)
        : null,
    },
    story: {
      subtitle: translateKeepUnits(payload.story.subtitle),
      overview: translateKeepUnits(payload.story.overview),
      heroWidgets: translateWidgets(payload.story.heroWidgets),
      chapters: payload.story.chapters.map((ch) => ({
        id: ch.id,
        title: translateKeepUnits(ch.title),
        shortTitle: ch.shortTitle ? translateKeepUnits(ch.shortTitle) : null,
        summary: translateKeepUnits(ch.summary),
        claims: ch.claims.map((cl) => {
          const hedgePrefix =
            cl.evidenceLevel === 'uncertain'
              ? 'Posiblemente incierto: '
              : cl.evidenceLevel === 'inferred'
                ? 'Se infiere: '
                : '';
          return `${hedgePrefix}${translateKeepUnits(cl.text)}`;
        }),
        widgets: translateWidgets(ch.widgets),
        body: ch.body ? translateKeepUnits(ch.body) : null,
        items: ch.items
          ? ch.items.map((it) => ({
              label: translateKeepUnits(it.label),
              metric: translateKeepUnits(it.metric),
              detail: translateKeepUnits(it.detail),
            }))
          : null,
        preservedElements: ch.preservedElements
          ? translateKeepUnits(ch.preservedElements)
          : null,
        inferredElements: ch.inferredElements
          ? translateKeepUnits(ch.inferredElements)
          : null,
        uncertainQuestions: ch.uncertainQuestions
          ? translateKeepUnits(ch.uncertainQuestions)
          : null,
        timelineStages: ch.timelineStages
          ? ch.timelineStages.map((st) => ({
              label: translateKeepUnits(st.label),
              detail: translateKeepUnits(st.detail),
            }))
          : null,
        ontogenyStages: ch.ontogenyStages
          ? ch.ontogenyStages.map((st) => ({
              stageName: translateKeepUnits(st.stageName),
              estimatedSize: translateKeepUnits(st.estimatedSize),
              notes: translateKeepUnits(st.notes),
            }))
          : null,
        measurements: ch.measurements
          ? ch.measurements.map((m) => ({
              label: translateKeepUnits(m.label),
              value: translateKeepUnits(m.value),
              method: translateKeepUnits(m.method),
            }))
          : null,
        coexistingTaxaNote: ch.coexistingTaxaNote
          ? translateKeepUnits(ch.coexistingTaxaNote)
          : null,
        recoveredSummary: ch.recoveredSummary
          ? translateKeepUnits(ch.recoveredSummary)
          : null,
        reconstructedSummary: ch.reconstructedSummary
          ? translateKeepUnits(ch.reconstructedSummary)
          : null,
        traitName: ch.traitName ? translateKeepUnits(ch.traitName) : null,
        evolutionaryContext: ch.evolutionaryContext
          ? translateKeepUnits(ch.evolutionaryContext)
          : null,
      })),
    },
    specimens: payload.specimens.map((sp) => ({
      id: sp.id,
      localityLabel: translateKeepUnits(sp.localityLabel),
      preservedMaterial: translateKeepUnits(sp.preservedMaterial),
      reconstructedNote: translateKeepUnits(sp.reconstructedNote),
      revealsNote: translateKeepUnits(sp.revealsNote),
      scientificEvaluationEvidenceBasis: translateKeepUnits(
        sp.scientificEvaluationEvidenceBasis
      ),
      scientificEvaluationNotes: sp.scientificEvaluationNotes
        ? translateKeepUnits(sp.scientificEvaluationNotes)
        : null,
    })),
    mediaAssets: payload.mediaAssets.map((m) => ({
      id: m.id,
      alt: translateKeepUnits(m.alt),
      caption: m.caption ? translateKeepUnits(m.caption) : null,
      attributionText: translateKeepUnits(m.attributionText),
      rightsNotes: m.rightsNotes ? translateKeepUnits(m.rightsNotes) : null,
      scientificEvaluationEvidenceBasis: translateKeepUnits(
        m.scientificEvaluationEvidenceBasis
      ),
      scientificEvaluationNotes: m.scientificEvaluationNotes
        ? translateKeepUnits(m.scientificEvaluationNotes)
        : null,
    })),
  };
}

export class SimulatedPipelineRunner implements HeadlessRunner {
  readonly provider = 'codex' as const;
  readonly requests: HeadlessRunnerRequest[] = [];
  activeCount = 0;
  maxActiveCount = 0;
  private readonly customHandler?: (
    req: HeadlessRunnerRequest
  ) => HeadlessRunnerResult | unknown | undefined;

  constructor(
    customHandler?: (req: HeadlessRunnerRequest) => HeadlessRunnerResult | unknown | undefined
  ) {
    this.customHandler = customHandler;
  }

  async healthCheck(): Promise<HeadlessRunnerHealth> {
    return { ok: true, detail: 'simulated codex ready' };
  }

  async invoke(request: HeadlessRunnerRequest): Promise<HeadlessRunnerResult> {
    this.requests.push(request);
    this.activeCount += 1;
    this.maxActiveCount = Math.max(this.maxActiveCount, this.activeCount);

    try {
      if (request.outputSchema) {
        const strictCheck = verifyStrictJsonSchema(request.outputSchema);
        if (!strictCheck.valid) {
          throw new Error(`Non-strict schema passed: ${strictCheck.errors.join('; ')}`);
        }
      }

      await new Promise((r) => setTimeout(r, 10));

      const override = this.customHandler?.(request);
      if (
        override &&
        typeof override === 'object' &&
        'ok' in override &&
        'failureKind' in override
      ) {
        return override as HeadlessRunnerResult;
      }

      let parsedOutput: unknown = override;
      if (parsedOutput === undefined) {
        if (request.stage === 'synthesize' || request.stage === 'revise') {
          parsedOutput = buildStrictDraftForPrompt(request.prompt);
        } else if (request.stage === 'verify') {
          parsedOutput = buildStrictVerificationForPrompt(request.prompt);
        } else if (request.stage === 'localize_es') {
          parsedOutput = buildStrictLocalizationForPrompt(request.prompt);
        } else if (request.stage === 'assess_impact') {
          parsedOutput = {
            updateWarranted: false,
            affectedSpeciesSlugs: [],
            rationale:
              'Paper does not introduce new empirical evidence altering existing claims.',
            affectedChapters: [],
            suggestedActions: [],
          };
        }
      }

      return {
        ok: true,
        failureKind: 'none',
        exitCode: 0,
        durationMs: 12,
        rawStdout: JSON.stringify(parsedOutput),
        rawStderr: '',
        parsedOutput,
        inputTokens: 1000,
        outputTokens: 500,
        cachedTokens: 100,
        totalTokens: 1500,
        quotaSignal: { remainingPct: null, rateLimited: false },
        measurementSource: 'measured',
        configUnchanged: true,
        ownerInterventionRequired: false,
      };
    } finally {
      this.activeCount -= 1;
    }
  }
}
