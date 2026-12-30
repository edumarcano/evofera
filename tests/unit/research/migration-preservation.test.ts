import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CONTENT_REGISTRY,
  getSpeciesBySlug,
  getSpecimensForSpecies,
  getStoryForSpecies,
  type ContentRegistry,
} from '../../../src/content/registry';
import {
  MediaAssetRecordSchema,
  type MediaAssetRecord,
} from '../../../src/lib/schemas/science';
import { main as cliMain, parseCliArgs } from '../../../scripts/research/cli';
import { packageAuditedSpeciesBundle } from '../../../scripts/research/integrate/package-audited';
import { promoteVerifiedSpecies } from '../../../scripts/research/integrate/promoter';
import type { SeedDossier } from '../../../scripts/research/schemas/dossier';
import type { ResearchDraft } from '../../../scripts/research/schemas/draft';
import {
  canonicalSha256,
  type ClaimTraceability,
  type SourcesManifest,
} from '../../../scripts/research/schemas/evidence';
import type { VerificationReport } from '../../../scripts/research/schemas/verification';
import { compareRegistries } from '../../../scripts/research/verify-bundle-parity';
import { computeSourcesManifestDigest } from '../../../scripts/research/verify/retrieve';
import { computeVerifiedSourceDigest } from '../../../scripts/research/verify/verifier';
import {
  buildMediaAssetsForDraft,
  runAddSpeciesWorkflow,
  runAuditExistingWorkflow,
} from '../../../scripts/research/workflows/runner';
import {
  buildStrictDraftForPrompt,
  buildStrictVerificationForPrompt,
  createFixtureFetchImpl,
  publicDnsLookup,
  SimulatedPipelineRunner,
} from './test-helpers';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function buildLegacyMediaFixture(): {
  legacyAsset: MediaAssetRecord;
  dossier: SeedDossier;
  draft: ResearchDraft;
} {
  const legacyAsset = MediaAssetRecordSchema.parse({
    id: 'allosaurus-fragilis-hero',
    kind: 'fossil_photo',
    src: '/media/species/allosaurus-fragilis.webp',
    alt: {
      en: 'Allosaurus fragilis mounted skull in lateral view.',
      es: 'Cráneo montado de Allosaurus fragilis en vista lateral.',
    },
    aspectHint: 'landscape',
    caption: {
      en: 'Mounted skull specimen USNM 4734.',
      es: 'Ejemplar de cráneo montado USNM 4734.',
    },
    isConceptIllustration: false,
    legalRights: {
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creator: 'Smithsonian Archive',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Allosaurus_skull.jpg',
      attributionRequired: true,
      attributionText: {
        en: 'Custom attribution: Smithsonian Archive / NMNH (CC BY 4.0, Wikimedia Commons).',
        es: 'Atribución personalizada: Smithsonian Archive / NMNH (CC BY 4.0, Wikimedia Commons).',
      },
      derivativesPermitted: true,
      rightsNotes: {
        en: 'Stored locally at /media/species/allosaurus-fragilis.webp; sourceUrl links to the Wikimedia Commons original.',
        es: 'Almacenado localmente en /media/species/allosaurus-fragilis.webp; sourceUrl enlaza al original de Wikimedia Commons.',
      },
    },
    scientificEvaluation: {
      status: 'observed',
      verificationState: 'verified',
      evidenceBasis: {
        en: 'Direct photograph of mounted cranial specimen USNM 4734.',
        es: 'Fotografía directa del espécimen craneal montado USNM 4734.',
      },
      citations: [
        {
          label: 'Smithsonian NMNH Specimen Record USNM 4734',
          url: 'https://collections.nmnh.si.edu/search/paleo/',
          year: 2020,
        },
      ],
      notes: {
        en: 'Minor plaster restoration on the posterior surangular.',
        es: 'Restauración menor en yeso en el surangular posterior.',
      },
    },
  });

  const dossier: SeedDossier = {
    speciesSlug: 'allosaurus-fragilis',
    binomialName: 'Allosaurus fragilis',
    targetSnapshotId: 'late-jurassic-150ma',
    targetRegionSlug: 'morrison-basin',
    ageRangeMa: [155, 145],
    ageStats: null,
    geoCompatibility: {
      status: 'compatible',
      matchedCountries: ['US'],
      matchedFormations: ['Morrison Formation'],
      paleoWithinBounds: true,
      reason: 'Compatible Morrison occurrence.',
    },
    formations: ['Morrison Formation'],
    occurrenceLeads: [],
    specimenLeads: [],
    sources: [
      {
        id: 'src-1',
        title: 'Morrison Monograph',
        url: 'https://example.org/morrison-monograph',
        oaStatus: 'open',
        retrievedContentLevel: 'full_text',
        pdfExtractionStatus: 'extracted_full_text',
        accessStatus: 'open_access',
        contentSha256: 'a'.repeat(64),
        extractedCharCount: 400,
        excerpt: 'Allosaurus fragilis from the Morrison Formation.',
      },
    ],
    mediaCandidates: [
      {
        id: 'allosaurus-fragilis-hero',
        title: 'Allosaurus fragilis mounted skull in lateral view.',
        url: 'https://commons.wikimedia.org/wiki/File:Allosaurus_skull.jpg',
        sourceName: 'Smithsonian Archive',
        creator: 'Smithsonian Archive',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        kind: 'fossil_photo',
        isConceptIllustration: false,
        taxonomicScope: 'species',
        notes: 'https://commons.wikimedia.org/wiki/File:Allosaurus_skull.jpg',
      },
      {
        id: 'allosaurus-new-silhouette',
        title: 'Allosaurus silhouette',
        url: 'https://phylopic.org/images/allosaurus',
        sourceName: 'PhyloPic',
        creator: 'PhyloPic Artist',
        license: 'CC0 1.0',
        licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        kind: 'silhouette',
        isConceptIllustration: false,
        taxonomicScope: 'genus',
        notes: null,
      },
    ],
  };

  const draft: ResearchDraft = {
    speciesSlug: 'allosaurus-fragilis',
    targetSnapshotId: 'late-jurassic-150ma',
    summary: {
      slug: 'allosaurus-fragilis',
      binomialName: 'Allosaurus fragilis',
      cladeLabel: { en: 'Allosauroidea', es: 'Allosauroidea' },
      regionSlugs: ['morrison-basin'],
      ageRangeMa: [155, 145],
      dietCategory: 'carnivore',
      heroMediaId: 'allosaurus-fragilis-hero',
      silhouetteMediaId: 'allosaurus-new-silhouette',
      hook: { en: 'Apex Morrison theropod.', es: 'Terópodo ápice de Morrison.' },
      distinguishingFeature: { en: 'Brow horns.', es: 'Cuernos supraorbitales.' },
      ecologicalSummary: { en: 'Large predator.', es: 'Gran depredador.' },
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'provisional',
        evidenceBasis: { en: 'Morrison fossils.', es: 'Fósiles de Morrison.' },
        citations: [
          { label: 'Morrison Monograph', url: 'https://example.org/morrison-monograph' },
        ],
      },
    },
    story: {
      speciesSlug: 'allosaurus-fragilis',
      subtitle: { en: 'Morrison predator', es: 'Depredador de Morrison' },
      overview: { en: 'Overview.', es: 'Resumen.' },
      chapters: [
        {
          id: 'ch-1',
          kind: 'narrative',
          title: { en: 'Anatomy', es: 'Anatomía' },
          summary: { en: 'Summary.', es: 'Síntesis.' },
          body: { en: 'Detailed narrative.', es: 'Narrativa detallada.' },
          claims: [
            {
              text: { en: 'Theropod anatomy.', es: 'Anatomía de terópodo.' },
              evidenceLevel: 'observed',
              verificationState: 'provisional',
              citations: [
                {
                  label: 'Morrison Monograph',
                  url: 'https://example.org/morrison-monograph',
                },
              ],
            },
          ],
        },
      ],
    },
    specimens: [],
    specimenCoordinateProvenance: [],
    citations: [
      { label: 'Morrison Monograph', url: 'https://example.org/morrison-monograph' },
    ],
    doiCoverage: {
      totalCitations: 1,
      citationsWithDoi: 0,
      citationsWithNonDoiUrl: 1,
      coverageRatio: 0,
    },
  };

  return { legacyAsset, dossier, draft };
}

