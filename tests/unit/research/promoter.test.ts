import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CONTENT_REGISTRY,
  getSpeciesBySlug,
  getSpecimensForSpecies,
  getStoryForSpecies,
} from '../../../src/content/registry';
import { SpeciesBundleSchema, type MediaAssetRecord, type SpeciesBundle } from '../../../src/lib/schemas/science';
import {
  acquireIntegrationLock,
  computeLocalizedBundleDigest,
  INTEGRATE_LOCK_FILENAME,
  IntegrationLockError,
  promoteVerifiedSpecies,
  PromotionValidationError,
} from '../../../scripts/research/integrate/promoter';
import type { SeedDossier } from '../../../scripts/research/schemas/dossier';
import type { ResearchDraft } from '../../../scripts/research/schemas/draft';
import {
  canonicalSha256,
  type ClaimTraceability,
  type SourcesManifest,
} from '../../../scripts/research/schemas/evidence';
import type { VerificationReport } from '../../../scripts/research/schemas/verification';
import { computeSourcesManifestDigest } from '../../../scripts/research/verify/retrieve';
import { computeVerifiedSourceDigest } from '../../../scripts/research/verify/verifier';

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

function buildPromotionFixture(options: {
  speciesSlug?: string;
  verdict?: 'pass' | 'pass_with_caveats';
  localMediaSrc?: string;
  paleoartSource?: MediaAssetRecord['paleoartSource'];
} = {}): {
  bundle: SpeciesBundle;
  dossier: SeedDossier;
  claimTraceability: ClaimTraceability;
  verificationReport: VerificationReport;
  sourcesManifest: SourcesManifest;
  draft: ResearchDraft;
} {
  const speciesSlug = options.speciesSlug ?? 'daspletosaurus-torosus';
  const verdict = options.verdict ?? 'pass';
  const baseSummary = structuredClone(getSpeciesBySlug('tyrannosaurus-rex')!);
  const baseStory = structuredClone(getStoryForSpecies('tyrannosaurus-rex')!);
  const baseSpecimen = structuredClone(getSpecimensForSpecies('tyrannosaurus-rex')[0]!);

  const ecology = baseStory.chapters.find((c) => c.kind === 'ecology')!;
  ecology.linkedSpeciesSlugs = [];
  ecology.claims = [
    {
      text: {
        en: 'Daspletosaurus torosus lived in Late Cretaceous western North America.',
        es: 'Daspletosaurus torosus vivió en el Cretácico tardío del oeste de Norteamérica.',
      },
      evidenceLevel: 'observed',
      verificationState: 'verified',
      citations: [
        {
          label: 'Russell 1970',
          url: 'https://doi.org/10.1139/e70-001',
          year: 1970,
        },
      ],
    },
  ];

  const mediaAssets: MediaAssetRecord[] = options.localMediaSrc
    ? [
        {
          id: `${speciesSlug}-hero`,
          kind: options.paleoartSource ? 'paleoart' : 'fossil_photo',
          ...(options.paleoartSource && { paleoartSource: options.paleoartSource }),
          src: options.localMediaSrc,
          alt: {
            en: 'Daspletosaurus skull specimen',
            es: 'Cráneo de Daspletosaurus',
          },
          isConceptIllustration: false,
          legalRights: {
            license: 'CC BY 4.0',
            licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
            creator: 'Museum Archive',
            sourceUrl: 'https://commons.wikimedia.org/wiki/File:Daspletosaurus.jpg',
            attributionRequired: true,
            attributionText: { en: 'Museum Archive (CC BY 4.0)', es: 'Museum Archive (CC BY 4.0)' },
            derivativesPermitted: true,
          },
          scientificEvaluation: {
            status: 'observed',
            verificationState: 'provisional',
            evidenceBasis: {
              en: 'Wikimedia Commons photograph.',
              es: 'Fotografía de Wikimedia Commons.',
            },
            citations: [
              {
                label: 'Wikimedia Commons',
                url: 'https://commons.wikimedia.org/wiki/File:Daspletosaurus.jpg',
              },
            ],
          },
        },
      ]
    : [];

  baseSummary.slug = speciesSlug;
  baseSummary.binomialName = 'Daspletosaurus torosus';
  if (options.localMediaSrc) {
    baseSummary.heroMediaId = `${speciesSlug}-hero`;
  } else {
    delete baseSummary.heroMediaId;
  }
  delete baseSummary.silhouetteMediaId;

  baseStory.speciesSlug = speciesSlug;
  baseStory.chapters = [ecology];

  baseSpecimen.id = `${speciesSlug}-spec-1`;
  baseSpecimen.speciesSlug = speciesSlug;
  baseSpecimen.localityPrecision = 'unmapped';
  delete baseSpecimen.coordinatesLonLat;
  delete baseSpecimen.mediaId;

  const draft: ResearchDraft = {
    speciesSlug,
    targetSnapshotId: 'maastrichtian-70ma',
    summary: {
      ...baseSummary,
      commonLabel: baseSummary.commonLabel ? { en: baseSummary.commonLabel.en } : undefined,
      cladeLabel: { en: baseSummary.cladeLabel.en },
      hook: { en: baseSummary.hook.en },
      distinguishingFeature: { en: baseSummary.distinguishingFeature.en },
      ecologicalSummary: { en: baseSummary.ecologicalSummary.en },
      scientificEvaluation: {
        ...baseSummary.scientificEvaluation,
        notes: baseSummary.scientificEvaluation.notes
          ? { en: baseSummary.scientificEvaluation.notes.en }
          : undefined,
      },
    },
    story: {
      speciesSlug,
      subtitle: { en: baseStory.subtitle.en },
      overview: { en: baseStory.overview.en },
      chapters: [
        {
          ...ecology,
          title: { en: ecology.title.en },
          summary: { en: ecology.summary.en },
          coexistingTaxaNote: { en: ecology.coexistingTaxaNote.en },
          claims: ecology.claims.map((cl) => ({
            ...cl,
            text: { en: cl.text.en },
          })),
        },
      ],
    },
    specimens: [
      {
        ...baseSpecimen,
        localityLabel: { en: baseSpecimen.localityLabel.en },
        preservedMaterial: { en: baseSpecimen.preservedMaterial.en },
        reconstructedNote: { en: baseSpecimen.reconstructedNote.en },
        revealsNote: { en: baseSpecimen.revealsNote.en },
        scientificEvaluation: {
          ...baseSpecimen.scientificEvaluation,
          notes: baseSpecimen.scientificEvaluation.notes
            ? { en: baseSpecimen.scientificEvaluation.notes.en }
            : undefined,
        },
      },
    ],
    specimenCoordinateProvenance: [
      {
        specimenId: baseSpecimen.id,
        coordinateProvenance: {
          basis: 'unavailable',
          sourceUrl: null,
          note: 'Unmapped test specimen.',
        },
      },
    ],
    citations: [
      {
        label: 'Russell 1970',
        url: 'https://doi.org/10.1139/e70-001',
        doi: '10.1139/e70-001',
        year: 1970,
      },
    ],
    doiCoverage: {
      totalCitations: 1,
      citationsWithDoi: 1,
      citationsWithNonDoiUrl: 0,
      coverageRatio: 1,
    },
  };

  const sourcesManifest: SourcesManifest = {
    schemaVersion: 1,
    speciesSlug,
    generatedAt: '2026-12-16T00:00:00.000Z',
    sources: [
      {
        id: 'russell-1970',
        title: 'Tyrannosaurs from the Late Cretaceous of western Canada',
        url: 'https://doi.org/10.1139/e70-001?api_key=secret-token-123',
        doi: '10.1139/e70-001',
        year: 1970,
        oaStatus: 'open',
        accessStatus: 'open_access',
        retrievedContentLevel: 'full_text',
        pdfExtractionStatus: 'not_applicable',
        contentSha256: 'a'.repeat(64),
        extractedCharCount: 1500,
        cacheRelativePath: 'primary/russell-1970.txt',
        retrievedAt: '2026-12-16T00:00:00.000Z',
      },
    ],
  };

  const manifestDigest = computeSourcesManifestDigest(sourcesManifest);
  const verifiedSourceDigest = computeVerifiedSourceDigest(
    draft,
    manifestDigest,
    mediaAssets
  );

  const bundleDraft: SpeciesBundle = {
    schemaVersion: 1,
    speciesSlug,
    targetSnapshotId: 'maastrichtian-70ma',
    targetRegionSlug: 'western-north-america',
    verifiedSourceDigest,
    localizedBundleDigest: 'placeholder',
    verificationVerdict: verdict,
    locale: 'en+es',
    summary: baseSummary,
    story: baseStory,
    specimens: [baseSpecimen],
    mediaAssets,
    evidenceDir: `research/evidence/${speciesSlug}`,
  };
  const bundle = SpeciesBundleSchema.parse({
    ...bundleDraft,
    localizedBundleDigest: computeLocalizedBundleDigest(bundleDraft),
  });

  const dossier: SeedDossier = {
    speciesSlug,
    binomialName: 'Daspletosaurus torosus',
    targetSnapshotId: 'maastrichtian-70ma',
    targetRegionSlug: 'western-north-america',
    ageRangeMa: [68, 66],
    ageStats: {
      fullSpanMa: [68, 66],
      primaryWindowMa: [68, 66],
      outlierCount: 0,
    },
    geoCompatibility: {
      status: 'compatible',
      matchedCountries: ['CA'],
      matchedFormations: ['Hell Creek'],
      paleoWithinBounds: true,
      reason: 'Compatible test fixture.',
    },
    formations: ['Hell Creek Formation'],
    occurrenceLeads: [],
    specimenLeads: [],
    sources: [
      {
        id: 'russell-1970',
        title: 'Tyrannosaurs from the Late Cretaceous of western Canada',
        url: 'https://doi.org/10.1139/e70-001?api_key=secret-token-123',
        doi: '10.1139/e70-001',
        year: 1970,
        provider: 'openalex',
        oaStatus: 'open',
        retrievedContentLevel: 'full_text',
        pdfExtractionStatus: 'not_applicable',
        accessStatus: 'open_access',
        contentSha256: 'a'.repeat(64),
        extractedCharCount: 1500,
        excerpt: 'Bounded excerpt mentioning token=my-secret-value.',
      },
    ],
    mediaCandidates: [],
    generatedAt: '2026-12-16T00:00:00.000Z',
  };

  const verificationReport: VerificationReport = {
    speciesSlug,
    targetSnapshotId: 'maastrichtian-70ma',
    verdict,
    snapshotCompatible: true,
    geoCompatible: true,
    sourceAccess: [
      {
        sourceId: 'russell-1970',
        url: 'https://doi.org/10.1139/e70-001',
        accessStatus: 'open_access',
        retrievedContentLevel: 'full_text',
        inspected: true,
        note: 'Verified full text.',
      },
    ],
    inspectedSourceIds: ['russell-1970'],
    claimChecks: [
      {
        claimPath: 'summary.scientificEvaluation',
        verificationStatus: 'verified_supported',
        currentEvidenceLevel: 'observed',
        recommendedEvidenceLevel: 'observed',
        inspectedSourceIds: ['russell-1970'],
        notes: 'Supported.',
      },
    ],
    followUpRequests: null,
    blockingIssues: [],
    recommendations: [],
  };

  const claimTraceability: ClaimTraceability = {
    schemaVersion: 1,
    speciesSlug,
    targetSnapshotId: 'maastrichtian-70ma',
    generatedAt: '2026-12-16T00:00:00.000Z',
    draftSha256: canonicalSha256(draft),
    claims: [
      {
        claimId: 'claim-1',
        claimPath: 'summary.scientificEvaluation',
        claimTextEn: 'Daspletosaurus torosus lived in Late Cretaceous western North America.',
        evidenceLevel: 'observed',
        verificationStatus: 'verified_supported',
        recommendedEvidenceLevel: 'observed',
        citedUrls: ['https://doi.org/10.1139/e70-001'],
        citedDois: ['10.1139/e70-001'],
        inspectedSourceIds: ['russell-1970'],
        sourceSha256s: ['a'.repeat(64)],
      },
    ],
  };

  return {
    bundle,
    dossier,
    claimTraceability,
    verificationReport,
    sourcesManifest,
    draft,
  };
}

