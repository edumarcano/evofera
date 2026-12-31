// @vitest-environment jsdom
import { createElement } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import { SpecimenDetailTabs } from '@/components/fossil/SpecimenDetailTabs';
import { StoryChapterRenderer } from '@/components/story/StoryChapterRenderer';
import { getUiCopy } from '@/content/locales/en';
import { describe, expect, it, vi } from 'vitest';
import { findColocatedSpecimens, specimensToGeoJson } from '@/components/fossil/specimen-geo';
import { specimenPresentation } from '@/content/specimen-presentation';
import { PUBLISHED_SPECIES_BUNDLES } from '@/content/bundles';
import {
  buildContentRegistry,
  CONTENT_REGISTRY,
  getMediaById,
  getRegionBySlug,
  getSpeciesBySlug,
  getSpecimensForSpecies,
  getStoryForSpecies,
} from '@/content/registry';
import { FossilSpecimenSchema, type SpeciesBundle } from '@/lib/schemas/science';
import { computeLocalizedBundleDigest } from '../../scripts/research/integrate/promoter';

const legacySlug = 'tyrannosaurus-rex';
const regionSlug = 'western-north-america';
const mapped = getSpecimensForSpecies(legacySlug)[0];

function bundle(speciesSlug = 'synthetic-species'): SpeciesBundle {
  const summary = structuredClone(getSpeciesBySlug(legacySlug)!);
  summary.slug = speciesSlug;
  delete summary.heroMediaId;
  delete summary.silhouetteMediaId;
  const story = structuredClone(getStoryForSpecies(legacySlug)!);
  story.speciesSlug = speciesSlug;
  const ecology = story.chapters.find((chapter) => chapter.kind === 'ecology')!;
  ecology.linkedSpeciesSlugs = [];
  ecology.claims[0].citations = [
    { label: 'Synthetic primary source', url: 'https://example.org/archive/123', year: 2020 },
  ];
  story.chapters = [ecology];
  const specimen = structuredClone(mapped);
  specimen.id = speciesSlug + '-specimen';
  specimen.speciesSlug = speciesSlug;
  specimen.localityPrecision = 'unmapped';
  delete specimen.coordinatesLonLat;
  return {
    schemaVersion: 1,
    speciesSlug,
    targetSnapshotId: 'maastrichtian-70ma',
    targetRegionSlug: regionSlug,
    verifiedSourceDigest: 'source',
    localizedBundleDigest: 'localized',
    verificationVerdict: 'pass_with_caveats',
    locale: 'en+es',
    summary,
    story,
    specimens: [specimen],
    mediaAssets: [],
    evidenceDir: 'fixtures/evidence',
  };
}

