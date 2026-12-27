import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { CONTENT_REGISTRY, validateContentRegistryStructure } from '../../../src/content/registry';
import type { MediaAssetRecord } from '../../../src/lib/schemas/science';
import { buildCandidateSpeciesBundle } from '../integrate/bundle';
import {
  StrictSpanishLocalizationSchema,
  applySpanishLocalization,
  assertLocalizationStructuralInvariance,
  buildSpanishLocalizationPrompt,
  type StrictSpanishLocalization,
} from '../integrate/localize';
import {
  checkSnapshotCompatibility,
  computeContractsDelta,
  validateAgainstShadowRegistry,
} from '../integrate/shadow-validate';
import type { ResearchDraft, VerificationReport } from '../schemas';

function makeTrexResearchDraft(): ResearchDraft {
  return {
    speciesSlug: 'tyrannosaurus-rex',
    targetSnapshotId: 'maastrichtian-70ma',
    summary: {
      slug: 'tyrannosaurus-rex',
      binomialName: 'Tyrannosaurus rex',
      commonLabel: { en: 'Tyrant lizard king' },
      cladeLabel: { en: 'Tyrannosauridae' },
      dietCategory: 'carnivore',
      ageRangeMa: [68, 66],
      regionSlugs: ['western-north-america'],
      hook: { en: 'Apex late Maastrichtian theropod from western North America.' },
      distinguishingFeature: { en: 'Deeply reinforced skull and bone-crushing dentition.' },
      ecologicalSummary: { en: 'Large-bodied predator in Hell Creek floodplains.' },
      heroMediaId: 'trex-hero',
      scientificEvaluation: {
        status: 'observed',
        verificationState: 'verified',
        evidenceBasis: { en: 'Multiple articulated cranial and postcranial skeletons.' },
        citations: [
          {
            label: 'Osborn (1905) Tyrannosaurus rex description',
            url: 'https://doi.org/10.1206/0003-0090(1905)021[0259:TR]2.0.CO;2',
            year: 1905,
          },
        ],
      },
    },
    story: {
      speciesSlug: 'tyrannosaurus-rex',
      subtitle: { en: 'Late Maastrichtian apex predator' },
      overview: { en: 'Known from extensive Hell Creek and Lance Formation specimens.' },
      chapters: [
        {
          id: 'fossil-evidence-overview',
          kind: 'fossil_evidence',
          title: { en: 'Key Specimens' },
          summary: { en: 'Articulated skeletons preserve skull and limb proportions.' },
          recoveredSummary: { en: 'Nearly complete skulls, vertebrae, and hindlimbs.' },
          reconstructedSummary: { en: 'Soft-tissue musculature and integumental details.' },
          specimenIds: ['fmnh-pr-2081'],
          claims: [
            {
              text: { en: 'FMNH PR 2081 preserves over 85 percent of the skeleton.' },
              evidenceLevel: 'observed',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Brochu (2003) FMNH PR 2081 osteology',
                  url: 'https://doi.org/10.1671/0272-4634(2003)022[0001:OOTR]2.0.CO;2',
                  year: 2003,
                },
              ],
            },
          ],
        },
        {
          id: 'bite-biomechanics',
          kind: 'biomechanics',
          title: { en: 'Bite Force' },
          summary: { en: 'Cranial musculature models indicate high bite forces.' },
          measurements: [
            {
              label: { en: 'Posterior bite force' },
              value: { en: '35,000-57,000 N' },
              method: { en: '3D muscular reconstruction' },
              evidenceLevel: 'inferred',
            },
          ],
          claims: [
            {
              text: { en: 'Skull geometry supported high-force osteophagous bites.' },
              evidenceLevel: 'inferred',
              verificationState: 'verified',
              citations: [
                {
                  label: 'Bates & Falkingham (2012)',
                  url: 'https://doi.org/10.1098/rsbl.2012.0056',
                  year: 2012,
                },
              ],
            },
          ],
        },
      ],
    },
    specimens: [
      {
        id: 'fmnh-pr-2081',
        catalogNumber: 'FMNH PR 2081',
        nickname: 'Sue',
        speciesSlug: 'tyrannosaurus-rex',
        repository: 'Field Museum of Natural History',
        localityLabel: { en: 'Cheyenne River Sioux Reservation, South Dakota' },
        formation: 'Hell Creek Formation',
        ageRangeMa: [67, 66],
        localityPrecision: 'county',
        coordinatesLonLat: [-102.3, 45.2],
        preservedMaterial: { en: 'Articulated skull and postcranial skeleton' },
        reconstructedNote: { en: 'Missing portions of tail and forelimb phalanges' },
        revealsNote: { en: 'Documents adult skeletal pathology and growth.' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'verified',
          evidenceBasis: { en: 'Direct osteological examination of FMNH PR 2081.' },
          citations: [
            {
              label: 'Brochu (2003)',
              url: 'https://doi.org/10.1671/0272-4634(2003)022[0001:OOTR]2.0.CO;2',
              year: 2003,
            },
          ],
        },
      },
    ],
    citations: [
      {
        label: 'Bates & Falkingham (2012)',
        doi: '10.1098/rsbl.2012.0056',
        url: 'https://doi.org/10.1098/rsbl.2012.0056',
        year: 2012,
      },
    ],
    doiCoverage: {
      totalCitations: 1,
      citationsWithDoi: 1,
      citationsWithNonDoiUrl: 0,
      coverageRatio: 1,
    },
  };
}

