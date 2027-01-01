import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DatasetLicenseRecordSchema,
  FossilSpecimenSchema,
  MediaAssetRecordSchema,
  ScientificEvaluationSchema,
  SpeciesCollectionSummarySchema,
  StoryChapterSchema,
  StoryClaimSchema,
  StoryWidgetSchema,
  ageRangesOverlap,
} from '@/lib/schemas/science';
import { getReferenceMetricValue, REFERENCE_OBJECTS } from '@/content/reference-objects';
import { PUBLISHED_SPECIES_BUNDLES } from '@/content/bundles';
import { uiCopyEn, uiCopyEs } from '@/content/locales/en';
import {
  MediaCandidateSchema,
  ProviderDiagnosticSchema,
} from '../../scripts/research/schemas/dossier';
import {
  exhibitionHref,
  mapHref,
  resolveMapContext,
  resolveRegionContext,
  resolveSpeciesContext,
  specimenHref,
  storyHref,
} from '@/lib/state/destinations';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import {
  CONTENT_REGISTRY,
  getMediaById,
  getRegionsForSnapshot,
  getSnapshotById,
  getSpeciesForRegion,
  getSpecimenById,
  getStoryForSpecies,
  validateContentRegistryStructure,
  type ContentRegistry,
} from '@/content/registry';

const BASE_LEGAL_RIGHTS = {
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  creator: 'Evofera Test',
  sourceUrl: 'https://example.com/asset',
  attributionRequired: true,
  attributionText: { en: 'Evofera Test (CC BY 4.0)', es: 'Evofera Test (CC BY 4.0)' },
  derivativesPermitted: true,
};

