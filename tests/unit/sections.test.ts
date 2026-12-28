import { describe, expect, it } from 'vitest';
import { CONTENT_REGISTRY, getStoryForSpecies } from '@/content/registry';
import { resolveSection, sectionForSpecimen, storyHref } from '@/lib/state/destinations';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import { localizedHref } from '@/lib/state/journey';

const slug = 'ankylosaurus-magniventris';
const story = getStoryForSpecies(slug)!;
const sections = CONTENT_REGISTRY.speciesStories.flatMap(record =>
  record.chapters.map((chapter, index) => ({ record, chapter, index }))
);

describe('story sections', () => {
  it.each(sections)('round-trips $chapter.id and its position in both languages', ({ record, chapter, index }) => {
    for (const locale of ['en', 'es'] as const) {
      const href = storyHref(record.speciesSlug, { section: chapter.id, locale });
      const params = new URL(href, 'https://evofera.invalid').searchParams;
      const state = parseExploreState(params);
      expect(state.section).toBe(chapter.id);
      expect(state.locale ?? 'en').toBe(locale);
      expect(resolveSection(record, state.section)).toEqual({ chapter, index });
      expect(localizedHref(href, locale === 'en' ? 'es' : 'en')).toContain(`section=${chapter.id}`);
    }
  });

  it('rejects malformed and repeated sections and keeps them off other routes', () => {
    expect(parseExploreState(new URLSearchParams('section=a&section=b')).section).toBeUndefined();
    expect(parseExploreState({ section: ['a', 'a'] }).section).toBeUndefined();
    expect(parseExploreState({ section: 'a/b' }).section).toBeUndefined();
    expect(parseExploreState({ section: ' Tail-Club-Physics ' }).section).toBe('tail-club-physics');
    for (const path of ['/', '/species', '/ecosystems/morrison-basin', '/fossil-record']) {
      expect(buildExploreUrl(path, { section: 'tail-club-physics' })).toBe(path);
    }
  });

  it('opens the first published section on missing or foreign IDs and permits sparse dossiers', () => {
    const first = { chapter: story.chapters[0], index: 0 };
    expect(resolveSection(story)).toEqual(first);
    expect(resolveSection(story, 'life-and-locomotion')).toEqual(first);
    expect(resolveSection({ ...story, chapters: [first.chapter] }, first.chapter.id)).toEqual(first);
    expect(resolveSection(undefined, first.chapter.id)).toBeUndefined();
    expect(storyHref(slug, { section: 'life-and-locomotion' })).toBe(storyHref(slug, {}));
  });

  it('links only to the first section explicitly supporting the specimen', () => {
    const evidence = story.chapters.find(c => c.kind === 'fossil_evidence')!;
    const reordered = { ...story, chapters: [
      { ...evidence, id: 'unrelated', specimenIds: ['amnh-5895'] },
      evidence, { ...evidence, id: 'later' }, story.chapters[0],
    ] };
    expect(sectionForSpecimen(reordered, 'amnh-5214')).toBe('piecing-together-a-rare-giant');
    expect(sectionForSpecimen({ ...story, chapters: [story.chapters[0]] }, 'amnh-5214')).toBeUndefined();
    expect(sectionForSpecimen(undefined, 'amnh-5214')).toBeUndefined();
  });
});
