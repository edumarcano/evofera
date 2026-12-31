import { describe, expect, it } from 'vitest';
import { CONTENT_REGISTRY } from '@/content/registry';
import { orderedSearchGroups, searchAtlasContent } from '@/lib/search/atlas-search';

describe('atlas search index', () => {
  it.each(['t rex', 'trex', 'T. rex', '  T...   REX ', 'tyrannosaurusrex'])(
    'finds the original scientific name for %s',
    query => {
      const results = searchAtlasContent(query, { locale: 'es', originRegion: 'morrison-basin' });
      expect(results.species[0]).toMatchObject({
        title: 'Tyrannosaurus rex',
        subtitle: 'Theropoda · Tyrannosauridae · 72.2–66 Ma',
        href: '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america&locale=es',
      });
      expect(orderedSearchGroups(results)[0]).toBe('species');
    }
  );

  it.each([
    ['150ma', 150], ['jurasico', 150], ['cretacico', 70], ['triásico', 230],
  ] as const)('links %s to its reconstruction', (query, ma) => {
    const results = searchAtlasContent(query, { locale: 'es' });
    expect(results.epochs[0].title).toContain(ma + ' Ma · ');
    expect(results.epochs[0].href).toBe('/?ma=' + ma + '&locale=es');
    expect(orderedSearchGroups(results)[0]).toBe('epochs');
  });

  it('finds Spanish diets and names when browsing in English', () => {
    const matches = searchAtlasContent('herbivoro').species;
    expect(matches.map(item => item.id)).toContain('ankylosaurus-magniventris');
    expect(matches).toEqual(searchAtlasContent('Herbívoro').species);
    expect(searchAtlasContent('Anquilosaurio').species[0].title).toBe('Ankylosaurus magniventris');
    expect(searchAtlasContent('tiranosaurio').species[0].title).toBe('Tyrannosaurus rex');
    expect(searchAtlasContent('estegosaurio').species[0].title).toBe('Stegosaurus stenops');
    expect(searchAtlasContent('paquicefalosaurio').species[0].title).toBe('Pachycephalosaurus wyomingensis');
  });

  it('keeps the catalog number and nickname intact alongside the Spanish label', () => {
    expect(searchAtlasContent('Sue', { locale: 'es' }).specimens[0]).toMatchObject({
      title: 'FMNH PR 2081 · "Sue"',
      subtitle: 'El cráneo y el esqueleto de Sue · Tyrannosaurus rex',
    });
  });

  it('prioritizes the exhibition over a mention in a map label', () => {
    const results = searchAtlasContent('Morrison', { locale: 'es' });
    expect(orderedSearchGroups(results)[0]).toBe('regions');
    expect(results.regions[0]).toMatchObject({
      title: 'Llanuras Aluviales de Morrison',
      href: '/ecosystems/morrison-basin?fromMa=150&fromRegion=morrison-basin&locale=es',
    });
  });

  it.each([['AMNH5895', 'amnh-5895'], ['Sue', 'fmnh-pr-2081'], ['FMNHPR2081', 'fmnh-pr-2081']])(
    'preserves the specimen identity for %s', (query, id) => {
      const results = searchAtlasContent(query, { locale: 'es' });
      expect(results.specimens[0].id).toBe(id);
      expect(results.specimens[0].href).toContain('&specimen=' + id + '&locale=es');
      expect(orderedSearchGroups(results)[0]).toBe('specimens');
    }
  );

  it('orders exact, prefix and substring hits, keeping registry order for ties', () => {
    const labels = ['A sample', 'Sample two', 'Sample', 'Sample one'];
    const speciesSummaries = labels.map((en, i) => ({
      ...CONTENT_REGISTRY.speciesSummaries[i], commonLabel: { en },
    }));
    const results = searchAtlasContent('sample', { registry: { ...CONTENT_REGISTRY, speciesSummaries } });
    expect(results.species.map(item => item.id)).toEqual([2, 1, 3, 0].map(i => speciesSummaries[i].slug));
    expect(results.totalCount).toBe(4);
  });

  it.each(['', '  ', '... - ', 'AMNH5896', 'ZZZ999999'])('returns no guesses for "%s"', query => {
    expect(searchAtlasContent(query)).toEqual({
      epochs: [], regions: [], species: [], specimens: [], totalCount: 0,
    });
  });
});