describe('Scientific provenance and schema contracts', () => {
  it('validates the live registry and Western North America featured collection cleanly', () => {
    expect(validateContentRegistryStructure(CONTENT_REGISTRY)).toEqual({ ok: true });
    expect(getSnapshotById('maastrichtian-70ma')?.plateModelAgeMa).toBe(70);
    expect(getRegionsForSnapshot('maastrichtian-70ma').map(r => r.slug)).toContain('western-north-america');

    const wnaSpecies = getSpeciesForRegion('western-north-america');
    expect(wnaSpecies.map((s) => s.slug).slice(0, 3)).toEqual([
      'tyrannosaurus-rex',
      'triceratops-horridus',
      'edmontosaurus-annectens',
    ]);
    const profileLicenses = {
      'ankylosaurus-magniventris': 'CC0 1.0 Universal',
      'edmontosaurus-annectens': 'CC BY 3.0',
      'triceratops-horridus': 'CC BY 4.0',
      'tyrannosaurus-rex': 'CC BY 3.0',
    };
    for (const [slug, license] of Object.entries(profileLicenses)) {
      const sp = wnaSpecies.find(animal => animal.slug === slug)!;
      const hero = getMediaById(sp.heroMediaId);
      expect(hero?.src).toBe(`/media/species/${slug}.webp`);
      expect(hero?.scientificEvaluation.verificationState).toBe('provisional');
      expect(['inferred', 'model_reconstruction']).toContain(hero?.scientificEvaluation.status);

      const silhouette = getMediaById(sp.silhouetteMediaId);
      expect(silhouette?.src).toBe(`/media/silhouettes/${slug}.svg`);
      expect(silhouette?.legalRights.license).toBe(license);
      expect(silhouette?.scientificEvaluation.verificationState).toBe('provisional');
    }

    for (const asset of CONTENT_REGISTRY.mediaAssets) {
      if (asset.src.startsWith('/')) {
        expect(fs.existsSync(path.join(process.cwd(), 'public', asset.src))).toBe(true);
      }
    }

    for (const sp of CONTENT_REGISTRY.speciesSummaries) {
      expect(sp.nameDetails?.pronunciation.en).toBeTruthy();
      expect(sp.nameDetails?.pronunciation.es).toBeTruthy();
      expect(sp.nameDetails?.meaning.en).toBeTruthy();
      expect(sp.nameDetails?.meaning.es).toBeTruthy();
      expect(sp.nameDetails?.etymologyNote?.en).toBeTruthy();
      expect(sp.nameDetails?.etymologyNote?.es).toBeTruthy();
      expect(sp.nameDetails?.citations[0]?.url).toMatch(/^https:\/\//);
    }
  });

  it('validates the original WNA stories, HTTPS citation links, and explicit Nanotyrannus uncertainty', () => {
    expect(CONTENT_REGISTRY.speciesStories.map((s) => s.speciesSlug)).toEqual(
      expect.arrayContaining([
        'tyrannosaurus-rex',
        'triceratops-horridus',
        'edmontosaurus-annectens',
      ])
    );

    for (const story of CONTENT_REGISTRY.speciesStories) {
      for (const chapter of story.chapters) {
        for (const claim of chapter.claims) {
          for (const citation of claim.citations) {
            expect(citation.url).toMatch(/^https:\/\//);
            if (citation.year !== undefined) {
              expect(citation.year).toBeTypeOf('number');
            }
          }
        }
      }
    }

    const trexStory = getStoryForSpecies('tyrannosaurus-rex');
    expect(trexStory).toBeDefined();
    const ontogenyChapter = trexStory?.chapters.find(
      (c) => c.kind === 'ontogeny'
    );
    expect(ontogenyChapter?.kind).toBe('ontogeny');
    const nanotyrannusClaim = ontogenyChapter?.claims.find(
      (claim) =>
        (claim.evidenceLevel === 'inferred' || claim.evidenceLevel === 'uncertain') &&
        /Nanotyrannus/i.test(claim.text.en) &&
        claim.citations.some((c) => c.url?.includes('10.1038/s41586-025-09801-6')) &&
        claim.citations.some((c) => c.url?.includes('10.1126/science.adx8706'))
    );
    expect(nanotyrannusClaim).toBeDefined();

    // All bundles follow the clean-prose rule: zero decorative em-dashes in summary/story copy
    for (const sp of CONTENT_REGISTRY.speciesSummaries) {
      const st = getStoryForSpecies(sp.slug);
      expect(JSON.stringify(sp)).not.toContain('\u2014');
      expect(JSON.stringify(st)).not.toContain('\u2014');
    }

    const allStoriesSerialized = JSON.stringify(CONTENT_REGISTRY.speciesStories);
    expect(allStoriesSerialized).not.toMatch(/Harrison Formation/i);
    for (const slug of ['tyrannosaurus-rex', 'triceratops-horridus', 'edmontosaurus-annectens'] as const) {
      expect(JSON.stringify(getStoryForSpecies(slug))).not.toMatch(/Judith River/i);
    }
    const ankyloJudithMatches = JSON.stringify(getStoryForSpecies('ankylosaurus-magniventris'))
      .match(/[^."]*Judith River[^."]*/gi) ?? [];
    for (const snippet of ankyloJudithMatches) {
      expect(snippet).toMatch(/Zuul/i);
    }

    const edmontosaurusSerialized = JSON.stringify(
      getStoryForSpecies('edmontosaurus-annectens')
    );
    expect(edmontosaurusSerialized).toMatch(/Dakota/);
    expect(edmontosaurusSerialized).not.toMatch(/rhamphotheca|beak sheath|beak traces/i);
  });

  it('validates the original WNA specimens, county precision bounds, and story specimen links', () => {
    const wnaSpecimenIds = [
      'usnm-555000',
      'fmnh-pr-2081',
      'mor-1125',
      'usnm-2100',
      'ndgs-2000',
      'amnh-5060',
    ];
    expect(CONTENT_REGISTRY.specimens.map((s) => s.id)).toEqual(
      expect.arrayContaining(wnaSpecimenIds)
    );

    for (const id of wnaSpecimenIds) {
      const specimen = getSpecimenById(id)!;
      expect(specimen).toBeDefined();
      expect(specimen.localityPrecision).toBe('county');
      expect(specimen.coordinatesLonLat).toBeDefined();
      const [lon, lat] = specimen.coordinatesLonLat!;
      expect(lon).toBeGreaterThanOrEqual(-120);
      expect(lon).toBeLessThanOrEqual(-95);
      expect(lat).toBeGreaterThanOrEqual(35);
      expect(lat).toBeLessThanOrEqual(55);
      expect(specimen.scientificEvaluation.citations.length).toBeGreaterThanOrEqual(1);
    }

    for (const story of CONTENT_REGISTRY.speciesStories) {
      for (const chapter of story.chapters) {
        if (chapter.kind === 'fossil_evidence') {
          expect(chapter.specimenIds.length).toBeGreaterThanOrEqual(1);
          for (const specId of chapter.specimenIds) {
            expect(getSpecimenById(specId)).toBeDefined();
          }
        }
      }
    }

    const sueSerialized = JSON.stringify(getSpecimenById('fmnh-pr-2081'));
    expect(sueSerialized).not.toContain('1987');

    const brexSerialized = JSON.stringify(getSpecimenById('mor-1125'));
    expect(brexSerialized).not.toMatch(/full skull mount/i);

    const dakotaSerialized = JSON.stringify(getSpecimenById('ndgs-2000'));
    expect(dakotaSerialized).not.toMatch(/rhamphotheca|beak/i);
  });

  it('validates published snapshots, regions and registry membership against the bundles', () => {
    expect(CONTENT_REGISTRY.snapshots.map((s) => s.plateModelAgeMa)).toEqual([70, 150, 230]);
    expect(CONTENT_REGISTRY.regions.map(r => r.slug)).toEqual(expect.arrayContaining([
      'western-north-america', 'morrison-basin', 'ischigualasto-basin',
    ]));
    const slugs = PUBLISHED_SPECIES_BUNDLES.map(b => b.speciesSlug);
    expect(CONTENT_REGISTRY.speciesSummaries.map(s => s.slug)).toEqual(slugs);
    expect(CONTENT_REGISTRY.speciesStories.map(s => s.speciesSlug)).toEqual(slugs);
    expect(CONTENT_REGISTRY.specimens.map(s => s.id)).toEqual(
      PUBLISHED_SPECIES_BUNDLES.flatMap(b => b.specimens.map(s => s.id))
    );
    expect(CONTENT_REGISTRY.mediaAssets.map(a => a.id)).toEqual(
      PUBLISHED_SPECIES_BUNDLES.flatMap(b => b.mediaAssets.map(a => a.id))
    );

    for (const snap of CONTENT_REGISTRY.snapshots) {
      expect(fs.existsSync(path.join(process.cwd(), 'public', snap.overlaysPath))).toBe(true);
      expect(fs.existsSync(path.join(process.cwd(), 'public', snap.manifestPath))).toBe(true);
    }

    const triassicSnap = getSnapshotById('late-triassic-230ma');
    expect(JSON.stringify(triassicSnap)).toMatch(/230 Ma and 220 Ma rather than 225 Ma/);

    const stegoMedia = getMediaById('stegosaurus-stenops-paleoart');
    expect(stegoMedia?.scientificEvaluation.notes?.en).toMatch(/angle of the tail spikes.*uncertain/i);

    const eoraptorStory = getStoryForSpecies('eoraptor-lunensis');
    const uncertainEoraptorClaim = eoraptorStory?.chapters
      .flatMap((c) => c.claims)
      .find((claim) => claim.evidenceLevel === 'uncertain');
    expect(uncertainEoraptorClaim).toBeDefined();

    expect(getSpecimenById('nhmuk-pv-r36730')?.localityPrecision).toBe('county');
    for (const specId of ['usnm-4734', 'usnm-4934', 'pvsj-407', 'pvsj-512']) {
      expect(getSpecimenById(specId)?.localityPrecision).toBe('formation');
    }
  });

  it('validates complete Spanish (es) LocalizedText coverage across all CONTENT_REGISTRY records', () => {
    const missing: string[] = [];
    let visitedLocalizedCount = 0;

    function visit(node: unknown, currentPath: string): void {
      if (Array.isArray(node)) {
        node.forEach((item, index) => visit(item, `${currentPath}[${index}]`));
        return;
      }
      if (!node || typeof node !== 'object') {
        return;
      }
      const record = node as Record<string, unknown>;
      if (typeof record.en === 'string') {
        visitedLocalizedCount += 1;
        if (typeof record.es !== 'string' || record.es.trim().length === 0) {
          missing.push(currentPath);
        }
        return;
      }
      for (const [key, value] of Object.entries(record)) {
        visit(value, `${currentPath}.${key}`);
      }
    }

    visit(CONTENT_REGISTRY.snapshots, 'snapshots');
    visit(CONTENT_REGISTRY.regions, 'regions');
    visit(CONTENT_REGISTRY.mediaAssets, 'mediaAssets');
    visit(CONTENT_REGISTRY.speciesSummaries, 'speciesSummaries');
    visit(CONTENT_REGISTRY.speciesStories, 'speciesStories');
    visit(CONTENT_REGISTRY.specimens, 'specimens');

    expect(visitedLocalizedCount).toBeGreaterThan(200);
    expect(missing).toEqual([]);
  });

  it('rejects placeholder scientific claims labeled as observed across all provenance schemas', () => {
    expect(
      ScientificEvaluationSchema.safeParse({
        status: 'observed',
        verificationState: 'placeholder',
        evidenceBasis: { en: 'Temporary prototype placeholder' },
        citations: [{ label: 'Placeholder note' }],
      }).success
    ).toBe(false);

    expect(
      StoryClaimSchema.safeParse({
        text: { en: 'Placeholder claim' },
        evidenceLevel: 'observed',
        verificationState: 'placeholder',
        citations: [{ label: 'Placeholder note' }],
      }).success
    ).toBe(false);

    expect(
      DatasetLicenseRecordSchema.safeParse({
        id: 'bad-ds',
        title: { en: 'Bad dataset' },
        creators: 'Unknown',
        year: 2025,
        citation: 'Bad citation',
        sourceUrl: 'https://example.com',
        legalRights: {
          license: 'CC BY 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
          attributionRequired: true,
          derivativesPermitted: true,
        },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'placeholder',
          modelName: 'None',
          resolution: 'N/A',
          notes: { en: 'Placeholder' },
        },
      }).success
    ).toBe(false);
  });

  it('rejects concept illustrations marked as verified or observed', () => {
    expect(
      MediaAssetRecordSchema.safeParse({
        id: 'bad-concept-verified',
        kind: 'paleoart',
        src: '/media/concept.webp',
        alt: { en: 'Concept art' },
        isConceptIllustration: true,
        legalRights: BASE_LEGAL_RIGHTS,
        scientificEvaluation: {
          status: 'inferred',
          verificationState: 'verified',
          evidenceBasis: { en: 'Concept art' },
          citations: [{ label: 'Mockup' }],
        },
      }).success
    ).toBe(false);

    expect(
      MediaAssetRecordSchema.safeParse({
        id: 'bad-concept-observed',
        kind: 'paleoart',
        src: '/media/concept.webp',
        alt: { en: 'Concept art' },
        isConceptIllustration: true,
        legalRights: BASE_LEGAL_RIGHTS,
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'provisional',
          evidenceBasis: { en: 'Concept art' },
          citations: [{ label: 'Mockup' }],
        },
      }).success
    ).toBe(false);
  });

  it('enforces [lon, lat] bounds and verified_site URL rules on FossilSpecimenSchema', () => {
    expect(
      FossilSpecimenSchema.safeParse({
        id: 'usnm-555000',
        catalogNumber: 'USNM 555000',
        speciesSlug: 'tyrannosaurus-rex',
        repository: 'Smithsonian NMNH',
        localityLabel: { en: 'McCone County, Montana, USA' },
        formation: 'Hell Creek Formation',
        ageRangeMa: [68, 66],
        localityPrecision: 'verified_site',
        coordinatesLonLat: [-106.2, 47.7],
        preservedMaterial: { en: 'Partial skeleton' },
        reconstructedNote: { en: 'Mounted skeleton with cast elements' },
        revealsNote: { en: 'Forelimb proportions' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'verified',
          evidenceBasis: { en: 'Museum catalog record' },
          citations: [{ label: 'Smithsonian NMNH' }], // missing URL for verified_site
        },
      }).success
    ).toBe(false);

    // Rejects swapped [lat, lon] when lon < -90
    expect(
      FossilSpecimenSchema.safeParse({
        id: 'swapped-coords',
        catalogNumber: 'USNM 555000',
        speciesSlug: 'tyrannosaurus-rex',
        repository: 'Smithsonian NMNH',
        localityLabel: { en: 'McCone County, Montana, USA' },
        formation: 'Hell Creek Formation',
        ageRangeMa: [68, 66],
        localityPrecision: 'county',
        coordinatesLonLat: [47.7, -106.2],
        preservedMaterial: { en: 'Partial skeleton' },
        reconstructedNote: { en: 'Mounted skeleton' },
        revealsNote: { en: 'Forelimb proportions' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'verified',
          evidenceBasis: { en: 'Museum catalog record' },
          citations: [{ label: 'Smithsonian NMNH', url: 'https://www.si.edu/' }],
        },
      }).success
    ).toBe(false);
  });

  it('supports both general-purpose and specialized story chapters', () => {
    const general = StoryChapterSchema.safeParse({
      kind: 'evidence_breakdown',
      id: 'sparse-evidence',
      title: { en: 'What sparse fossils tell us' },
      summary: { en: 'A species known from fragmentary remains.' },
      preservedElements: { en: 'Partial jaw and teeth.' },
      inferredElements: { en: 'Estimated body length from close relatives.' },
      uncertainQuestions: { en: 'Full forelimb proportions remain unknown.' },
      claims: [
        {
          text: { en: 'Known primarily from cranial fragments.' },
          evidenceLevel: 'observed',
          verificationState: 'verified',
          citations: [{ label: 'Primary monograph', year: 2020 }],
        },
      ],
    });
    expect(general.success).toBe(true);

    const specialized = StoryChapterSchema.safeParse({
      kind: 'adaptive_trait',
      id: 'frill-adaptations',
      title: { en: 'Cranial frill growth' },
      summary: { en: 'Ontogenetic shift in frill shape.' },
      traitName: { en: 'Parietosquamosal frill' },
      evolutionaryContext: { en: 'Display, muscle attachment, and defense hypotheses.' },
      claims: [
        {
          text: { en: 'Frill epoccipitals remodel during maturation.' },
          evidenceLevel: 'observed',
          verificationState: 'verified',
          citations: [{ label: 'Horner & Goodwin 2006', year: 2006 }],
        },
      ],
    });
    expect(specialized.success).toBe(true);
  });

  it('rejects species whose age range does not overlap its assigned region and duplicate slugs', () => {
    const mismatched: ContentRegistry = {
      ...CONTENT_REGISTRY,
      mediaAssets: [
        {
          id: 'test-art',
          kind: 'paleoart',
          src: '/media/test.webp',
          alt: { en: 'Test asset' },
          isConceptIllustration: true,
          legalRights: BASE_LEGAL_RIGHTS,
          scientificEvaluation: {
            status: 'inferred',
            verificationState: 'provisional',
            evidenceBasis: { en: 'Test' },
            citations: [{ label: 'Test source' }],
          },
        },
      ],
      speciesSummaries: [
        {
          slug: 'allosaurus-fragilis',
          binomialName: 'Allosaurus fragilis',
          cladeLabel: { en: 'Theropoda' },
          dietCategory: 'carnivore',
          ageRangeMa: [155, 145],
          regionSlugs: ['western-north-america'],
          hook: { en: 'Late Jurassic predator.' },
          distinguishingFeature: { en: 'Brow-crested skull.' },
          ecologicalSummary: { en: 'Morrison floodplains.' },
          heroMediaId: 'test-art',
          scientificEvaluation: {
            status: 'observed',
            verificationState: 'verified',
            evidenceBasis: { en: 'Morrison Fm. records' },
            citations: [{ label: 'PBDB' }],
          },
        },
      ],
    };

    expect(ageRangesOverlap([155, 145], [68, 66])).toBe(false);
    expect(() => validateContentRegistryStructure(mismatched)).toThrow(/does not overlap/);

    const duplicateSlug: ContentRegistry = {
      ...mismatched,
      speciesSummaries: [
        { ...mismatched.speciesSummaries[0], ageRangeMa: [68, 66] },
        { ...mismatched.speciesSummaries[0], ageRangeMa: [68, 66] },
      ],
    };
    expect(() => validateContentRegistryStructure(duplicateSlug)).toThrow(/Duplicate species slug/);
  });
});

