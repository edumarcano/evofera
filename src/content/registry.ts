import {
  AncientRegionSchema,
  FossilSpecimenSchema,
  MediaAssetRecordSchema,
  PaleoSnapshotSchema,
  SpeciesBundleSchema,
  type SpeciesBundle,
  SpeciesCollectionSummarySchema,
  SpeciesStoryRecordSchema,
  ageRangesOverlap,
  type AncientRegionRecord,
  type FossilSpecimenRecord,
  type MediaAssetRecord,
  type PaleoSnapshotRecord,
  type SpeciesCollectionSummary,
  type SpeciesStoryRecord,
} from '@/lib/schemas/science';
import { PUBLISHED_SPECIES_BUNDLES } from '@/content/bundles';
import { WNA_MEDIA_ASSETS } from '@/content/media/wna-media';
import { MULTI_EPOCH_MEDIA_ASSETS } from '@/content/media/multi-epoch-media';
import { FEASIBILITY_REGION_WNA, MAASTRICHTIAN_SNAPSHOT } from '@/content/paleomap/maastrichtian';
import { JURASSIC_150MA_SNAPSHOT, MORRISON_REGION } from '@/content/paleomap/jurassic-150ma';
import { ISCHIGUALASTO_REGION, TRIASSIC_230MA_SNAPSHOT } from '@/content/paleomap/triassic-230ma';
import { WNA_SPECIES_SUMMARIES } from '@/content/species/wna-summaries';
import { MULTI_EPOCH_SPECIES_SUMMARIES } from '@/content/species/multi-epoch-summaries';
import { WNA_FOSSIL_SPECIMENS } from '@/content/specimens/wna-specimens';
import { MULTI_EPOCH_FOSSIL_SPECIMENS } from '@/content/specimens/multi-epoch-specimens';
import { WNA_SPECIES_STORIES } from '@/content/stories/wna-stories';
import { MULTI_EPOCH_SPECIES_STORIES } from '@/content/stories/multi-epoch-stories';

export interface ContentRegistry {
  snapshots: PaleoSnapshotRecord[];
  regions: AncientRegionRecord[];
  speciesSummaries: SpeciesCollectionSummary[];
  speciesStories: SpeciesStoryRecord[];
  specimens: FossilSpecimenRecord[];
  mediaAssets: MediaAssetRecord[];
}

const legacy: ContentRegistry = {
  snapshots: [MAASTRICHTIAN_SNAPSHOT, JURASSIC_150MA_SNAPSHOT, TRIASSIC_230MA_SNAPSHOT],
  regions: [FEASIBILITY_REGION_WNA, MORRISON_REGION, ISCHIGUALASTO_REGION],
  speciesSummaries: [...WNA_SPECIES_SUMMARIES, ...MULTI_EPOCH_SPECIES_SUMMARIES],
  speciesStories: [...WNA_SPECIES_STORIES, ...MULTI_EPOCH_SPECIES_STORIES],
  specimens: [...WNA_FOSSIL_SPECIMENS, ...MULTI_EPOCH_FOSSIL_SPECIMENS],
  mediaAssets: [...WNA_MEDIA_ASSETS, ...MULTI_EPOCH_MEDIA_ASSETS],
};

function referencedMedia(records: Pick<ContentRegistry, 'speciesSummaries' | 'speciesStories' | 'specimens'>) {
  return new Set([
    ...records.speciesSummaries.flatMap((sp) => [sp.heroMediaId, sp.silhouetteMediaId]),
    ...records.speciesStories.flatMap((story) => story.chapters.map((chapter) => chapter.mediaId)),
    ...records.specimens.map((specimen) => specimen.mediaId),
  ]);
}

