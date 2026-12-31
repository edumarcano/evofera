import { specimenPresentation } from '@/content/specimen-presentation';
import type { LocaleCode, LocalizedText } from '@/lib/schemas/science';
import { exhibitionHref, mapHref, specimenHref, storyHref } from '@/lib/state/destinations';
import { resolveText, uiCopyEn } from '@/content/locales/en';
import {
  CONTENT_REGISTRY,
  getSpeciesBySlug,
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

function textVariants(text: LocalizedText | undefined): string[] {
  if (!text) return [];
  return text.es ? [text.en, text.es] : [text.en];
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function rank(value: string, query: string) {
  if (value === query) return 0;
  if (value.startsWith(query)) return 1;
  return value.includes(query) ? 2 : Infinity;
}

type Group = SearchResultItem['group'];

// Group keys are inserted in order of the best hit, including for keyboard navigation.
export function orderedSearchGroups(results: GroupedSearchResults): Group[] {
  return Object.keys(results).filter((key): key is Group => key !== 'totalCount');
}

export function searchAtlasContent(
  rawQuery: string,
  options?: {
    locale?: LocaleCode;
    originRegion?: string;
    registry?: ContentRegistry;
  }
): GroupedSearchResults {
  const locale = options?.locale ?? 'en';
  const registry = options?.registry ?? CONTENT_REGISTRY;
  const query = normalize(rawQuery);

  if (!query) {
    return {
      epochs: [],
      regions: [],
      species: [],
      specimens: [],
      totalCount: 0,
    };
  }

  const compactQuery = query.replaceAll(' ', '');
  function bestRank(names: Array<string | undefined>, descriptions: string[]) {
    let best = Infinity;
    for (const name of names) {
      if (!name) continue;
      const normalized = normalize(name);
      best = Math.min(best, rank(normalized, query), rank(normalized.replaceAll(' ', ''), compactQuery));
    }
    for (const text of descriptions) best = Math.min(best, 3 + rank(normalize(text), query));
    return best;
  }

  function ranked<T>(
    records: T[],
    score: (record: T) => number,
    present: (record: T) => SearchResultItem
  ) {
    return records.map(record => ({ record, score: score(record) }))
      .filter(hit => Number.isFinite(hit.score))
      .sort((a, b) => a.score - b.score)
      .map(hit => ({ item: present(hit.record), score: hit.score }));
  }

  const epochs = ranked(
    [...registry.snapshots].sort((a, b) => b.plateModelAgeMa - a.plateModelAgeMa),
    snap => bestRank(
      [`${snap.plateModelAgeMa} Ma`, String(snap.plateModelAgeMa), snap.id],
      [
        ...textVariants(snap.title),
        ...textVariants(snap.eraLabel),
        ...textVariants(snap.intendedCollectionWindow),
        snap.plateModelName,
      ]
    ),
    snap => ({
      id: snap.id,
      group: 'epochs',
      title: `${snap.plateModelAgeMa} Ma · ${resolveText(snap.eraLabel, locale)}`,
      subtitle: resolveText(snap.intendedCollectionWindow, locale),
      href: mapHref({ ma: snap.plateModelAgeMa, locale, registry }),
    })
  );

  const regions = ranked(
    registry.regions,
    region => bestRank(
      [...textVariants(region.name), region.slug],
      [
        ...textVariants(region.paleoLandmass),
        ...textVariants(region.hook),
        ...textVariants(region.fossilWindowLabel),
      ]
    ),
    region => ({
      id: region.slug,
      group: 'regions',
      title: resolveText(region.name, locale),
      subtitle: `${resolveText(region.paleoLandmass, locale)} · ${resolveText(region.fossilWindowLabel, locale)}`,
      href: exhibitionHref(region.slug, locale, registry),
    })
  );

  const species = ranked(
    registry.speciesSummaries,
    sp => bestRank(
      [sp.binomialName, ...textVariants(sp.commonLabel), sp.slug],
      [
        ...textVariants(sp.cladeLabel),
        sp.dietCategory,
        ...textVariants(uiCopyEn.diets[sp.dietCategory]),
        ...textVariants(sp.hook),
      ]
    ),
    sp => ({
      id: sp.slug,
      group: 'species',
      title: sp.binomialName,
      subtitle: `${resolveText(sp.cladeLabel, locale)} · ${sp.ageRangeMa[0]}–${sp.ageRangeMa[1]} Ma`,
      href: storyHref(sp.slug, { region: options?.originRegion, locale, registry }),
    })
  );

  const specimens = ranked(
    registry.specimens,
    spec => {
      const en = specimenPresentation(spec, 'en');
      const es = specimenPresentation(spec, 'es');
      return bestRank(
        [spec.catalogNumber, spec.nickname, spec.speciesSlug, spec.id],
        [
          en.title, es.title, spec.formation, en.formation, es.formation,
          ...textVariants(spec.localityLabel), spec.repository, en.repository, es.repository,
        ]
      );
    },
    spec => {
      const display = specimenPresentation(spec, locale);
      const owner = getSpeciesBySlug(spec.speciesSlug, registry);
      return {
        id: spec.id,
        group: 'specimens',
        title: `${spec.catalogNumber}${spec.nickname ? ` · "${spec.nickname}"` : ''}`,
        subtitle: owner ? `${display.title} · ${owner.binomialName}` : display.title,
        href: specimenHref({
          species: spec.speciesSlug,
          specimen: spec.id,
          region: options?.originRegion,
          locale,
          registry,
        }),
      };
    }
  );

  const groups = { epochs, regions, species, specimens };
  const keys = Object.keys(groups) as Group[];
  keys.sort((a, b) => (groups[a][0]?.score ?? 6) - (groups[b][0]?.score ?? 6));
  const results = { totalCount: 0 } as GroupedSearchResults;
  for (const key of keys) {
    results[key] = groups[key].map(hit => hit.item);
    results.totalCount += groups[key].length;
  }
  return results;
}