function buildAuditedBilingualFixture(options: {
  verdict?: 'pass' | 'pass_with_caveats' | 'needs_revision';
  omitEs?: boolean;
} = {}): {
  draft: ResearchDraft;
  mediaAssets: MediaAssetRecord[];
  dossier: SeedDossier;
  verificationReport: VerificationReport;
  claimTraceability: ClaimTraceability;
  sourcesManifest: SourcesManifest;
  verifiedSourceDigest: string;
} {
  const { legacyAsset, dossier, draft } = buildLegacyMediaFixture();
  draft.summary.silhouetteMediaId = undefined;
  if (options.omitEs) {
    delete draft.story.chapters[0]!.claims[0]!.text.es;
  }

  const mediaAssets = [legacyAsset];
  const sourcesManifest: SourcesManifest = {
    schemaVersion: 1,
    speciesSlug: 'allosaurus-fragilis',
    generatedAt: '2026-04-01T00:00:00.000Z',
    sources: [
      {
        id: 'src-1',
        title: 'Morrison Monograph',
        url: 'https://example.org/morrison-monograph',
        oaStatus: 'open',
        retrievedContentLevel: 'full_text',
        pdfExtractionStatus: 'extracted_full_text',
        accessStatus: 'open_access',
        contentSha256: 'a'.repeat(64),
        extractedCharCount: 400,
        cacheRelativePath: 'sources/src-1.json',
        retrievedAt: '2026-04-01T00:00:00.000Z',
      },
    ],
  };

  const sourcesManifestDigest = computeSourcesManifestDigest(sourcesManifest);
  const verifiedSourceDigest = computeVerifiedSourceDigest(
    draft,
    sourcesManifestDigest,
    mediaAssets
  );
  const draftSha256 = canonicalSha256(draft);

  const claimTraceability: ClaimTraceability = {
    schemaVersion: 1,
    speciesSlug: 'allosaurus-fragilis',
    targetSnapshotId: 'late-jurassic-150ma',
    draftSha256,
    generatedAt: '2026-04-01T00:00:00.000Z',
    claims: [
      {
        claimId: 'claim-1',
        claimPath: 'summary.scientificEvaluation',
        claimTextEn: 'Morrison fossils.',
        evidenceLevel: 'observed',
        verificationStatus: 'verified_supported',
        recommendedEvidenceLevel: 'observed',
        citedUrls: ['https://example.org/morrison-monograph'],
        citedDois: [],
        inspectedSourceIds: ['src-1'],
        sourceSha256s: ['a'.repeat(64)],
      },
    ],
  };

  const verificationReport: VerificationReport = {
    speciesSlug: 'allosaurus-fragilis',
    targetSnapshotId: 'late-jurassic-150ma',
    verdict: options.verdict ?? 'pass_with_caveats',
    snapshotCompatible: true,
    geoCompatible: true,
    sourceAccess: [
      {
        sourceId: 'src-1',
        url: 'https://example.org/morrison-monograph',
        accessStatus: 'open_access',
        retrievedContentLevel: 'full_text',
        inspected: true,
        note: 'Full text retrieved.',
      },
    ],
    inspectedSourceIds: ['src-1'],
    claimChecks: [
      {
        claimPath: 'summary.scientificEvaluation',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'observed',
        inspectedSourceIds: ['src-1'],
        notes: 'Verified against retrieved monograph.',
      },
    ],
    followUpRequests: null,
    blockingIssues: options.verdict === 'needs_revision' ? ['Needs revision.'] : [],
    recommendations: [],
  };

  return {
    draft,
    mediaAssets,
    dossier,
    verificationReport,
    claimTraceability,
    sourcesManifest,
    verifiedSourceDigest,
  };
}