describe('Explore URL context preservation', () => {
  it('parses and serializes map, species, specimen, and locale context deterministically', () => {
    const params = new URLSearchParams(
      'ma=70&region=western-north-america&species=tyrannosaurus-rex&specimen=usnm-555000&locale=%20ES%20'
    );
    const state = parseExploreState(params);
    expect(state).toEqual({
      ma: 70,
      region: 'western-north-america',
      species: 'tyrannosaurus-rex',
      specimen: 'usnm-555000',
      locale: 'es',
    });
    expect(buildExploreUrl('/', state)).toBe(
      '/?ma=70&region=western-north-america&species=tyrannosaurus-rex&specimen=usnm-555000&locale=es'
    );
    expect(buildExploreUrl('/species/tyrannosaurus-rex', { ma: 70, region: 'western-north-america' }, { asOriginContext: true })).toBe(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america'
    );
  });

  it('ignores or strips malformed slugs and out-of-range ages symmetrically', () => {
    expect(
      parseExploreState(new URLSearchParams('ma=-5&region=../../etc/passwd&locale=fr'))
    ).toEqual({});
    expect(buildExploreUrl('/', { ma: -5, region: '../bad' })).toBe('/');
  });
});

describe('Phase 5B Packet 5A: unknown diet category and scoped media/diagnostic contracts', () => {
  it('accepts unknown dietCategory in SpeciesCollectionSummarySchema and exposes EN/ES diet labels', () => {
    const parsed = SpeciesCollectionSummarySchema.parse({
      slug: 'chilesaurus-diegosuarezi',
      binomialName: 'Chilesaurus diegosuarezi',
      cladeLabel: { en: 'Theropoda', es: 'Theropoda' },
      dietCategory: 'unknown',
      ageRangeMa: [148, 145],
      regionSlugs: ['toqui-patagonia'],
      hook: { en: 'Enigmatic Jurassic dinosaur with mosaic traits.' },
      distinguishingFeature: { en: 'Spatulate teeth and herbivore-like pelvis.' },
      ecologicalSummary: { en: 'Known from the Toqui Formation.' },
      scientificEvaluation: {
        status: 'uncertain',
        verificationState: 'provisional',
        evidenceBasis: { en: 'Active debate over trophic ecology.' },
        citations: [{ label: 'Novas et al. 2015' }],
      },
    });
    expect(parsed.dietCategory).toBe('unknown');
    expect(uiCopyEn.diets.unknown).toEqual({ en: 'Unknown', es: 'Desconocido' });
    expect(uiCopyEs.diets.unknown).toEqual({ en: 'Unknown', es: 'Desconocido' });
  });

  it('defaults MediaCandidateSchema taxonomicScope to species, accepts genus, and validates ProviderDiagnosticSchema', () => {
    const baseCandidate = {
      id: 'chilesaurus-photo',
      title: 'Chilesaurus specimen',
      url: 'https://commons.wikimedia.org/wiki/File:Chilesaurus.jpg',
      sourceName: 'Wikimedia Commons',
      creator: 'Test Contributor',
      license: 'CC BY 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      kind: 'fossil_photo' as const,
      isConceptIllustration: false,
      notes: null,
    };

    const defaulted = MediaCandidateSchema.parse(baseCandidate);
    expect(defaulted.taxonomicScope).toBe('species');

    const genusScoped = MediaCandidateSchema.parse({
      ...baseCandidate,
      taxonomicScope: 'genus',
    });
    expect(genusScoped.taxonomicScope).toBe('genus');

    expect(
      ProviderDiagnosticSchema.parse({
        provider: 'openalex',
        status: 'empty',
        message: 'No OA records matched.',
        resultCount: 0,
      })
    ).toMatchObject({ provider: 'openalex', status: 'empty', resultCount: 0 });
  });
});