function makeCandidateMedia(): MediaAssetRecord[] {
  return [
    {
      id: 'trex-hero',
      kind: 'paleoart',
      src: '/media/species/tyrannosaurus-rex.webp',
      alt: { en: 'Tyrannosaurus rex life restoration' },
      isConceptIllustration: true,
      legalRights: {
        license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        creator: 'Evofera Test',
        sourceUrl: 'https://example.org/trex-hero',
        attributionRequired: true,
        attributionText: { en: 'Evofera Test (CC BY 4.0)' },
        derivativesPermitted: true,
      },
      scientificEvaluation: {
        status: 'inferred',
        verificationState: 'provisional',
        evidenceBasis: { en: 'Skeletal proportions based on FMNH PR 2081.' },
        citations: [
          {
            label: 'Brochu (2003)',
            url: 'https://doi.org/10.1671/0272-4634(2003)022[0001:OOTR]2.0.CO;2',
            year: 2003,
          },
        ],
      },
    },
  ];
}

function makeTrexTranslations(): StrictSpanishLocalization {
  return {
    speciesSlug: 'tyrannosaurus-rex',
    summary: {
      commonLabel: 'Rey lagarto tirano',
      cladeLabel: 'Tyrannosauridae',
      hook: 'Teropodo apical del Maastrichtiano tardio en el oeste de Norteamerica.',
      distinguishingFeature: 'Craneo profundamente reforzado y denticion trituradora de huesos.',
      ecologicalSummary: 'Depredador de gran tamano en las llanuras aluviales de Hell Creek.',
      scientificEvaluationNotes: null,
    },
    story: {
      subtitle: 'Depredador apical del Maastrichtiano tardio',
      overview: 'Conocido por extensos ejemplares de las formaciones Hell Creek y Lance.',
      chapters: [
        {
          id: 'fossil-evidence-overview',
          title: 'Especimenes clave',
          summary: 'Esqueletos articulados preservan proporciones craneales y de extremidades.',
          claims: ['FMNH PR 2081 preserva mas del 85 por ciento del esqueleto.'],
          body: null,
          items: null,
          preservedElements: null,
          inferredElements: null,
          uncertainQuestions: null,
          timelineStages: null,
          ontogenyStages: null,
          measurements: null,
          coexistingTaxaNote: null,
          recoveredSummary: 'Craneos, vertebras y extremidades posteriores casi completos.',
          reconstructedSummary: 'Musculatura de tejidos blandos y detalles tegumentarios.',
          traitName: null,
          evolutionaryContext: null,
        },
        {
          id: 'bite-biomechanics',
          title: 'Fuerza de mordida',
          summary: 'Modelos de musculatura craneal indican altas fuerzas de mordida.',
          claims: ['La geometria craneal soportaba mordidas osteofagas de alta fuerza.'],
          body: null,
          items: null,
          preservedElements: null,
          inferredElements: null,
          uncertainQuestions: null,
          timelineStages: null,
          ontogenyStages: null,
          measurements: [
            {
              label: 'Fuerza de mordida posterior',
              value: '35,000-57,000 N',
              method: 'Reconstruccion muscular 3D',
            },
          ],
          coexistingTaxaNote: null,
          recoveredSummary: null,
          reconstructedSummary: null,
          traitName: null,
          evolutionaryContext: null,
        },
      ],
    },
    specimens: [
      {
        id: 'fmnh-pr-2081',
        localityLabel: 'Reserva Sioux del rio Cheyenne, Dakota del Sur',
        preservedMaterial: 'Craneo articulado y esqueleto postcraneal',
        reconstructedNote: 'Porciones faltantes de la cola y falanges anteriores',
        revealsNote: 'Documenta patologia esqueletica adulta y crecimiento.',
        scientificEvaluationNotes: null,
      },
    ],
  };
}