describe('Phase 6 Packet 2: Migration preservation', () => {
  it('preserves rich MediaAssetRecord fields across buildMediaAssetsForDraft and revise stage', async () => {
    const { legacyAsset, dossier, draft } = buildLegacyMediaFixture();

    const assetsFromArray = buildMediaAssetsForDraft(draft, dossier, [legacyAsset]);
    expect(assetsFromArray.find((a) => a.id === legacyAsset.id)).toEqual(legacyAsset);

    const assetsFromMap = buildMediaAssetsForDraft(
      draft,
      dossier,
      new Map([[legacyAsset.id, legacyAsset]])
    );
    expect(assetsFromMap.find((a) => a.id === legacyAsset.id)).toEqual(legacyAsset);

    const newSilhouette = assetsFromArray.find(
      (a) => a.id === 'allosaurus-new-silhouette'
    );
    expect(newSilhouette).toBeDefined();
    expect(newSilhouette?.scientificEvaluation.status).toBe('inferred');
    expect(newSilhouette?.scientificEvaluation.verificationState).toBe('provisional');

    // Genus-scope safeguard must still throw when bound to heroMediaId
    const badHeroDraft = structuredClone(draft);
    badHeroDraft.summary.heroMediaId = 'allosaurus-new-silhouette';
    expect(() =>
      buildMediaAssetsForDraft(badHeroDraft, dossier, [legacyAsset])
    ).toThrow(/heroMediaId/);

    // Full simulated revise cycle via audit_existing (applyFix: true) preserves local /media/ src & metadata
    const root = makeTempDir('evofera-media-revise-');
    const runsRoot = path.join(root, 'runs');
    const trex = getSpeciesBySlug('tyrannosaurus-rex')!;
    const trexStory = getStoryForSpecies('tyrannosaurus-rex')!;
    const trexSpec = getSpecimensForSpecies('tyrannosaurus-rex')[0]!;
    expect(trex && trexStory && trexSpec).toBeTruthy();

    let verifyCalls = 0;
    const runner = new SimulatedPipelineRunner((req) => {
      if (req.stage === 'revise') {
        const revised = buildStrictDraftForPrompt(req.prompt);
        revised.summary.heroMediaId = 'tyrannosaurus-rex-paleoart';
        return revised;
      }
      if (req.stage === 'verify') {
        verifyCalls += 1;
        return buildStrictVerificationForPrompt(
          req.prompt,
          verifyCalls === 1 ? 'needs_revision' : 'pass'
        );
      }
      return undefined;
    });

    const res = await runAuditExistingWorkflow({
      runId: 'audit-media-preserve',
      species: 'tyrannosaurus-rex',
      applyFix: true,
      runner,
      fetchImpl: createFixtureFetchImpl(),
      lookupImpl: publicDnsLookup,
      runsRoot,
      cacheRoot: path.join(root, 'cache'),
      bundlesDir: path.join(root, 'bundles'),
      evidenceRoot: path.join(root, 'evidence'),
      auditDir: path.join(root, 'audits'),
      useCache: false,
    });

    expect(res.status).toBe('completed');
    const mediaPath = path.join(
      runsRoot,
      'audit-media-preserve',
      'artifacts',
      'tyrannosaurus-rex',
      'media-assets.json'
    );
    const mediaAfterRevise = JSON.parse(
      fs.readFileSync(mediaPath, 'utf8')
    ) as MediaAssetRecord[];
    const heroAfter = mediaAfterRevise.find(
      (a) => a.id === 'tyrannosaurus-rex-paleoart'
    );
    expect(heroAfter?.src).toBe('/media/species/tyrannosaurus-rex.webp');
    expect(heroAfter?.aspectHint).toBe('landscape');
    expect(heroAfter?.alt.es).toBeTruthy();
    expect(heroAfter?.caption?.es).toBeTruthy();
    expect(heroAfter?.legalRights.rightsNotes?.en).toBeTruthy();
    expect(heroAfter?.legalRights.rightsNotes?.es).toBeTruthy();
    expect(heroAfter?.legalRights.attributionText.en).toContain('Steveoc 86');
    expect(heroAfter?.legalRights.attributionText.es).toContain('Steveoc 86');
    expect(heroAfter?.paleoartSource?.artist).toBe('Steveoc 86');
    expect(heroAfter?.scientificEvaluation.notes?.es).toBeTruthy();
  });

  it('replays frozen seed-dossier.json with zero HTTP fetches and enforces target & geo checks', async () => {
    const root = makeTempDir('evofera-frozen-dossier-');
    const { dossier } = buildLegacyMediaFixture();
    const frozenPath = path.join(root, 'frozen-seed-dossier.json');
    const frozenRaw = `${JSON.stringify(dossier, null, 2)}\n`;
    fs.writeFileSync(frozenPath, frozenRaw, 'utf8');

    const throwingFetch: typeof fetch = async (input) => {
      throw new Error(`Unexpected HTTP fetch during frozen dossier replay: ${String(input)}`);
    };

    const runA = await runAddSpeciesWorkflow({
      runId: 'replay-a',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      seedDossierPath: frozenPath,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: throwingFetch,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      simulateInterruptAfterStage: {
        speciesSlug: 'allosaurus-fragilis',
        stage: 'ingest',
      },
      useCache: false,
    });
    const runB = await runAddSpeciesWorkflow({
      runId: 'replay-b',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      seedDossierPath: frozenPath,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: throwingFetch,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      simulateInterruptAfterStage: {
        speciesSlug: 'allosaurus-fragilis',
        stage: 'ingest',
      },
      useCache: false,
    });

    expect(runA.state.species['allosaurus-fragilis']?.workItem.status).toBe('ingested');
    expect(runB.state.species['allosaurus-fragilis']?.workItem.status).toBe('ingested');

    const copiedA = fs.readFileSync(
      path.join(root, 'runs', 'replay-a', 'artifacts', 'allosaurus-fragilis', 'seed-dossier.json'),
      'utf8'
    );
    const copiedB = fs.readFileSync(
      path.join(root, 'runs', 'replay-b', 'artifacts', 'allosaurus-fragilis', 'seed-dossier.json'),
      'utf8'
    );
    expect(copiedA).toBe(frozenRaw);
    expect(copiedB).toBe(frozenRaw);

    // Mismatched speciesSlug
    const badSlug = await runAddSpeciesWorkflow({
      runId: 'replay-bad-slug',
      binomialName: 'Tyrannosaurus rex',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      seedDossierPath: frozenPath,
      maxRetries: 0,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: throwingFetch,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      useCache: false,
    });
    expect(badSlug.status).toBe('partial_failure');
    expect(badSlug.state.species['tyrannosaurus-rex']?.workItem).toMatchObject({
      status: 'failed',
      message: expect.stringMatching(/speciesSlug/),
    });

    // Mismatched targetSnapshotId
    const badSnap = await runAddSpeciesWorkflow({
      runId: 'replay-bad-snap',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'maastrichtian-70ma',
      targetRegionSlug: 'morrison-basin',
      seedDossierPath: frozenPath,
      maxRetries: 0,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: throwingFetch,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      useCache: false,
    });
    expect(badSnap.status).toBe('partial_failure');
    expect(badSnap.state.species['allosaurus-fragilis']?.workItem).toMatchObject({
      status: 'failed',
      message: expect.stringMatching(/targetSnapshotId/),
    });

    // Mismatched targetRegionSlug
    const badRegion = await runAddSpeciesWorkflow({
      runId: 'replay-bad-region',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'western-north-america',
      seedDossierPath: frozenPath,
      maxRetries: 0,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: throwingFetch,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      useCache: false,
    });
    expect(badRegion.status).toBe('partial_failure');
    expect(badRegion.state.species['allosaurus-fragilis']?.workItem).toMatchObject({
      status: 'failed',
      message: expect.stringMatching(/targetRegionSlug/),
    });

    // Incompatible geoCompatibility -> blocked_snapshot_mismatch
    const incompatDossier = structuredClone(dossier);
    incompatDossier.geoCompatibility = {
      status: 'incompatible',
      stratigraphicOverlap: false,
      matchedCountries: [],
      matchedFormations: [],
      paleoWithinBounds: false,
      reason: 'Age range does not overlap target snapshot.',
    };
    const incompatPath = path.join(root, 'incompat-seed-dossier.json');
    fs.writeFileSync(incompatPath, `${JSON.stringify(incompatDossier, null, 2)}\n`, 'utf8');

    const incompatRun = await runAddSpeciesWorkflow({
      runId: 'replay-geo-incompat',
      binomialName: 'Allosaurus fragilis',
      targetSnapshotId: 'late-jurassic-150ma',
      targetRegionSlug: 'morrison-basin',
      seedDossierPath: incompatPath,
      runner: new SimulatedPipelineRunner(),
      fetchImpl: throwingFetch,
      lookupImpl: publicDnsLookup,
      runsRoot: path.join(root, 'runs'),
      cacheRoot: path.join(root, 'cache'),
      useCache: false,
    });
    expect(incompatRun.status).toBe('blocked');
    expect(incompatRun.state.species['allosaurus-fragilis']?.workItem.status).toBe(
      'blocked_snapshot_mismatch'
    );
  });

  it('parses --seed-dossier and rejects combining it with --source-url', async () => {
    const parsed = parseCliArgs([
      'add',
      '--binomial',
      'Allosaurus fragilis',
      '--snapshot',
      'late-jurassic-150ma',
      '--region',
      'morrison-basin',
      '--seed-dossier',
      'path/to/seed-dossier.json',
    ]);
    expect(parsed.command).toBe('add');
    expect(parsed.seedDossier).toBe('path/to/seed-dossier.json');

    let stderrText = '';
    const exitCode = await cliMain(
      [
        'add',
        '--binomial',
        'Allosaurus fragilis',
        '--snapshot',
        'late-jurassic-150ma',
        '--region',
        'morrison-basin',
        '--seed-dossier',
        'path/to/seed-dossier.json',
        '--source-url',
        'https://example.org/paper',
      ],
      {
        stderr: (chunk) => {
          stderrText += chunk;
        },
        stdout: () => {},
      }
    );
    expect(exitCode).toBe(1);
    expect(stderrText).toMatch(/Cannot combine --seed-dossier with --source-url/);
  });

  it('packages audited bilingual artifacts with zero LLM calls and promotes via stage_only', () => {
    const root = makeTempDir('evofera-pkg-audited-');
    const publicDir = path.join(root, 'public');
    const localMedia = path.join(publicDir, 'media', 'species', 'allosaurus-fragilis.webp');
    fs.mkdirSync(path.dirname(localMedia), { recursive: true });
    fs.writeFileSync(localMedia, 'stub-webp');

    const fixture = buildAuditedBilingualFixture();
    const packaged = packageAuditedSpeciesBundle({
      draft: fixture.draft,
      mediaAssets: fixture.mediaAssets,
      dossier: fixture.dossier,
      verificationReport: fixture.verificationReport,
      claimTraceability: fixture.claimTraceability,
      sourcesManifest: fixture.sourcesManifest,
      targetRegionSlug: 'morrison-basin',
      expectedVerifiedSourceDigest: fixture.verifiedSourceDigest,
    });

    expect(packaged.bundle.locale).toBe('en+es');
    expect(packaged.bundle.mediaAssets[0]?.src).toBe(
      '/media/species/allosaurus-fragilis.webp'
    );
    expect(packaged.verifiedSourceDigest).toBe(fixture.verifiedSourceDigest);

    const promo = promoteVerifiedSpecies(
      {
        bundle: packaged.bundle,
        dossier: fixture.dossier,
        claimTraceability: fixture.claimTraceability,
        verificationReport: fixture.verificationReport,
        sourcesManifest: fixture.sourcesManifest,
        draft: fixture.draft,
        expectedVerifiedSourceDigest: packaged.verifiedSourceDigest,
      },
      {
        mode: 'stage_only',
        stageDir: path.join(root, 'staged'),
        bundlesDir: path.join(root, 'bundles'),
        evidenceRoot: path.join(root, 'evidence'),
        publicDir,
      }
    );
    expect(promo.mode).toBe('stage_only');
    expect(fs.existsSync(promo.bundlePath)).toBe(true);

    // Rejects needs_revision verdict
    const needsRevision = buildAuditedBilingualFixture({ verdict: 'needs_revision' });
    expect(() =>
      packageAuditedSpeciesBundle({
        draft: needsRevision.draft,
        mediaAssets: needsRevision.mediaAssets,
        dossier: needsRevision.dossier,
        verificationReport: needsRevision.verificationReport,
        claimTraceability: needsRevision.claimTraceability,
        sourcesManifest: needsRevision.sourcesManifest,
        targetRegionSlug: 'morrison-basin',
      })
    ).toThrow(/needs_revision/);

    // Rejects verifiedSourceDigest mismatch
    expect(() =>
      packageAuditedSpeciesBundle({
        draft: fixture.draft,
        mediaAssets: fixture.mediaAssets,
        dossier: fixture.dossier,
        verificationReport: fixture.verificationReport,
        claimTraceability: fixture.claimTraceability,
        sourcesManifest: fixture.sourcesManifest,
        targetRegionSlug: 'morrison-basin',
        expectedVerifiedSourceDigest: '0'.repeat(64),
      })
    ).toThrow(/verifiedSourceDigest mismatch/);

    // Rejects claimTraceability.draftSha256 mismatch
    expect(() =>
      packageAuditedSpeciesBundle({
        draft: fixture.draft,
        mediaAssets: fixture.mediaAssets,
        dossier: fixture.dossier,
        verificationReport: fixture.verificationReport,
        claimTraceability: {
          ...fixture.claimTraceability,
          draftSha256: 'f'.repeat(64),
        },
        sourcesManifest: fixture.sourcesManifest,
        targetRegionSlug: 'morrison-basin',
      })
    ).toThrow(/draftSha256 mismatch/);

    // Rejects missing Spanish string with explicit path
    const missingEsFixture = buildAuditedBilingualFixture({ omitEs: true });
    expect(() =>
      packageAuditedSpeciesBundle({
        draft: missingEsFixture.draft,
        mediaAssets: missingEsFixture.mediaAssets,
        dossier: missingEsFixture.dossier,
        verificationReport: missingEsFixture.verificationReport,
        claimTraceability: missingEsFixture.claimTraceability,
        sourcesManifest: missingEsFixture.sourcesManifest,
        targetRegionSlug: 'morrison-basin',
      })
    ).toThrow(/story\.chapters\[0\]\.claims\[0\]\.text\.es/);
  });

  it('compares ContentRegistry snapshots accurately and supports speciesSlugs filtering', () => {
    const identical = compareRegistries(
      CONTENT_REGISTRY,
      structuredClone(CONTENT_REGISTRY)
    );
    expect(identical.ok).toBe(true);
    expect(identical.addedSpecies).toEqual([]);
    expect(identical.removedSpecies).toEqual([]);
    expect(identical.regionOrderDiffs).toEqual([]);
    expect(identical.fieldDiffs).toEqual([]);

    const mutated: ContentRegistry = structuredClone(CONTENT_REGISTRY);
    const trexSummary = mutated.speciesSummaries.find(
      (s) => s.slug === 'tyrannosaurus-rex'
    )!;
    delete trexSummary.hook.es;
    trexSummary.scientificEvaluation.citations.pop();

    const trexMedia = mutated.mediaAssets.find(
      (m) => m.id === 'tyrannosaurus-rex-paleoart'
    )!;
    trexMedia.src = 'https://commons.wikimedia.org/wiki/File:Overwritten.png';
    delete trexMedia.legalRights.rightsNotes;

    const wna = mutated.regions.find((r) => r.slug === 'western-north-america')!;
    wna.featuredSpeciesSlugs = [...wna.featuredSpeciesSlugs].reverse();

    const fullDiff = compareRegistries(CONTENT_REGISTRY, mutated);
    expect(fullDiff.ok).toBe(false);
    expect(fullDiff.regionOrderDiffs).toEqual([
      {
        regionSlug: 'western-north-america',
        before: CONTENT_REGISTRY.regions.find(
          (r) => r.slug === 'western-north-america'
        )!.featuredSpeciesSlugs,
        after: wna.featuredSpeciesSlugs,
      },
    ]);
    const diffPaths = fullDiff.fieldDiffs.map((d) => d.path);
    expect(diffPaths).toContain('species.tyrannosaurus-rex.summary.hook.es');
    expect(diffPaths).toContain(
      'species.tyrannosaurus-rex.mediaAssets.tyrannosaurus-rex-paleoart.src'
    );
    expect(diffPaths).toContain(
      'species.tyrannosaurus-rex.mediaAssets.tyrannosaurus-rex-paleoart.legalRights.rightsNotes'
    );
    expect(
      diffPaths.some((p) =>
        p.startsWith('species.tyrannosaurus-rex.summary.scientificEvaluation.citations[')
      )
    ).toBe(true);

    // Filter to an untouched species -> ok: true
    const filteredOther = compareRegistries(CONTENT_REGISTRY, mutated, {
      speciesSlugs: ['triceratops-horridus'],
    });
    expect(filteredOther.ok).toBe(true);
    expect(filteredOther.fieldDiffs).toEqual([]);

    // Unfiltered comparison detects unreferenced media asset additions/changes
    const withUnrefMedia: ContentRegistry = structuredClone(CONTENT_REGISTRY);
    const sampleAsset = structuredClone(CONTENT_REGISTRY.mediaAssets[0]!);
    sampleAsset.id = 'unreferenced-legacy-asset';
    withUnrefMedia.mediaAssets.push(sampleAsset);
    const unrefDiff = compareRegistries(CONTENT_REGISTRY, withUnrefMedia);
    expect(unrefDiff.ok).toBe(false);
    expect(unrefDiff.fieldDiffs.map((d) => d.path)).toContain(
      'mediaAssets.unreferenced-legacy-asset'
    );
  });

  it('enforces strictNoCaveats, mediaAssets digest checks, snapshot parity, and CLI guards', async () => {
    const fixture = buildAuditedBilingualFixture({ verdict: 'pass_with_caveats' });
    expect(() =>
      packageAuditedSpeciesBundle(
        {
          draft: fixture.draft,
          mediaAssets: fixture.mediaAssets,
          dossier: fixture.dossier,
          verificationReport: fixture.verificationReport,
          claimTraceability: fixture.claimTraceability,
          sourcesManifest: fixture.sourcesManifest,
          targetRegionSlug: 'morrison-basin',
          expectedVerifiedSourceDigest: fixture.verifiedSourceDigest,
        },
        { strictNoCaveats: true }
      )
    ).toThrow(/Strict mode/);

    const mutatedMedia = structuredClone(fixture.mediaAssets);
    mutatedMedia[0]!.legalRights.attributionText = {
      en: 'Tampered Attribution',
      es: 'Atribución alterada',
    };
    expect(() =>
      packageAuditedSpeciesBundle({
        draft: fixture.draft,
        mediaAssets: mutatedMedia,
        dossier: fixture.dossier,
        verificationReport: fixture.verificationReport,
        claimTraceability: fixture.claimTraceability,
        sourcesManifest: fixture.sourcesManifest,
        targetRegionSlug: 'morrison-basin',
        expectedVerifiedSourceDigest: fixture.verifiedSourceDigest,
      })
    ).toThrow(/digest/i);

    const mismatchedSnapshot = structuredClone(fixture.verificationReport);
    mismatchedSnapshot.targetSnapshotId = 'maastrichtian-70ma';
    expect(() =>
      packageAuditedSpeciesBundle({
        draft: fixture.draft,
        mediaAssets: fixture.mediaAssets,
        dossier: fixture.dossier,
        verificationReport: mismatchedSnapshot,
        claimTraceability: fixture.claimTraceability,
        sourcesManifest: fixture.sourcesManifest,
        targetRegionSlug: 'morrison-basin',
      })
    ).toThrow(/snapshot mismatch/i);

    // --seed-dossier rejected on non-add subcommands
    const stderrLines: string[] = [];
    const nonAddExit = await cliMain(
      ['audit', '--species', 'tyrannosaurus-rex', '--seed-dossier', 'frozen.json'],
      { stderr: (text) => stderrLines.push(text) }
    );
    expect(nonAddExit).toBe(1);
    expect(stderrLines.join('')).toContain('only valid with the add command');

    // Live subprocess parity CLI check via verify-bundle-parity.mjs
    const dir = makeTempDir('evofera-parity-cli-');
    const snapPath = path.join(dir, 'baseline.json');
    const shimPath = path.resolve(process.cwd(), 'scripts', 'research', 'verify-bundle-parity.mjs');
    const snapProc = spawnSync(process.execPath, [shimPath, '--snapshot-out', snapPath], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(snapProc.status).toBe(0);
    const checkProc = spawnSync(process.execPath, [shimPath, '--baseline', snapPath], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });
    expect(checkProc.status).toBe(0);
    expect(checkProc.stdout).toContain('OK');
  });
});
