// @vitest-environment jsdom
import { createElement } from 'react';
import { cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JourneyProvider, useJourney } from '@/components/layout/JourneyProvider';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { StoryWidgetRenderer } from '@/components/story/widgets/StoryWidgetRenderer';
import { getStoryForSpecies } from '@/content/registry';
import { destination, Journey, localizedHref, type VisitSnapshot } from '@/lib/state/journey';

const router = { replace: vi.fn(), push: vi.fn() };
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => location.pathname,
  useSearchParams: () => new URLSearchParams(location.search),
}));

afterEach(cleanup);

const route = (path: string) => destination(new URL(path, 'https://evofera.test'));
const directory = route('/species');
const story = route('/species/ankylosaurus-magniventris?fromMa=70');
const fossil = route('/fossil-record?specimen=amnh-5895');
const position: VisitSnapshot = {
  focus: { href: story.href },
  windowY: 321,
  containers: [{ depth: 3, top: 456, left: 12 }],
};

describe('journey visits', () => {
  it('resets an edited list and restores search only on the original same-path visit', () => {
    history.replaceState({}, '', '/fossil-record?specimen=amnh-5895');
    const view = () => createElement(JourneyProvider, {
      children: createElement(SiteHeader, { locale: 'en' }),
    });
    const { getByTestId, queryByTestId, rerender } = render(view());
    const caller = history.state;
    fireEvent.click(getByTestId('open-search-btn'));
    const input = getByTestId('search-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'a' } });
    getByTestId('search-results').scrollTop = 1100;
    fireEvent.change(input, { target: { value: 'Sue' } });
    expect(getByTestId('search-results').scrollTop).toBe(0);
    const result = getByTestId('search-result-specimens-fmnh-pr-2081') as HTMLAnchorElement;
    document.addEventListener('click', event => event.preventDefault(), { once: true });
    fireEvent.click(result);
    history.pushState({}, '', result.href);
    rerender(view());
    expect(queryByTestId('search-dialog')).toBeNull();
    expect(history.state.evoferaVisitId).not.toBe(caller.evoferaVisitId);
    expect(JSON.stringify(caller)).not.toContain('Sue');
    history.replaceState(caller, '', fossil.href);
    fireEvent(window, new PopStateEvent('popstate', { state: caller }));
    expect((getByTestId('search-input') as HTMLInputElement).value).toBe('Sue');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(queryByTestId('search-dialog')).toBeNull();
    fireEvent(window, new PopStateEvent('popstate', { state: caller }));
    expect(queryByTestId('search-dialog')).toBeNull();
  });

  it.each(['reveal_card', 'growth_arc'] as const)('restores %s only on the original visit and section', kind => {
    const chapter = getStoryForSpecies('tyrannosaurus-rex')!.chapters.find(
      chapter => chapter.widgets?.some(widget => widget.kind === kind)
    )!;
    const widget = chapter.widgets!.find(widget => widget.kind === kind)!;
    const href = '/species/tyrannosaurus-rex?section=' + chapter.id;
    const spanish = localizedHref(href, 'es');
    history.replaceState({}, '', href);
    const view = () => createElement(JourneyProvider, {
      children: location.pathname.startsWith('/species/')
        ? createElement(StoryWidgetRenderer, { widget, locale: location.search.includes('locale=es') ? 'es' : 'en' })
        : null,
    });
    const { getByTestId, rerender } = render(view());
    const button = () => getByTestId(kind === 'growth_arc' ? `growth-arc-stage-${widget.id}-1` : `reveal-toggle-${widget.id}`);
    const active = () => button().getAttribute(kind === 'growth_arc' ? 'aria-pressed' : 'aria-expanded');
    fireEvent.click(button());
    history.replaceState({}, '', spanish);
    rerender(view());
    expect(active()).toBe('true');
    const saved = history.state;
    history.pushState({}, '', fossil.href);
    rerender(view());
    history.pushState({}, '', spanish);
    rerender(view());
    expect(active()).toBe('false');
    history.replaceState(saved, '', spanish);
    fireEvent(window, new PopStateEvent('popstate', { state: saved }));
    expect(active()).toBe('true');
    history.replaceState({}, '', '/species/tyrannosaurus-rex?section=life-and-locomotion');
    rerender(view());
    expect(active()).toBe('false');
    history.replaceState({}, '', spanish);
    rerender(view());
    expect(active()).toBe('false');
  });

  it('tracks legacy hash changes and gives valid query sections priority', () => {
    const animal = '/species/tyrannosaurus-rex';
    const legacy = '#chapter-senses-and-soft-tissues';
    history.replaceState({}, '', animal + legacy);
    const { result } = renderHook(useJourney, { wrapper: JourneyProvider });
    const widgets = result.current.widgets;
    history.replaceState(history.state, '', animal + '#chapter-life-and-locomotion');
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(result.current.widgets).not.toBe(widgets);
    expect(route(animal + '?section=unknown' + legacy).section).toBe('senses-and-soft-tissues');
    expect(route(animal + '?section=life-and-locomotion' + legacy).section).toBe('life-and-locomotion');
  });

  it('resets widget values when replacing the animal even if the section ID matches', () => {
    const journey = new Journey();
    const visit = journey.enter(story);
    visit.widgets.set('question', { reveal_card: true });
    const other = route('/species/tyrannosaurus-rex');
    expect(journey.replace({ ...other, section: story.section }).widgets.size).toBe(0);
  });

  it('keeps the original caller when a legacy story arrival replaces its section', () => {
    history.replaceState({}, '', directory.href);
    const legacy = story.href + '#chapter-piecing-together-a-rare-giant';
    const section = story.href + '&section=' + story.section;
    function Probe() {
      const { parent } = useJourney();
      return createElement('a', {
        href: location.pathname === directory.pathname ? legacy : section,
        'data-journey-replace': location.pathname === directory.pathname ? undefined : true,
        onClick: (event: React.MouseEvent) => event.preventDefault(),
      }, parent?.href ?? 'Open');
    }
    const view = () => createElement(JourneyProvider, { children: createElement(Probe) });
    const { getByRole, rerender } = render(view());
    fireEvent.click(getByRole('link'));
    history.pushState({}, '', legacy);
    rerender(view());
    expect(getByRole('link').textContent).toBe(directory.href);
    const id = history.state.evoferaVisitId;
    fireEvent.click(getByRole('link'));
    history.replaceState({}, '', section);
    rerender(view());
    expect(getByRole('link').textContent).toBe(directory.href);
    expect(history.state.evoferaVisitId).toBe(id);
  });

  it('has a safe default outside the application shell', () => {
    const { result } = renderHook(useJourney);
    expect(result.current.homeMa).toBe(70);
    expect(result.current.parent).toBeUndefined();
    result.current.returnToParent();
  });

  it.each(['named', 'cancelled', 'modified', 'global', 'return', 'header'])(
    'commits a %s link without discarding the browser state envelope', (kind) => {
      const envelope = { __NA: true, tree: { retained: 1 } };
      history.replaceState(envelope, '', directory.href);
      function Probe() {
        const { parent } = useJourney();
        return createElement('div', { className: kind === 'header' ? 'site-header' : '' },
          createElement('a', {
            href: story.href,
            'data-journey-global': kind === 'global' ? '' : undefined,
            'data-journey-return': kind === 'return' ? '' : undefined,
            onClick: (event: React.MouseEvent) => event.preventDefault(),
          }, 'Animal'),
          createElement('output', null, parent?.href));
      }
      const view = () => createElement(JourneyProvider, { children: createElement(Probe) });
      const { getByRole, rerender } = render(view());
      const link = getByRole('link');
      if (kind === 'cancelled') link.addEventListener('click', event => event.preventDefault());
      fireEvent.click(link, { ctrlKey: kind === 'modified' });
      expect(getByRole('status').textContent).toBe('');
      const previous = history.state.evoferaVisitId;
      history.pushState(envelope, '', story.href);
      rerender(view());
      expect(getByRole('status').textContent).toBe(kind === 'named' ? directory.href : '');
      expect(history.state).toEqual({ ...envelope, evoferaVisitId: expect.any(String) });
      expect(history.state.evoferaVisitId).not.toBe(previous);
    }
  );

  it('retains both callers across sibling and language replacements', () => {
    const journey = new Journey();
    const list = journey.enter(directory);
    expect(journey.parent).toBeUndefined();
    journey.capture(story, position, false);
    const animal = journey.enter(story);
    journey.capture(fossil, { ...position, focus: { testId: 'inspect', href: fossil.href } }, false);
    const record = journey.enter(fossil);
    const sibling = route('/fossil-record?specimen=amnh-5214&locale=es');
    expect(journey.replace(sibling).id).toBe(record.id);
    expect(journey.parent?.id).toBe(animal.id);
    expect(journey.restore(animal.id, story).snapshot?.focus.testId).toBe('inspect');
    journey.replace(route(localizedHref(story.href, 'es')));
    expect(journey.parent?.id).toBe(list.id);
    expect(journey.restore(list.id, directory).snapshot).toEqual(position);
    expect(journey.restore(record.id, sibling).destination.locale).toBe('es');
  });

  it('keeps the camera on its own map visit across locale changes and repeated URLs', () => {
    const journey = new Journey();
    const map = route('/?ma=70&region=western-north-america');
    const first = journey.enter(map);
    first.mapVisit.current = {
      snapshotId: 'maastrichtian-70ma', center: [10, 20], zoom: 3, sheet: 'expanded',
    };
    const spanish = route(localizedHref(map.href, 'es'));
    expect(journey.replace(spanish).mapVisit).toBe(first.mapVisit);
    expect(journey.enter(route('/?ma=150')).mapVisit.current).toBeUndefined();
    expect(journey.enter(spanish).mapVisit.current).toBeUndefined();
    expect(journey.restore(first.id, spanish).mapVisit.current).toEqual(first.mapVisit.current);
  });

  it('distinguishes repeated resources reached from different directories', () => {
    const journey = new Journey();
    const list = journey.enter(directory);
    journey.capture(story, position, false);
    const first = journey.enter(story);
    const regions = route('/regions');
    journey.capture(regions, position, true);
    const secondList = journey.enter(regions);
    expect(journey.parent).toBeUndefined();
    journey.capture(story, position, false);
    const second = journey.enter(story);
    expect(second.id).not.toBe(first.id);
    journey.restore(first.id, story);
    expect(journey.parent?.id).toBe(list.id);
    journey.restore(second.id, story);
    expect(journey.parent?.id).toBe(secondList.id);
  });

  it('discards cancelled and mismatched attempts without overwriting the caller', () => {
    const journey = new Journey();
    const list = journey.enter(directory);
    journey.capture(story, position, false);
    journey.cancel();
    expect(journey.enter(story).parentId).toBeUndefined();
    expect(list.snapshot).toBeUndefined();
    journey.capture(fossil, position, false);
    journey.enter(directory);
    expect(journey.enter(fossil).parentId).toBeUndefined();
  });

  it('requires both entry identity and canonical destination, even after reload', () => {
    const journey = new Journey();
    journey.enter(directory);
    journey.capture(story, position, false);
    const visit = journey.enter(story, 'original');
    expect(journey.restore(visit.id, fossil, 'original').parentId).toBeUndefined();
    expect(journey.restore(visit.id, story, 'different').parentId).toBeUndefined();
    expect(new Journey().restore(visit.id, story, 'original').parentId).toBeUndefined();
    expect(journey.restore(undefined, story).id).not.toBe(visit.id);
  });

  it('evicts the oldest visit after 50 while retaining only deliberate map ages', () => {
    const journey = new Journey();
    expect(journey.homeMa).toBe(70);
    const map = route('/?ma=230');
    const first = journey.enter(map);
    journey.capture(story, position, false);
    const child = journey.enter(story);
    for (let i = 0; i < 48; i++) journey.enter(directory);
    journey.restore(child.id, story);
    expect(journey.parent?.id).toBe(first.id);
    journey.enter(fossil);
    journey.restore(child.id, story);
    expect(journey.parent).toBeUndefined();
    expect(journey.homeMa).toBe(230);
    expect(journey.restore(first.id, map).id).not.toBe(first.id);
  });

  it('preserves query selection and chapter fragments on localized returns', () => {
    const href = '/species/example?fromMa=150&fromRegion=sample#chapter-2';
    expect(localizedHref(href, 'es')).toBe(href.replace('#', '&locale=es#'));
    expect(localizedHref(localizedHref(href, 'es'), 'en')).toBe(href);
    expect(route('/?region=sample&ma=150').href).toBe(route('/?ma=150&region=sample').href);
  });
});

it('keeps the layer across visits but scopes the panel to a single specimen', () => {
  const journey = new Journey();
  const record = journey.enter(fossil);
  expect(record.fossils.layers.geology).toBe(false);
  record.fossils.layers.geology = true;
  record.fossils.record = { id: 'amnh-5895', tab: 'sources' };
  journey.enter(story);
  const restored = journey.restore(record.id, fossil);
  expect(restored.fossils.record?.tab).toBe('sources');
  expect(journey.replace(route('/fossil-record?specimen=amnh-5895&locale=es')).fossils.record?.tab).toBe('sources');
  expect(journey.replace(route('/fossil-record?specimen=amnh-5214')).fossils.record).toBeUndefined();
  expect(journey.enter(fossil).fossils.layers.geology).toBe(true);
  expect(new Journey().enter(fossil).fossils.layers.geology).toBe(false);
});