describe('published species bundles', () => {
  it('adds a sparse species and appends it only to the new registry', () => {
    const added = bundle();
    const baseline = buildContentRegistry(PUBLISHED_SPECIES_BUNDLES);
    const registry = buildContentRegistry([...PUBLISHED_SPECIES_BUNDLES, added]);
    expect(getSpeciesBySlug(added.speciesSlug, registry)).toEqual(added.summary);
    expect(getStoryForSpecies(added.speciesSlug, registry)).toEqual(added.story);
    expect(getSpecimensForSpecies(added.speciesSlug, registry)).toEqual(added.specimens);
    expect(getRegionBySlug(regionSlug, registry)?.featuredSpeciesSlugs).toEqual([
      ...getRegionBySlug(regionSlug, baseline)!.featuredSpeciesSlugs,
      added.speciesSlug,
    ]);
    expect(getSpeciesBySlug(added.speciesSlug)).toBeUndefined();
  });

  it.each(['en', 'es'] as const)('renders sparse records in %s', (locale) => {
    const { summary, specimens, story } = bundle();
    const copy = getUiCopy(locale);
    const card = render(createElement(SpeciesCollectionCard, { species: summary, locale }));
    expect(card.container.querySelector('img')).toBeNull();
    card.unmount();

    const chapter = story.chapters[0];
    if (chapter.kind !== 'ecology') throw new Error('Expected ecology fixture');
    const ecology = render(createElement(StoryChapterRenderer, { chapter, locale }));
    expect(ecology.container.textContent).toContain(chapter.coexistingTaxaNote[locale]);
    expect(ecology.container.textContent).not.toContain(copy.story.fields.linkedSpecies);
    ecology.unmount();

    const onTabChange = vi.fn();
    const props = { specimen: specimens[0], locale, onTabChange };
    const detail = render(createElement(SpecimenDetailTabs, { ...props, activeTab: 'found' }));
    fireEvent.click(detail.getByTestId('specimen-tab-sources'));
    expect(onTabChange).toHaveBeenCalledWith('sources');
    detail.rerender(createElement(SpecimenDetailTabs, { ...props, activeTab: 'sources' }));
    expect(detail.container.textContent).toContain(copy.fossilRecord.fields.coordinatesUnavailable);
    expect(detail.container.textContent).toContain(specimenPresentation(specimens[0], locale).status);
    detail.unmount();
  });

  it('replaces legacy records and retains artwork referenced by another bundle', () => {
    const replacement = bundle(legacySlug);
    const other = bundle();
    const legacy = getSpeciesBySlug(legacySlug)!;
    const sharedSilhouette = getMediaById(legacy.silhouetteMediaId)!;
    other.story.chapters[0].mediaId = sharedSilhouette.id;
    other.mediaAssets = [sharedSilhouette];
    const registry = buildContentRegistry([
      ...PUBLISHED_SPECIES_BUNDLES.filter((b) => b.speciesSlug !== legacySlug),
      replacement,
      other,
    ]);
    expect(getSpeciesBySlug(legacySlug, registry)).toEqual(replacement.summary);
    expect(getStoryForSpecies(legacySlug, registry)).toEqual(replacement.story);
    expect(getSpecimensForSpecies(legacySlug, registry)).toEqual(replacement.specimens);
    expect(getMediaById(legacy.heroMediaId, registry)).toBeUndefined();
    expect(getMediaById(legacy.silhouetteMediaId, registry)).toEqual(sharedSilhouette);
    expect(getRegionBySlug(regionSlug, registry)?.featuredSpeciesSlugs.filter(
      (slug) => slug === legacySlug
    )).toHaveLength(1);
  });

  it('rejects duplicate slugs, specimen IDs and media IDs', () => {
    const first = bundle();
    expect(() => buildContentRegistry([...PUBLISHED_SPECIES_BUNDLES, first, first])).toThrow(
      /Duplicate bundle species slug/
    );
    const second = bundle('second-species');
    second.specimens[0].id = first.specimens[0].id;
    expect(() => buildContentRegistry([...PUBLISHED_SPECIES_BUNDLES, first, second])).toThrow(
      /Duplicate specimen id/
    );
    const third = bundle('third-species');
    const asset = { ...CONTENT_REGISTRY.mediaAssets[0], id: 'synthetic-art' };
    first.mediaAssets = [asset];
    third.mediaAssets = [asset];
    expect(() => buildContentRegistry([...PUBLISHED_SPECIES_BUNDLES, first, third])).toThrow(
      /Duplicate media asset id/
    );
  });

  it('rejects mismatched ownership and snapshot context', () => {
    const foreign = bundle();
    foreign.specimens[0].speciesSlug = legacySlug;
    expect(() => buildContentRegistry([...PUBLISHED_SPECIES_BUNDLES, foreign])).toThrow(
      /ownership/
    );
    expect(() =>
      buildContentRegistry([
        ...PUBLISHED_SPECIES_BUNDLES,
        { ...bundle(), targetSnapshotId: 'late-jurassic-150ma' },
      ])
    ).toThrow(/snapshot/);
  });

  it('requires coordinates exactly for mapped specimens and never plots missing locations', () => {
    const [unmapped] = bundle().specimens;
    expect(FossilSpecimenSchema.safeParse({ ...mapped, coordinatesLonLat: undefined }).success).toBe(false);
    expect(FossilSpecimenSchema.safeParse({
      ...unmapped, coordinatesLonLat: mapped.coordinatesLonLat,
    }).success).toBe(false);
    // Structural validity alone does not authorize publication on the map.
    const unreviewed = { ...mapped, id: 'new-discovery' };
    expect(FossilSpecimenSchema.safeParse(unreviewed).success).toBe(true);
    const mixed = [unmapped, mapped, unreviewed];
    expect(specimensToGeoJson(mixed).features).toEqual([]);
    for (const specimen of mixed) expect(findColocatedSpecimens(specimen, mixed)).toEqual([]);
  });

  it('matches computeLocalizedBundleDigest across every published bundle', () => {
    expect(PUBLISHED_SPECIES_BUNDLES.map(b => b.speciesSlug)).toContain(legacySlug);
    for (const published of PUBLISHED_SPECIES_BUNDLES) {
      expect(
        published.localizedBundleDigest,
        `${published.speciesSlug} localizedBundleDigest`
      ).toBe(computeLocalizedBundleDigest(published));
    }
  });
});