describe('Phase 7 StoryWidgetSchema and reference objects', () => {
  it('validates all 6 StoryWidgetSchema variants and optional quickStats/wowFact fields', () => {
    const widgets = [
      {
        id: 'mass-scale',
        kind: 'scale_comparison',
        title: { en: 'Adult mass', es: 'Masa adulta' },
        metric: 'mass_kg',
        subjectMin: 6000,
        subjectMax: 8500,
        unit: 'kg',
        referenceObjectKey: 'compact_car',
        analogyText: { en: 'Roughly 4 to 6 compact cars.', es: 'Aproximadamente 4 a 6 autos compactos.' },
        evidenceLevel: 'inferred',
      },
      {
        id: 'bite-range',
        kind: 'range_meter',
        title: { en: 'Modeled bite force' },
        unit: { en: 'kN', es: 'kN' },
        entries: [
          {
            label: { en: 'Rear tooth model' },
            min: 35,
            max: 57,
            evidenceLevel: 'model_reconstruction',
            highlight: true,
          },
        ],
      },
      {
        id: 'growth',
        kind: 'growth_arc',
        title: { en: 'Growth curve' },
        unitLabel: { en: 'Modeled body mass' },
        stages: [
          {
            label: { en: 'Hatchling' },
            sizeLabel: { en: '~2.5 kg' },
            relativeScale: 0.08,
            detail: { en: 'Attributed hatchling bones.' },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Disputed subadult' },
            sizeLabel: { en: 'Debated' },
            relativeScale: 0.45,
            uncertainZone: true,
            detail: { en: 'Nanotyrannus debate.' },
            evidenceLevel: 'uncertain',
          },
        ],
      },
      {
        id: 'skeleton',
        kind: 'completeness_matrix',
        title: { en: 'Recovered anatomy' },
        zones: [
          { zone: 'skull', status: 'recovered' },
          { zone: 'forelimbs', status: 'partial' },
          { zone: 'tail', status: 'missing' },
          { zone: 'armor_integument', status: 'unknown' },
        ],
      },
      {
        id: 'bonus-reveal',
        kind: 'reveal_card',
        mode: 'fun_fact',
        prompt: { en: 'Hidden inside a leg bone' },
        reveal: { en: 'Medullary bone hints at egg production.' },
        evidenceLevel: 'inferred',
      },
      {
        id: 'pressure-stat',
        kind: 'stat_callout',
        headline: { en: '718–2,974 MPa' },
        subtext: { en: 'Estimated tooth-tip pressure on bone.' },
        evidenceLevel: 'model_reconstruction',
      },
    ];

    for (const widget of widgets) {
      expect(StoryWidgetSchema.safeParse(widget).success).toBe(true);
    }

    expect(getReferenceMetricValue('compact_car', 'mass_kg')).toBe(REFERENCE_OBJECTS.compact_car.massKg);
    expect(getReferenceMetricValue('adult_human', 'height_m')).toBe(REFERENCE_OBJECTS.adult_human.heightM);
    expect(getReferenceMetricValue('city_bus', 'length_m')).toBe(REFERENCE_OBJECTS.city_bus.lengthM);
  });

  it('rejects inverted ranges and out-of-bounds growth scales', () => {
    expect(
      StoryWidgetSchema.safeParse({
        id: 'bad-scale',
        kind: 'scale_comparison',
        title: { en: 'Bad' },
        metric: 'mass_kg',
        subjectMin: 5000,
        subjectMax: 2000,
        unit: 'kg',
        referenceObjectKey: 'compact_car',
        analogyText: { en: 'Invalid' },
        evidenceLevel: 'inferred',
      }).success
    ).toBe(false);

    expect(
      StoryWidgetSchema.safeParse({
        id: 'bad-meter',
        kind: 'range_meter',
        title: { en: 'Bad' },
        unit: { en: 'kN', es: 'kN' },
        entries: [
          {
            label: { en: 'Inverted' },
            min: 57,
            max: 35,
            evidenceLevel: 'inferred',
          },
        ],
      }).success
    ).toBe(false);

    expect(
      StoryWidgetSchema.safeParse({
        id: 'bad-arc',
        kind: 'growth_arc',
        title: { en: 'Bad' },
        unitLabel: { en: 'Mass' },
        stages: [
          {
            label: { en: 'One' },
            sizeLabel: { en: '1 kg' },
            relativeScale: 0.01,
            detail: { en: 'Too small' },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Two' },
            sizeLabel: { en: '10 kg' },
            relativeScale: 1.5,
            detail: { en: 'Too large' },
            evidenceLevel: 'inferred',
          },
        ],
      }).success
    ).toBe(false);

    // Rejects mismatched metric/unit on scale_comparison
    expect(
      StoryWidgetSchema.safeParse({
        id: 'bad-unit',
        kind: 'scale_comparison',
        title: { en: 'Bad' },
        metric: 'mass_kg',
        subjectMin: 100,
        subjectMax: 200,
        unit: 'm',
        referenceObjectKey: 'compact_car',
        analogyText: { en: 'Invalid unit' },
        evidenceLevel: 'inferred',
      }).success
    ).toBe(false);

    // Rejects duplicate skeletal zones on completeness_matrix
    expect(
      StoryWidgetSchema.safeParse({
        id: 'bad-zones',
        kind: 'completeness_matrix',
        title: { en: 'Bad' },
        zones: [
          { zone: 'skull', status: 'recovered' },
          { zone: 'skull', status: 'partial' },
          { zone: 'tail', status: 'unknown' },
        ],
      }).success
    ).toBe(false);
  });

  it('localizes evidenceBasis, rightsNotes, attributionText, and DatasetLicenseRecord.title across all bundles and snapshots', () => {
    const metadataKeys = new Set(['evidenceBasis', 'attributionText', 'rightsNotes']);
    const bundlesDir = path.join(process.cwd(), 'src', 'content', 'bundles');
    const bundleFiles = fs.readdirSync(bundlesDir).filter((f) => f.endsWith('.json')).sort();
    expect(bundleFiles).toEqual(CONTENT_REGISTRY.speciesSummaries.map(s => s.slug + '.json').sort());

    const checkNoPlainMetadataStrings = (node: unknown, pointer: string) => {
      if (Array.isArray(node)) {
        node.forEach((item, idx) => checkNoPlainMetadataStrings(item, `${pointer}[${idx}]`));
        return;
      }
      if (!node || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        const nextPointer = pointer ? `${pointer}.${key}` : key;
        if (metadataKeys.has(key)) {
          expect(typeof value, `${nextPointer} must be LocalizedText`).toBe('object');
          expect((value as { en?: string }).en?.trim().length, `${nextPointer}.en`).toBeGreaterThan(0);
          expect((value as { es?: string }).es?.trim().length, `${nextPointer}.es`).toBeGreaterThan(0);
        } else {
          checkNoPlainMetadataStrings(value, nextPointer);
        }
      }
    };

    for (const file of bundleFiles) {
      const bundle = JSON.parse(fs.readFileSync(path.join(bundlesDir, file), 'utf8'));
      checkNoPlainMetadataStrings(bundle, file);
    }

    for (const snap of CONTENT_REGISTRY.snapshots) {
      for (const ds of snap.datasets) {
        expect(typeof ds.title).toBe('object');
        expect(ds.title.en.trim().length).toBeGreaterThan(0);
        expect(ds.title.es?.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe('Destination context', () => {
  it.each(CONTENT_REGISTRY.speciesSummaries)('keeps $slug in its own region for every origin', (sp) => {
    const region = CONTENT_REGISTRY.regions.find((r) => r.slug === sp.regionSlugs[0])!;
    const ma = getSnapshotById(region.snapshotId)!.plateModelAgeMa;
    for (const locale of ['en', 'es'] as const) {
      const suffix = locale === 'es' ? '&locale=es' : '';
      const expected = `fromMa=${ma}&fromRegion=${region.slug}`;
      const queries = ['', 'ma=88&region=unknown', 'fromMa=bad&fromRegion=../invalid'];
      for (const origin of CONTENT_REGISTRY.regions) {
        const age = getSnapshotById(origin.snapshotId)!.plateModelAgeMa;
        queries.push(`ma=${age}&region=${origin.slug}`, `fromMa=${age}&fromRegion=${origin.slug}`);
      }
      for (const query of queries) {
        const state = parseExploreState(new URLSearchParams(`${query}&locale=${locale}`));
        expect(storyHref(sp.slug, state)).toBe(`/species/${sp.slug}?${expected}${suffix}`);
        expect(exhibitionHref(region.slug, locale)).toBe(`/ecosystems/${region.slug}?${expected}${suffix}`);
        for (const specimen of CONTENT_REGISTRY.specimens.filter((s) => s.speciesSlug === sp.slug)) {
          expect(specimenHref({ ...state, species: sp.slug, specimen: specimen.id })).toBe(
            `/fossil-record?${expected}&species=${sp.slug}&specimen=${specimen.id}${suffix}`
          );
        }
      }
    }
  });

  it.each([
    ['', 70, undefined],
    ['region=morrison-basin', 150, 'morrison-basin'],
    ['fromRegion=ischigualasto-basin', 230, 'ischigualasto-basin'],
    ['ma=150&region=western-north-america', 150, undefined],
    ['fromMa=230&fromRegion=ischigualasto-basin', 230, 'ischigualasto-basin'],
    ['ma=71&region=western-north-america', 70, undefined],
    ['ma=bad&region=morrison-basin', 70, undefined],
    ['fromMa=-1&fromRegion=western-north-america', 70, undefined],
    ['ma=&region=western-north-america', 70, undefined],
    ['region=unknown', 70, undefined],
  ] as const)('validates the map selection for "%s"', (query, ma, slug) => {
    const { snapshot, region } = resolveMapContext(new URLSearchParams(query));
    expect(snapshot.plateModelAgeMa).toBe(ma);
    expect(region?.slug).toBe(slug);
    expect(mapHref({ ma, region: slug })).toBe(`/?ma=${ma}${slug ? '&region=' + slug : ''}`);
  });

  it('requires a known association and skips unavailable snapshots', () => {
    expect(resolveRegionContext('unknown')).toBeUndefined();
    expect(resolveSpeciesContext('unknown', 'morrison-basin')).toBeUndefined();
    const registry = { ...CONTENT_REGISTRY, snapshots: [] };
    expect(resolveSpeciesContext('eoraptor-lunensis', 'western-north-america', registry)).toBeUndefined();
    const sp = CONTENT_REGISTRY.speciesSummaries[0];
    const alt = { ...CONTENT_REGISTRY.regions[0], slug: 'other' };
    const multiple = {
      ...CONTENT_REGISTRY,
      regions: [...CONTENT_REGISTRY.regions, alt],
      speciesSummaries: [{ ...sp, regionSlugs: ['unknown', ...sp.regionSlugs, alt.slug] }],
    };
    expect(resolveSpeciesContext(sp.slug, undefined, multiple)?.region.slug).toBe(sp.regionSlugs[0]);
    expect(resolveSpeciesContext(sp.slug, alt.slug, multiple)?.region.slug).toBe(alt.slug);
  });
});
