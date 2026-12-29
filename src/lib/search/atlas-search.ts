import { specimenPresentation } from '@/content/specimen-presentation';
import type { LocaleCode, LocalizedText } from '@/lib/schemas/science';
import { exhibitionHref, mapHref, specimenHref, storyHref } from '@/lib/state/destinations';
import { resolveText, uiCopyEn } from '@/content/locales/en';
import {
  CONTENT_REGISTRY,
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
        ...textVariants(snap.title),
        ...textVariants(snap.eraLabel),
        ...textVariants(snap.intendedCollectionWindow),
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
      href: mapHref({ ma: snap.plateModelAgeMa, locale, registry }),
    }));

  const regions: SearchResultItem[] = registry.regions
    .filter((region) =>
      matches([
        ...textVariants(region.name),
        ...textVariants(region.paleoLandmass),
        ...textVariants(region.hook),
        ...textVariants(region.fossilWindowLabel),
        region.slug,
      ])
    )
    .map((region) => {
      return {
        id: region.slug,
        group: 'regions',
        title: resolveText(region.name, locale),
        subtitle: `${resolveText(region.paleoLandmass, locale)} · ${resolveText(region.fossilWindowLabel, locale)}`,
        href: exhibitionHref(region.slug, locale, registry),
      };
    });

  const species: SearchResultItem[] = registry.speciesSummaries
    .filter((sp) =>
      matches([
        sp.binomialName,
        ...textVariants(sp.commonLabel),
        ...textVariants(sp.cladeLabel),
        sp.dietCategory,
        ...textVariants(uiCopyEn.diets[sp.dietCategory]),
        ...textVariants(sp.hook),
        sp.slug,
      ])
    )
    .map((sp) => {
      return {
        id: sp.slug,
        group: 'species',
        title: sp.binomialName,
        subtitle: `${resolveText(sp.cladeLabel, locale)} · ${sp.ageRangeMa[0]}–${sp.ageRangeMa[1]} Ma`,
        href: storyHref(sp.slug, { region: options?.originRegion, locale, registry }),
      };
    });

  const specimens: SearchResultItem[] = registry.specimens
    .filter((spec) =>
      matches([
        spec.catalogNumber,
        spec.nickname,
        specimenPresentation(spec, 'en').title,
        specimenPresentation(spec, 'es').title,
        spec.formation,
        ...textVariants(spec.localityLabel),
        spec.repository,
        spec.speciesSlug,
        spec.id,
      ])
    )
    .map((spec) => {
      const display = specimenPresentation(spec, locale);
      return {
        id: spec.id,
        group: 'specimens',
        title: `${spec.catalogNumber}${spec.nickname ? ` · "${spec.nickname}"` : ''}`,
        subtitle: `${display.formation} · ${display.status}`,
        href: specimenHref({
          species: spec.speciesSlug,
          specimen: spec.id,
          region: options?.originRegion,
          locale,
          registry,
        }),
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