describe('Phase 5A Packet 4B: Registry Reuse, Localization & Bundle Integration', () => {
  it('validates a compatible T. rex [68, 66] candidate with distinct 5a slug against real validateContentRegistryStructure without mutating CONTENT_REGISTRY', () => {
    const beforeCounts = {
      summaries: CONTENT_REGISTRY.speciesSummaries.length,
      stories: CONTENT_REGISTRY.speciesStories.length,
      specimens: CONTENT_REGISTRY.specimens.length,
      media: CONTENT_REGISTRY.mediaAssets.length,
      wnaFeatured: [
        ...CONTENT_REGISTRY.regions.find((r) => r.slug === 'western-north-america')!
          .featuredSpeciesSlugs,
      ],
    };

    const draft = makeTrexResearchDraft();
    const bundle = buildCandidateSpeciesBundle(draft, makeCandidateMedia(), {
      candidateSlug: 'tyrannosaurus-rex-5a',
      withCandidateIds: true,
      verificationVerdict: 'pass',
    });

    expect(bundle.speciesSlug).toBe('tyrannosaurus-rex-5a');
    expect(bundle.summary.slug).toBe('tyrannosaurus-rex-5a');
    expect(bundle.story.speciesSlug).toBe('tyrannosaurus-rex-5a');
    expect(bundle.specimens[0].id).toBe('fmnh-pr-2081-5a');
    expect(bundle.mediaAssets[0].id).toBe('trex-hero-5a');
    expect(bundle.summary.heroMediaId).toBe('trex-hero-5a');

    const compat = checkSnapshotCompatibility(bundle, CONTENT_REGISTRY);
    expect(compat.compatible).toBe(true);

    const validation = validateAgainstShadowRegistry(bundle, CONTENT_REGISTRY);
    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.status).toBe('validated');
      expect(validation.linkedRegionSlugs).toEqual(['western-north-america']);
      expect(validation.shadowCounts.speciesSummaries).toBe(beforeCounts.summaries + 1);
      expect(validation.shadowCounts.speciesStories).toBe(beforeCounts.stories + 1);
      expect(validation.shadowCounts.specimens).toBe(beforeCounts.specimens + 1);
      expect(validation.shadowCounts.mediaAssets).toBe(beforeCounts.media + 1);
    }

    // Live CONTENT_REGISTRY must remain completely untouched
    expect(CONTENT_REGISTRY.speciesSummaries).toHaveLength(beforeCounts.summaries);
    expect(CONTENT_REGISTRY.speciesStories).toHaveLength(beforeCounts.stories);
    expect(CONTENT_REGISTRY.specimens).toHaveLength(beforeCounts.specimens);
    expect(CONTENT_REGISTRY.mediaAssets).toHaveLength(beforeCounts.media);
    expect(
      CONTENT_REGISTRY.regions.find((r) => r.slug === 'western-north-america')!
        .featuredSpeciesSlugs
    ).toEqual(beforeCounts.wnaFeatured);
    expect(validateContentRegistryStructure(CONTENT_REGISTRY)).toEqual({ ok: true });
  });

  it('triggers blocked_snapshot_mismatch cleanly for Spinosaurus [100, 94] and Metriacanthosaurus [163, 157] without mutating regions', () => {
    const wnaFeaturedBefore = [
      ...CONTENT_REGISTRY.regions.find((r) => r.slug === 'western-north-america')!
        .featuredSpeciesSlugs,
    ];
    const morrisonFeaturedBefore = [
      ...CONTENT_REGISTRY.regions.find((r) => r.slug === 'morrison-basin')!.featuredSpeciesSlugs,
    ];

    const spinosaurusCheck = checkSnapshotCompatibility(
      {
        targetSnapshotId: 'maastrichtian-70ma',
        targetRegionSlug: 'western-north-america',
        ageRangeMa: [100, 94],
      },
      CONTENT_REGISTRY
    );
    expect(spinosaurusCheck.compatible).toBe(false);
    expect(spinosaurusCheck.status).toBe('blocked_snapshot_mismatch');

    const metriacanthosaurusCheck = checkSnapshotCompatibility(
      {
        targetSnapshotId: 'late-jurassic-150ma',
        targetRegionSlug: 'morrison-basin',
        ageRangeMa: [163, 157],
      },
      CONTENT_REGISTRY
    );
    expect(metriacanthosaurusCheck.compatible).toBe(false);
    expect(metriacanthosaurusCheck.status).toBe('blocked_snapshot_mismatch');

    // Also verify via full bundle + validateAgainstShadowRegistry
    const metriDraft = makeTrexResearchDraft();
    metriDraft.speciesSlug = 'metriacanthosaurus-parkeri-5a';
    metriDraft.targetSnapshotId = 'late-jurassic-150ma';
    metriDraft.summary.slug = 'metriacanthosaurus-parkeri-5a';
    metriDraft.summary.binomialName = 'Metriacanthosaurus parkeri';
    metriDraft.summary.ageRangeMa = [163, 157];
    metriDraft.summary.regionSlugs = ['morrison-basin'];
    metriDraft.story.speciesSlug = 'metriacanthosaurus-parkeri-5a';
    metriDraft.specimens[0].speciesSlug = 'metriacanthosaurus-parkeri-5a';
    metriDraft.specimens[0].ageRangeMa = [163, 157];

    const metriBundle = buildCandidateSpeciesBundle(metriDraft, makeCandidateMedia(), {
      withCandidateIds: true,
    });
    const shadowResult = validateAgainstShadowRegistry(metriBundle, CONTENT_REGISTRY);
    expect(shadowResult.ok).toBe(false);
    if (!shadowResult.ok) {
      expect(shadowResult.status).toBe('blocked_snapshot_mismatch');
      expect(shadowResult.reason).toContain('does not overlap');
    }

    expect(
      CONTENT_REGISTRY.regions.find((r) => r.slug === 'western-north-america')!
        .featuredSpeciesSlugs
    ).toEqual(wnaFeaturedBefore);
    expect(
      CONTENT_REGISTRY.regions.find((r) => r.slug === 'morrison-basin')!.featuredSpeciesSlugs
    ).toEqual(morrisonFeaturedBefore);
  });

  it('computeContractsDelta accurately flags non-DOI primary URLs vs ^https://doi.org/ and tracks es completeness', () => {
    const draft = makeTrexResearchDraft();
    // Replace one story claim citation URL with a non-DOI museum URL
    draft.story.chapters[1].claims[0].citations[0].url =
      'https://paleobiodb.org/classic/basicCollectionSearch?collection_no=12345';

    const bundle = buildCandidateSpeciesBundle(draft, makeCandidateMedia(), {
      candidateSlug: 'tyrannosaurus-rex-5a',
      withCandidateIds: true,
    });

    const delta = computeContractsDelta(bundle);
    expect(delta.doiCompliance.passesStrictDoiRule).toBe(false);
    expect(delta.doiCompliance.nonDoiCitations).toHaveLength(1);
    expect(delta.doiCompliance.nonDoiCitations[0]).toMatchObject({
      location: 'story.chapters.bite-biomechanics.claims[0].citations[0]',
      url: 'https://paleobiodb.org/classic/basicCollectionSearch?collection_no=12345',
    });
    expect(delta.doiCompliance.strictDoiCitations).toBe(delta.doiCompliance.totalCitations - 1);
    expect(delta.esCompleteness.isComplete).toBe(false);
    expect(delta.esCompleteness.translatedFields).toBe(0);
    expect(delta.esCompleteness.missingEsPaths.length).toBeGreaterThan(0);
  });

  it('applySpanishLocalization + assertLocalizationStructuralInvariance passes on clean translation and throws if evidenceLevel or coordinatesLonLat is altered', () => {
    const jsonSchema = z.toJSONSchema(StrictSpanishLocalizationSchema) as {
      required?: string[];
      properties?: Record<string, unknown>;
    };
    expect(jsonSchema.required).toEqual(Object.keys(jsonSchema.properties ?? {}));

    const draft = makeTrexResearchDraft();
    const blockedReport: VerificationReport = {
      speciesSlug: 'tyrannosaurus-rex',
      targetSnapshotId: 'maastrichtian-70ma',
      overallVerdict: 'fail',
      snapshotCompatible: true,
      claimChecks: [
        {
          claimPath: 'story.chapters[0].claims[0]',
          verdict: 'unsupported',
          evidenceLevel: 'observed',
          notes: 'Missing support',
        },
      ],
      citationChecks: [
        {
          label: 'Brochu (2003)',
          resolvable: true,
          hasDoi: true,
          hasPersistentUrl: true,
        },
      ],
      blockingIssues: ['Unsupported claim'],
      recommendations: ['Fix claim'],
    };
    expect(() => buildSpanishLocalizationPrompt(draft, blockedReport)).toThrow(
      /Cannot localize unverified draft/
    );

    const prompt = buildSpanishLocalizationPrompt(draft);
    expect(prompt).toContain('Tyrant lizard king');
    expect(prompt).toContain('StrictSpanishLocalizationSchema');

    const localized = applySpanishLocalization(draft, makeTrexTranslations());
    expect(() => assertLocalizationStructuralInvariance(draft, localized)).not.toThrow();
    expect(localized.summary.hook.es).toBe(
      'Teropodo apical del Maastrichtiano tardio en el oeste de Norteamerica.'
    );
    expect(localized.specimens[0].localityLabel.es).toBe(
      'Reserva Sioux del rio Cheyenne, Dakota del Sur'
    );

    // Mutate evidenceLevel on a claim -> must throw
    const mutatedEvidence = structuredClone(localized);
    mutatedEvidence.story.chapters[0].claims[0].evidenceLevel = 'uncertain';
    expect(() => assertLocalizationStructuralInvariance(draft, mutatedEvidence)).toThrow(
      /evidenceLevel/
    );

    // Mutate coordinatesLonLat on a specimen -> must throw
    const mutatedCoords = structuredClone(localized);
    mutatedCoords.specimens[0].coordinatesLonLat = [-102.4, 45.2];
    expect(() => assertLocalizationStructuralInvariance(draft, mutatedCoords)).toThrow(
      /coordinatesLonLat/
    );
  });
});