export function buildContentRegistry(
  bundles: SpeciesBundle[] = PUBLISHED_SPECIES_BUNDLES
): ContentRegistry {
  const published = bundles.map((bundle) => SpeciesBundleSchema.parse(bundle));
  const slugs = new Set<string>();
  const regions = legacy.regions.map((region) => ({
    ...region,
    featuredSpeciesSlugs: [...region.featuredSpeciesSlugs],
  }));
  for (const bundle of published) {
    const { speciesSlug, summary, story, specimens, targetRegionSlug, targetSnapshotId } = bundle;
    if (slugs.has(speciesSlug)) throw new Error('Duplicate bundle species slug: ' + speciesSlug);
    slugs.add(speciesSlug);
    if (summary.slug !== speciesSlug || story.speciesSlug !== speciesSlug ||
        specimens.some((specimen) => specimen.speciesSlug !== speciesSlug)) {
      throw new Error('Inconsistent bundle species ownership: ' + speciesSlug);
    }
    const region = regions.find((item) => item.slug === targetRegionSlug);
    if (!region || region.snapshotId !== targetSnapshotId) {
      throw new Error('Invalid bundle region or snapshot: ' + speciesSlug);
    }
    if (!region.featuredSpeciesSlugs.includes(speciesSlug)) {
      region.featuredSpeciesSlugs.push(speciesSlug);
    }
  }

  const remaining = {
    speciesSummaries: legacy.speciesSummaries.filter((sp) => !slugs.has(sp.slug)),
    speciesStories: legacy.speciesStories.filter((story) => !slugs.has(story.speciesSlug)),
    specimens: legacy.specimens.filter((specimen) => !slugs.has(specimen.speciesSlug)),
  };
  const additions = {
    speciesSummaries: published.map((bundle) => bundle.summary),
    speciesStories: published.map((bundle) => bundle.story),
    specimens: published.flatMap((bundle) => bundle.specimens),
  };
  const assets = published.flatMap((bundle) => bundle.mediaAssets);
  const supplied = new Set(assets.map((asset) => asset.id));
  const originalRefs = referencedMedia(legacy);
  const remainingRefs = referencedMedia(remaining);
  const bundleRefs = referencedMedia(additions);
  const retained = legacy.mediaAssets.filter(({ id }) =>
    !originalRefs.has(id) || remainingRefs.has(id) || (bundleRefs.has(id) && !supplied.has(id))
  );

  const registry = {
    snapshots: [...legacy.snapshots],
    regions,
    speciesSummaries: [...remaining.speciesSummaries, ...additions.speciesSummaries],
    speciesStories: [...remaining.speciesStories, ...additions.speciesStories],
    specimens: [...remaining.specimens, ...additions.specimens],
    mediaAssets: [...retained, ...assets],
  };
  validateContentRegistryStructure(registry);
  return registry;
}

export const CONTENT_REGISTRY = buildContentRegistry(PUBLISHED_SPECIES_BUNDLES);

export function getSnapshotById(
  id: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): PaleoSnapshotRecord | undefined {
  return registry.snapshots.find((s) => s.id === id);
}

export function getSnapshotByMa(
  ma: number,
  registry: ContentRegistry = CONTENT_REGISTRY
): PaleoSnapshotRecord | undefined {
  return registry.snapshots.find((s) => s.plateModelAgeMa === ma);
}

export function getRegionsForSnapshot(
  snapshotId: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): AncientRegionRecord[] {
  return registry.regions.filter((r) => r.snapshotId === snapshotId);
}

export function getRegionBySlug(
  slug: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): AncientRegionRecord | undefined {
  return registry.regions.find((r) => r.slug === slug);
}

