import { describe, expect, it } from 'vitest';
import { CONTENT_REGISTRY, getSpeciesForRegion } from '@/content/registry';
import { comparisonHref, exhibitionHref, resolveComparison } from '@/lib/state/destinations';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';

const region = 'western-north-america';
const pair = ['triceratops-horridus', 'ankylosaurus-magniventris'] as const;

describe('regional comparison links', () => {
  it('round-trips all ordered regional pairs in both languages with canonical origin hints', () => {
    const pairs = CONTENT_REGISTRY.regions.flatMap(({ slug }) => {
      const members = getSpeciesForRegion(slug);
      return members.flatMap(left => members
        .filter(right => right.slug !== left.slug)
        .map(right => ({ slug, left, right })));
    });
    const expected = CONTENT_REGISTRY.regions.reduce((total, { slug }) => {
      const n = CONTENT_REGISTRY.speciesSummaries.filter(s => s.regionSlugs.includes(slug)).length;
      return total + n * (n - 1);
    }, 0);
    expect(expected).toBeGreaterThan(0);
    expect(pairs).toHaveLength(expected);
    for (const { slug, left, right } of pairs) {
      for (const locale of ['en', 'es'] as const) {
        const slugs = [left.slug, right.slug] as const;
        const url = new URL(comparisonHref(slug, slugs, locale), 'https://example.org');
        const state = parseExploreState(url.searchParams);
        expect(state.compare).toEqual(slugs);
        expect(resolveComparison(slug, state.compare)).toEqual([left, right]);
        url.searchParams.delete('compare');
        expect(url.pathname + url.search).toBe(exhibitionHref(slug, locale));
      }
    }
  });

  it.each([',', '%2C'])('normalizes each slug around the delimiter %s', delimiter => {
    const params = new URLSearchParams(`compare=+TRICERATOPS-HORRIDUS${delimiter}+ankylosaurus-magniventris+`);
    expect(parseExploreState(params).compare).toEqual(pair);
  });

  it.each([
    '', 'compare=', 'compare=a', 'compare=,b', 'compare=a,', 'compare=a,b,c',
    'compare=a,A+', 'compare=../a,b', 'compare=a,b%2Fc', 'compare=a%252Cb',
    'compare=a,b&compare=a,b', 'compare=a,b&compare=',
  ])('ignores absent or malformed pairs in "%s"', query => {
    expect(parseExploreState(new URLSearchParams(query)).compare).toBeUndefined();
  });

  it('rejects repeated record keys and only emits valid pairs on exhibition routes', () => {
    expect(parseExploreState({ compare: ['a,b', 'b,a'] }).compare).toBeUndefined();
    expect(parseExploreState({ compare: ['a,b'] }).compare).toEqual(['a', 'b']);
    for (const path of ['/', '/regions', '/species/tyrannosaurus-rex', '/fossil-record']) {
      expect(buildExploreUrl(path, { compare: pair })).toBe(path);
    }
    const path = `/ecosystems/${region}`;
    expect(buildExploreUrl(path, { compare: ['a', 'A'] })).toBe(path);
    expect(buildExploreUrl(path, { compare: ['a,b', 'c'] })).toBe(path);
  });

  it('falls back to the gallery for absent, duplicate, unknown or foreign members', () => {
    expect(resolveComparison(region, undefined)).toBeUndefined();
    expect(resolveComparison('missing', pair)).toBeUndefined();
    for (const other of [pair[0], 'missing', 'eoraptor-lunensis']) {
      const invalid = [pair[0], other] as const;
      expect(resolveComparison(region, invalid)).toBeUndefined();
      expect(comparisonHref(region, invalid, 'es')).toBe(exhibitionHref(region, 'es'));
    }
  });

  it('uses actual membership even when featured slugs still list a missing animal', () => {
    const registry = {
      ...CONTENT_REGISTRY,
      speciesSummaries: CONTENT_REGISTRY.speciesSummaries.filter(member => member.slug === pair[1]),
    };
    expect(getSpeciesForRegion(region, registry)).toHaveLength(1);
    expect(resolveComparison(region, pair, registry)).toBeUndefined();
    expect(comparisonHref(region, pair, 'en', registry)).toBe(exhibitionHref(region, 'en', registry));
  });
});