describe('Phase 5B Packet 5: Lock-safe Promoter & Shadow Registry Validation', () => {
  it('stages candidate bundle and sanitized evidence in stage_only mode without touching live dirs', () => {
    const root = makeTempDir('evofera-promo-stage-');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const stageDir = path.join(root, 'tmp', 'pipeline-runs', 'run-1', 'staged', 'daspletosaurus-torosus');

    const fixture = buildPromotionFixture();
    const res = promoteVerifiedSpecies(fixture, {
      mode: 'stage_only',
      stageDir,
      bundlesDir,
      evidenceRoot,
      extraSecrets: ['my-secret-value'],
    });

    expect(res.mode).toBe('stage_only');
    expect(fs.existsSync(path.join(stageDir, 'bundle.json'))).toBe(true);
    expect(fs.existsSync(res.evidenceFiles.seedDossierPath)).toBe(true);
    expect(fs.existsSync(res.evidenceFiles.claimTraceabilityPath)).toBe(true);
    expect(fs.existsSync(res.evidenceFiles.verificationReportPath)).toBe(true);
    expect(fs.existsSync(res.evidenceFiles.sourcesManifestPath)).toBe(true);
    expect(fs.existsSync(bundlesDir)).toBe(false);
    expect(fs.existsSync(evidenceRoot)).toBe(false);

    const writtenDossier = fs.readFileSync(res.evidenceFiles.seedDossierPath, 'utf8');
    expect(writtenDossier).not.toContain('secret-token-123');
    expect(writtenDossier).not.toContain('my-secret-value');
    expect(res.registrySpeciesCount).toBe(
      CONTENT_REGISTRY.speciesSummaries.length + 1
    );
  });

  it('promotes live with deterministic index.ts, sanitized evidence, and lock release', () => {
    const root = makeTempDir('evofera-promo-live-');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');

    const fixture = buildPromotionFixture();
    const res = promoteVerifiedSpecies(fixture, {
      mode: 'live',
      bundlesDir,
      evidenceRoot,
    });

    expect(res.mode).toBe('live');
    expect(fs.existsSync(path.join(bundlesDir, 'daspletosaurus-torosus.json'))).toBe(true);
    expect(fs.existsSync(path.join(bundlesDir, 'index.ts'))).toBe(true);
    expect(fs.existsSync(path.join(bundlesDir, INTEGRATE_LOCK_FILENAME))).toBe(false);

    const indexText = fs.readFileSync(path.join(bundlesDir, 'index.ts'), 'utf8');
    expect(indexText).toContain("import daspletosaurusTorosusBundle from './daspletosaurus-torosus.json';");
    expect(indexText).toContain('export const PUBLISHED_SPECIES_BUNDLES: SpeciesBundle[] = [');

    // Rejects second live promotion without allowUpdate
    expect(() =>
      promoteVerifiedSpecies(fixture, {
        mode: 'live',
        bundlesDir,
        evidenceRoot,
      })
    ).toThrow(/already exists/i);

    // Allows overwrite with allowUpdate: true
    const updated = promoteVerifiedSpecies(fixture, {
      mode: 'live',
      bundlesDir,
      evidenceRoot,
      allowUpdate: true,
    });
    expect(updated.registrySpeciesCount).toBe(
      CONTENT_REGISTRY.speciesSummaries.length + 1
    );
  });

  it('rejects active advisory lockfile and breaks stale or dead-PID locks', () => {
    const root = makeTempDir('evofera-promo-lock-');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const fixture = buildPromotionFixture();

    const releaseActive = acquireIntegrationLock(bundlesDir, 'other-species', 60_000);
    try {
      expect(() =>
        promoteVerifiedSpecies(fixture, {
          mode: 'live',
          bundlesDir,
          evidenceRoot,
          staleLockMs: 60_000,
        })
      ).toThrow(IntegrationLockError);
    } finally {
      releaseActive();
    }

    // Stale lock by age
    const lockPath = path.join(bundlesDir, INTEGRATE_LOCK_FILENAME);
    fs.writeFileSync(
      lockPath,
      JSON.stringify({
        pid: process.pid,
        startedAt: new Date(Date.now() - 600_000).toISOString(),
        speciesSlug: 'stale-species',
      }),
      'utf8'
    );
    const resAfterAgeStale = promoteVerifiedSpecies(fixture, {
      mode: 'live',
      bundlesDir,
      evidenceRoot,
      staleLockMs: 5_000,
    });
    expect(resAfterAgeStale.mode).toBe('live');
    expect(fs.existsSync(lockPath)).toBe(false);

    // Stale lock by dead PID
    fs.writeFileSync(
      lockPath,
      JSON.stringify({
        pid: 99999999,
        startedAt: new Date().toISOString(),
        speciesSlug: 'dead-pid-species',
      }),
      'utf8'
    );
    const resAfterDeadPid = promoteVerifiedSpecies(fixture, {
      mode: 'live',
      bundlesDir,
      evidenceRoot,
      allowUpdate: true,
      staleLockMs: 300_000,
    });
    expect(resAfterDeadPid.mode).toBe('live');
    expect(fs.existsSync(lockPath)).toBe(false);
  });

  it('rolls back all live writes and releases lock when a write fails mid-promotion', () => {
    const root = makeTempDir('evofera-promo-rollback-');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    fs.mkdirSync(bundlesDir, { recursive: true });
    const indexPath = path.join(bundlesDir, 'index.ts');
    const originalIndex = "import type { SpeciesBundle } from '@/lib/schemas/science';\nexport const PUBLISHED_SPECIES_BUNDLES: SpeciesBundle[] = [];\n";
    fs.writeFileSync(indexPath, originalIndex, 'utf8');

    const fixture = buildPromotionFixture();
    let writeCount = 0;

    expect(() =>
      promoteVerifiedSpecies(fixture, {
        mode: 'live',
        bundlesDir,
        evidenceRoot,
        atomicWriteImpl: (filePath, content) => {
          writeCount += 1;
          if (writeCount === 4) {
            throw new Error('Simulated disk full failure on evidence write');
          }
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, content, 'utf8');
        },
      })
    ).toThrow(/Simulated disk full failure/);

    // Original index.ts restored; new bundle & evidence files rolled back; lock released.
    expect(fs.readFileSync(indexPath, 'utf8')).toBe(originalIndex);
    expect(fs.existsSync(path.join(bundlesDir, 'daspletosaurus-torosus.json'))).toBe(false);
    expect(fs.existsSync(path.join(evidenceRoot, 'daspletosaurus-torosus'))).toBe(false);
    expect(fs.existsSync(path.join(bundlesDir, INTEGRATE_LOCK_FILENAME))).toBe(false);
  });

  it('rejects digest mismatches, strict-no-caveats violations, and missing local media files', () => {
    const root = makeTempDir('evofera-promo-reject-');
    const stageDir = path.join(root, 'staged');
    const bundlesDir = path.join(root, 'bundles');
    const evidenceRoot = path.join(root, 'evidence');
    const publicDir = path.join(root, 'public');

    // Digest mismatch: localizedBundleDigest
    const badLoc = buildPromotionFixture();
    badLoc.bundle.localizedBundleDigest = '0'.repeat(64);
    expect(() =>
      promoteVerifiedSpecies(badLoc, { mode: 'stage_only', stageDir, bundlesDir, evidenceRoot })
    ).toThrow(PromotionValidationError);

    // Digest mismatch: verifiedSourceDigest
    const badSrc = buildPromotionFixture();
    const tamperedDraft = {
      ...badSrc.bundle,
      verifiedSourceDigest: 'f'.repeat(64),
    };
    tamperedDraft.localizedBundleDigest = computeLocalizedBundleDigest(tamperedDraft);
    expect(() =>
      promoteVerifiedSpecies(
        { ...badSrc, bundle: tamperedDraft },
        { mode: 'stage_only', stageDir, bundlesDir, evidenceRoot }
      )
    ).toThrow(/verifiedSourceDigest mismatch/);

    // strictNoCaveats rejects pass_with_caveats
    const caveatsFixture = buildPromotionFixture({ verdict: 'pass_with_caveats' });
    expect(() =>
      promoteVerifiedSpecies(caveatsFixture, {
        mode: 'stage_only',
        stageDir,
        bundlesDir,
        evidenceRoot,
        strictNoCaveats: true,
      })
    ).toThrow(/strict-no-caveats/i);

    // Missing local /media/ asset file in publicDir
    const mediaFixture = buildPromotionFixture({
      localMediaSrc: '/media/species/missing-daspletosaurus.webp',
    });
    expect(() =>
      promoteVerifiedSpecies(mediaFixture, {
        mode: 'stage_only',
        stageDir,
        bundlesDir,
        evidenceRoot,
        publicDir,
      })
    ).toThrow(/missing local file/);

    // Creating the local media file makes shadow validation succeed
    const mediaPath = path.join(publicDir, 'media', 'species', 'missing-daspletosaurus.webp');
    fs.mkdirSync(path.dirname(mediaPath), { recursive: true });
    fs.writeFileSync(mediaPath, 'webp-bytes', 'utf8');
    const missingSource = buildPromotionFixture({
      localMediaSrc: '/media/species/missing-daspletosaurus.webp',
      paleoartSource: {
        src: '/media/originals/missing-source.webp',
        alt: { en: 'Original artwork' },
        title: 'Daspletosaurus',
        artist: 'Museum Archive',
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      },
    });
    expect(() => promoteVerifiedSpecies(missingSource, {
      mode: 'stage_only', stageDir, bundlesDir, evidenceRoot, publicDir,
    })).toThrow(/missing local file.*missing-source/);

    const okMedia = promoteVerifiedSpecies(mediaFixture, {
      mode: 'stage_only',
      stageDir,
      bundlesDir,
      evidenceRoot,
      publicDir,
    });
    expect(okMedia.registrySpeciesCount).toBe(
      CONTENT_REGISTRY.speciesSummaries.length + 1
    );
  });
});