export function getSpeciesForRegion(
  regionSlug: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): SpeciesCollectionSummary[] {
  const region = getRegionBySlug(regionSlug, registry);
  if (!region) return [];
  const byOrder = new Map(region.featuredSpeciesSlugs.map((slug, idx) => [slug, idx]));
  return registry.speciesSummaries
    .filter((sp) => sp.regionSlugs.includes(regionSlug))
    .sort(
      (a, b) =>
        (byOrder.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
        (byOrder.get(b.slug) ?? Number.MAX_SAFE_INTEGER)
    );
}

export function getMediaById(
  id: string | undefined,
  registry: ContentRegistry = CONTENT_REGISTRY
): MediaAssetRecord | undefined {
  return registry.mediaAssets.find((m) => m.id === id);
}

export function getSpeciesBySlug(
  slug: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): SpeciesCollectionSummary | undefined {
  return registry.speciesSummaries.find((sp) => sp.slug === slug);
}

export function getStoryForSpecies(
  speciesSlug: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): SpeciesStoryRecord | undefined {
  return registry.speciesStories.find((story) => story.speciesSlug === speciesSlug);
}

export function getSpecimenById(
  id: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): FossilSpecimenRecord | undefined {
  return registry.specimens.find((specimen) => specimen.id === id);
}

export function getSpecimensForSpecies(
  speciesSlug: string,
  registry: ContentRegistry = CONTENT_REGISTRY
): FossilSpecimenRecord[] {
  return registry.specimens.filter((specimen) => specimen.speciesSlug === speciesSlug);
}

/**
 * Validates Zod schemas and structural cross-references only.
 * Structural validation does NOT constitute scientific peer review or factual verification.
 */
export function validateContentRegistryStructure(
  registry: ContentRegistry = CONTENT_REGISTRY
): { ok: true } {
  const snapshotIds = new Set<string>();
  for (const snap of registry.snapshots) {
    PaleoSnapshotSchema.parse(snap);
    if (snapshotIds.has(snap.id)) {
      throw new Error(`Duplicate snapshot id: ${snap.id}`);
    }
    snapshotIds.add(snap.id);
  }

  const mediaIds = new Set<string>();
  for (const asset of registry.mediaAssets) {
    MediaAssetRecordSchema.parse(asset);
    if (mediaIds.has(asset.id)) {
      throw new Error(`Duplicate media asset id: ${asset.id}`);
    }
    mediaIds.add(asset.id);
  }

  const regionMap = new Map<string, AncientRegionRecord>();
  for (const region of registry.regions) {
    AncientRegionSchema.parse(region);
    if (!snapshotIds.has(region.snapshotId)) {
      throw new Error(`Region "${region.slug}" references unknown snapshot "${region.snapshotId}"`);
    }
    if (regionMap.has(region.slug)) {
      throw new Error(`Duplicate region slug: ${region.slug}`);
    }
    regionMap.set(region.slug, region);
  }

  const speciesMap = new Map<string, SpeciesCollectionSummary>();
  for (const species of registry.speciesSummaries) {
    SpeciesCollectionSummarySchema.parse(species);
    if (speciesMap.has(species.slug)) {
      throw new Error(`Duplicate species slug: ${species.slug}`);
    }
    if (species.heroMediaId && !mediaIds.has(species.heroMediaId)) {
      throw new Error(`Species "${species.slug}" references missing heroMediaId "${species.heroMediaId}"`);
    }
    if (species.silhouetteMediaId && !mediaIds.has(species.silhouetteMediaId)) {
      throw new Error(
        `Species "${species.slug}" references missing silhouetteMediaId "${species.silhouetteMediaId}"`
      );
    }
    for (const regionSlug of species.regionSlugs) {
      const region = regionMap.get(regionSlug);
      if (!region) {
        throw new Error(`Species "${species.slug}" references unknown region "${regionSlug}"`);
      }
      if (!ageRangesOverlap(species.ageRangeMa, region.ageRangeMa)) {
        throw new Error(
          `Species "${species.slug}" ageRangeMa [${species.ageRangeMa.join(', ')}] does not overlap region "${regionSlug}" [${region.ageRangeMa.join(', ')}]`
        );
      }
    }
    speciesMap.set(species.slug, species);
  }

  for (const region of registry.regions) {
    for (const featuredSlug of region.featuredSpeciesSlugs) {
      const sp = speciesMap.get(featuredSlug);
      if (!sp) {
        throw new Error(
          `Region "${region.slug}" featuredSpeciesSlugs references missing species "${featuredSlug}"`
        );
      }
      if (!sp.regionSlugs.includes(region.slug)) {
        throw new Error(
          `Region "${region.slug}" lists featured species "${featuredSlug}" whose regionSlugs omit "${region.slug}"`
        );
      }
    }
  }

  const specimenIds = new Set<string>();
  const specimenById = new Map<string, FossilSpecimenRecord>();
  for (const specimen of registry.specimens) {
    FossilSpecimenSchema.parse(specimen);
    if (specimenIds.has(specimen.id)) {
      throw new Error(`Duplicate specimen id: ${specimen.id}`);
    }
    const sp = speciesMap.get(specimen.speciesSlug);
    if (!sp) {
      throw new Error(`Specimen "${specimen.id}" references unknown species "${specimen.speciesSlug}"`);
    }
    if (!ageRangesOverlap(specimen.ageRangeMa, sp.ageRangeMa)) {
      throw new Error(
        `Specimen "${specimen.id}" ageRangeMa [${specimen.ageRangeMa.join(', ')}] does not overlap species "${sp.slug}" [${sp.ageRangeMa.join(', ')}]`
      );
    }
    if (specimen.mediaId && !mediaIds.has(specimen.mediaId)) {
      throw new Error(`Specimen "${specimen.id}" references missing mediaId "${specimen.mediaId}"`);
    }
    specimenIds.add(specimen.id);
    specimenById.set(specimen.id, specimen);
  }

  const storySpecies = new Set<string>();
  for (const story of registry.speciesStories) {
    SpeciesStoryRecordSchema.parse(story);
    if (storySpecies.has(story.speciesSlug)) {
      throw new Error(`Duplicate story for species "${story.speciesSlug}"`);
    }
    if (!speciesMap.has(story.speciesSlug)) {
      throw new Error(`Story references unknown species "${story.speciesSlug}"`);
    }
    storySpecies.add(story.speciesSlug);

    const chapterIds = new Set<string>();
    for (const chapter of story.chapters) {
      if (chapterIds.has(chapter.id)) {
        throw new Error(`Story "${story.speciesSlug}" has duplicate chapter id "${chapter.id}"`);
      }
      chapterIds.add(chapter.id);
      if (chapter.mediaId && !mediaIds.has(chapter.mediaId)) {
        throw new Error(
          `Story "${story.speciesSlug}" chapter "${chapter.id}" references missing mediaId "${chapter.mediaId}"`
        );
      }
      if (chapter.kind === 'ecology') {
        for (const linked of chapter.linkedSpeciesSlugs) {
          if (!speciesMap.has(linked)) {
            throw new Error(
              `Story "${story.speciesSlug}" ecology chapter "${chapter.id}" references unknown species "${linked}"`
            );
          }
        }
      }
      if (chapter.kind === 'fossil_evidence') {
        for (const specId of chapter.specimenIds) {
          if (!specimenById.has(specId)) {
            throw new Error(
              `Story "${story.speciesSlug}" fossil_evidence chapter "${chapter.id}" references unknown specimen "${specId}"`
            );
          }
        }
      }
    }
  }

  return { ok: true };
}
