import {
  CONTENT_REGISTRY,
  getRegionBySlug,
  getSnapshotById,
  getSnapshotByMa,
  getSpeciesBySlug,
  getSpeciesForRegion,
  getSpecimenById,
  getStoryForSpecies,
  type ContentRegistry,
} from '@/content/registry';
import type {
  FossilSpecimenRecord, LocaleCode, SpeciesCollectionSummary, SpeciesStoryRecord,
} from '@/lib/schemas/science';
import { buildExploreUrl, parseExploreState, type ExploreState } from './explore-url';

export function resolveRegionContext(slug: string, registry = CONTENT_REGISTRY) {
  const region = getRegionBySlug(slug, registry);
  const snapshot = region && getSnapshotById(region.snapshotId, registry);
  return region && snapshot ? { region, snapshot } : undefined;
}

export function resolveSpeciesContext(
  slug: string,
  preferredRegion?: string,
  registry = CONTENT_REGISTRY
) {
  const species = getSpeciesBySlug(slug, registry);
  if (!species) return undefined;
  if (preferredRegion && species.regionSlugs.includes(preferredRegion)) {
    const preferred = resolveRegionContext(preferredRegion, registry);
    if (preferred) return preferred;
  }
  for (const region of species.regionSlugs) {
    const context = resolveRegionContext(region, registry);
    if (context) return context;
  }
  return undefined;
}

export function resolveMapContext(
  params: URLSearchParams | null,
  registry = CONTENT_REGISTRY
) {
  const state = parseExploreState(params);
  // The syntax parser omits malformed ages. Only an absent age allows inference.
  const explicitAge = params?.has('ma') || params?.has('fromMa');
  if (explicitAge && state.ma === undefined) return resolveMapSelection({}, registry);
  return resolveMapSelection(state, registry);
}

function resolveMapSelection(
  { region, ma }: ExploreState,
  registry: ContentRegistry
) {
  const context = region ? resolveRegionContext(region, registry) : undefined;
  const requested = ma !== undefined ? getSnapshotByMa(ma, registry) : context?.snapshot;
  const snapshot = requested ?? getSnapshotByMa(70, registry);
  if (!snapshot) throw new Error('Missing default 70 Ma reconstruction');
  return {
    snapshot,
    region: requested && requested.id === context?.snapshot.id ? context.region : undefined,
  };
}

type LinkOptions = Pick<ExploreState, 'region' | 'locale'> & { registry?: ContentRegistry };

function origin(context: ReturnType<typeof resolveRegionContext>, locale?: LocaleCode) {
  return { ma: context?.snapshot.plateModelAgeMa, region: context?.region.slug, locale };
}

export function resolveSection(story: SpeciesStoryRecord | undefined, id?: string) {
  if (!story?.chapters.length) return undefined;
  const index = Math.max(0, story.chapters.findIndex(chapter => chapter.id === id));
  return { chapter: story.chapters[index], index };
}

export function sectionForSpecimen(story: SpeciesStoryRecord | undefined, specimenId: string) {
  return story?.chapters.find(chapter =>
    chapter.kind === 'fossil_evidence' && chapter.specimenIds.includes(specimenId)
  )?.id;
}

export function specimenStoryHref(specimen: FossilSpecimenRecord, options: LinkOptions) {
  const story = getStoryForSpecies(specimen.speciesSlug, options.registry);
  return storyHref(specimen.speciesSlug, {
    ...options, section: sectionForSpecimen(story, specimen.id),
  });
}

export function storyHref(
  slug: string,
  { region, locale, registry, section }: LinkOptions & Pick<ExploreState, 'section'>
) {
  const context = resolveSpeciesContext(slug, region, registry);
  const selected = section && getStoryForSpecies(slug, registry)?.chapters.find(c => c.id === section);
  return buildExploreUrl(`/species/${slug}`, {
    ...origin(context, locale), section: selected ? selected.id : undefined,
  }, { asOriginContext: true });
}

export function resolveComparison(
  regionSlug: string,
  pair: ExploreState['compare'],
  registry = CONTENT_REGISTRY
): readonly [SpeciesCollectionSummary, SpeciesCollectionSummary] | undefined {
  if (!pair || pair[0] === pair[1]) return undefined;
  const members = getSpeciesForRegion(regionSlug, registry);
  const left = members.find(member => member.slug === pair[0]);
  const right = members.find(member => member.slug === pair[1]);
  return left && right ? [left, right] : undefined;
}

export function comparisonHref(
  regionSlug: string,
  pair: readonly [string, string],
  locale: LocaleCode,
  registry = CONTENT_REGISTRY
): string {
  const compare = resolveComparison(regionSlug, pair, registry) ? pair : undefined;
  return exhibitionUrl(regionSlug, locale, registry, compare);
}

export function exhibitionHref(slug: string, locale: LocaleCode, registry = CONTENT_REGISTRY) {
  return exhibitionUrl(slug, locale, registry);
}

function exhibitionUrl(slug: string, locale: LocaleCode, registry: ContentRegistry, compare?: ExploreState['compare']) {
  const context = resolveRegionContext(slug, registry);
  return buildExploreUrl(`/ecosystems/${slug}`, { ...origin(context, locale), compare }, { asOriginContext: true });
}

export function specimenHref({
  species, specimen, region, locale, registry = CONTENT_REGISTRY, ma,
}: ExploreState & { registry?: ContentRegistry }) {
  const record = specimen ? getSpecimenById(specimen, registry) : undefined;
  const owner = record?.speciesSlug ?? species;
  const context = owner
    ? resolveSpeciesContext(owner, region, registry)
    : region ? resolveRegionContext(region, registry) : undefined;
  const hints = origin(context, locale);
  if (!owner && !context && ma && getSnapshotByMa(ma, registry)) hints.ma = ma;
  return buildExploreUrl('/fossil-record', {
    ...hints,
    species: record && species !== record.speciesSlug ? undefined : species,
    specimen: record?.id,
  }, { asOriginContext: true });
}

export function mapHref({
  region, ma, locale, registry = CONTENT_REGISTRY,
}: LinkOptions & { ma?: number }) {
  const target = resolveMapSelection({ region, ma }, registry);
  return buildExploreUrl('/', {
    ma: target.snapshot.plateModelAgeMa,
    region: target.region?.slug,
    locale,
  });
}
