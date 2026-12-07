import type { LocaleCode } from '@/lib/schemas/science';
import { buildExploreUrl } from '@/lib/state/explore-url';
import { resolveText } from '@/content/locales/en';
import {
  CONTENT_REGISTRY,
  getRegionBySlug,
  getSnapshotById,
  type ContentRegistry,
} from '@/content/registry';

export interface SearchResultItem {
  id: string;
  group: 'epochs' | 'regions' | 'species' | 'specimens';
  title: string;
  subtitle: string;
  href: string;
}

export interface GroupedSearchResults {
  epochs: SearchResultItem[];
  regions: SearchResultItem[];
  species: SearchResultItem[];
  specimens: SearchResultItem[];
  totalCount: number;
}

export function searchAtlasContent(
  rawQuery: string,
  options?: {
    locale?: LocaleCode;
    originMa?: number;
    originRegion?: string;
    registry?: ContentRegistry;
  }
): GroupedSearchResults {
  const locale = options?.locale ?? 'en';
  const registry = options?.registry ?? CONTENT_REGISTRY;
  const query = rawQuery.trim().toLowerCase();

  if (!query) {
    return {
      epochs: [],
      regions: [],
      species: [],
      specimens: [],
      totalCount: 0,
    };
  }

  const matches = (haystack: Array<string | undefined>): boolean =>
    haystack.some((part) => part && part.toLowerCase().includes(query));

  const epochs: SearchResultItem[] = [...registry.snapshots]
    .sort((a, b) => b.plateModelAgeMa - a.plateModelAgeMa)
    .filter((snap) =>
      matches([
        resolveText(snap.title, locale),
        resolveText(snap.eraLabel, locale),
        resolveText(snap.intendedCollectionWindow, locale),
        `${snap.plateModelAgeMa} Ma`,
        String(snap.plateModelAgeMa),
        snap.plateModelName,
      ])
    )
    .map((snap) => ({
      id: snap.id,
      group: 'epochs',
      title: `${snap.plateModelAgeMa} Ma · ${resolveText(snap.eraLabel, locale)}`,
      subtitle: resolveText(snap.intendedCollectionWindow, locale),
      href: buildExploreUrl('/', { ma: snap.plateModelAgeMa, locale }),
    }));

  const regions: SearchResultItem[] = registry.regions
    .filter((region) =>
      matches([
        resolveText(region.name, locale),
        resolveText(region.paleoLandmass, locale),
        resolveText(region.hook, locale),
        resolveText(region.fossilWindowLabel, locale),
        region.slug,
      ])
    )
    .map((region) => {
      const snap = getSnapshotById(region.snapshotId, registry);
      return {
        id: region.slug,
        group: 'regions',
        title: resolveText(region.name, locale),
        subtitle: `${resolveText(region.paleoLandmass, locale)} · ${resolveText(region.fossilWindowLabel, locale)}`,
        href: buildExploreUrl(
          `/ecosystems/${region.slug}`,
          {
            ma: snap?.plateModelAgeMa ?? options?.originMa,
            region: region.slug,
            locale,
          },
          { asOriginContext: true }
        ),
      };
    });

  const species: SearchResultItem[] = registry.speciesSummaries
    .filter((sp) =>
      matches([
        sp.binomialName,
        sp.commonLabel ? resolveText(sp.commonLabel, locale) : undefined,
        resolveText(sp.cladeLabel, locale),
        sp.dietCategory,
        resolveText(sp.hook, locale),
        sp.slug,
      ])
    )
    .map((sp) => {
      const primaryRegionSlug = sp.regionSlugs[0];
      const region = primaryRegionSlug ? getRegionBySlug(primaryRegionSlug, registry) : undefined;
      const snap = region ? getSnapshotById(region.snapshotId, registry) : undefined;
      return {
        id: sp.slug,
        group: 'species',
        title: sp.binomialName,
        subtitle: `${resolveText(sp.cladeLabel, locale)} · ${sp.ageRangeMa[0]}–${sp.ageRangeMa[1]} Ma`,
        href: buildExploreUrl(
          `/species/${sp.slug}`,
          {
            ma: snap?.plateModelAgeMa ?? options?.originMa,
            region: primaryRegionSlug ?? options?.originRegion,
            locale,
          },
          { asOriginContext: true }
        ),
      };
    });

  const specimens: SearchResultItem[] = registry.specimens
    .filter((spec) =>
      matches([
        spec.catalogNumber,
        spec.nickname,
        spec.formation,
        resolveText(spec.localityLabel, locale),
        spec.repository,
        spec.speciesSlug,
        spec.id,
      ])
    )
    .map((spec) => {
      const speciesRecord = registry.speciesSummaries.find((s) => s.slug === spec.speciesSlug);
      const primaryRegionSlug = speciesRecord?.regionSlugs[0];
      const region = primaryRegionSlug ? getRegionBySlug(primaryRegionSlug, registry) : undefined;
      const snap = region ? getSnapshotById(region.snapshotId, registry) : undefined;
      return {
        id: spec.id,
        group: 'specimens',
        title: `${spec.catalogNumber}${spec.nickname ? ` · "${spec.nickname}"` : ''}`,
        subtitle: `${spec.formation} · ${resolveText(spec.localityLabel, locale)}`,
        href: buildExploreUrl(
          '/fossil-record',
          {
            ma: snap?.plateModelAgeMa ?? options?.originMa,
            region: primaryRegionSlug ?? options?.originRegion,
            species: spec.speciesSlug,
            specimen: spec.id,
            locale,
          },
          { asOriginContext: true }
        ),
      };
    });

  return {
    epochs,
    regions,
    species,
    specimens,
    totalCount: epochs.length + regions.length + species.length + specimens.length,
  };
}
