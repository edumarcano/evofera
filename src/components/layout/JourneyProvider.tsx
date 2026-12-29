'use client';

import {
  createContext, Suspense, useContext, useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode,
} from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  destination, Journey, localizedHref, visitKey, type Visit, type VisitSnapshot, type WidgetValues,
} from '@/lib/state/journey';

interface JourneyContextValue {
  homeMa: number;
  mapVisit: Visit['mapVisit'];
  fossils?: Visit['fossils'];
  widgets?: Visit['widgets'];
  parent?: { href: string; search?: boolean };
  restoredSearch?: { query: string; restoreFocus: () => () => void; dismiss: () => void };
  returnToParent: () => void;
}

const initial: JourneyContextValue = { homeMa: 70, mapVisit: {}, returnToParent: () => {} };
const JourneyContext = createContext(initial);

export function useJourney() {
  return useContext(JourneyContext);
}

export function useFossilState(specimenId?: string) {
  const { fossils } = useJourney();
  const local = useRef<Visit['fossils']>({ layers: { geology: false } });
  const state = fossils ?? local.current;
  const [, refresh] = useReducer(count => count + 1, 0);
  return {
    activeTab: state.record && state.record.id === specimenId ? state.record.tab : 'found' as const,
    setActiveTab(tab: NonNullable<typeof state.record>['tab']) {
      if (specimenId) state.record = { id: specimenId, tab };
      refresh();
    },
    showMacrostrat: state.layers.geology,
    setShowMacrostrat(value: boolean | ((previous: boolean) => boolean)) {
      state.layers.geology = typeof value === 'function' ? value(state.layers.geology) : value;
      refresh();
    },
  };
}

export function useStoryWidget<K extends keyof WidgetValues>(kind: K, id: string, initialValue: WidgetValues[K]) {
  const { widgets } = useJourney();
  const [local, setLocal] = useState(initialValue);
  const [, refresh] = useReducer(count => count + 1, 0);
  if (!widgets) return [local, setLocal] as const;
  return [widgets.get(id)?.[kind] ?? initialValue, (value: WidgetValues[K]) => {
    widgets.set(id, { [kind]: value });
    refresh();
  }] as const;
}

// Where available, the browser key distinguishes pushes from replacements even
// when Next has rewritten the state object or discarded its custom fields.
interface BrowserNavigation {
  currentEntry?: { key: string; index: number };
  entries(): { key: string }[];
}

function navigation() {
  return (window as Window & { navigation?: BrowserNavigation }).navigation;
}

function entryKey() {
  return navigation()?.currentEntry?.key;
}

function adjacent(parent: Visit) {
  const browser = navigation();
  if (!browser?.currentEntry) return !parent.entryKey;
  return browser.entries()[browser.currentEntry.index - 1]?.key === parent.entryKey;
}

function matches(visit: Visit) {
  return history.state?.[visitKey] === visit.id && entryKey() === visit.entryKey &&
    destination(new URL(location.href)).href === visit.destination.href;
}

function snapshot(anchor: HTMLAnchorElement): VisitSnapshot {
  const containers: VisitSnapshot['containers'] = [];
  let depth = 0;
  for (let node = anchor.parentElement; node; node = node.parentElement) {
    depth++;
    if (node !== document.scrollingElement && (node.scrollTop || node.scrollLeft)) {
      containers.push({ depth, top: node.scrollTop, left: node.scrollLeft });
    }
  }
  return {
    searchQuery: anchor.closest('[data-journey-search]')?.querySelector<HTMLInputElement>('input')?.value,
    focus: { testId: anchor.dataset.testid, href: destination(new URL(anchor.href)).href },
    windowY: window.scrollY,
    containers,
  };
}

function restorePosition(visit: Visit, saved: VisitSnapshot) {
  let frame = 0;
  let attempts = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
      window.removeEventListener(event, stop, true);
    }
  };
  function apply() {
    if (!matches(visit) || visit.snapshot !== saved) return stop();
    const allLinks = Array.from(document.links);
    const group = saved.focus.testId && allLinks
      .find(link => link.dataset.testid === saved.focus.testId)?.closest('details');
    if (group && !group.open) group.open = true;
    const links = allLinks.filter((link): link is HTMLAnchorElement =>
      link instanceof HTMLAnchorElement && !!link.getClientRects().length);
    const byId = saved.focus.testId && links.find(link => link.dataset.testid === saved.focus.testId);
    // A restored panel can mount after a different link to the same story.
    if (saved.focus.testId && !byId && ++attempts < 12) {
      frame = requestAnimationFrame(apply);
      return;
    }
    const target = localizedHref(saved.focus.href, visit.destination.locale);
    const anchor = byId || links.find(link => link.origin === location.origin &&
      (saved.searchQuery === undefined || link.closest('[data-journey-search]')) &&
      localizedHref(destination(new URL(link.href)).href, visit.destination.locale) === target);
    if (!anchor && ++attempts < 60) {
      frame = requestAnimationFrame(apply);
      return;
    }
    stop();
    if (anchor) {
      for (const { depth, top, left } of saved.containers) {
        let node: HTMLElement | null = anchor;
        for (let i = 0; i < depth; i++) node = node?.parentElement ?? null;
        if (node) {
          node.scrollTop = top;
          node.scrollLeft = left;
        }
      }
      window.scrollTo({ top: saved.windowY, behavior: 'instant' });
      anchor.focus({ preventScroll: true });
      // A side panel can become a shorter sheet while its story is open.
      if (group) anchor.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      const list = anchor.closest('[data-picker-list], [data-search-list]');
      if (list) {
        const row = anchor.getBoundingClientRect();
        const bounds = list.getBoundingClientRect();
        if (row.top < bounds.top || row.bottom > bounds.bottom) {
          anchor.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
      }
    } else if (saved.searchQuery === undefined) {
      const heading = Array.from(document.querySelectorAll<HTMLElement>('h1,h2,h3'))
        .find(node => node.getClientRects().length);
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
        heading.focus();
      }
    }
  }
  for (const event of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(event, stop, true);
  }
  frame = requestAnimationFrame(apply);
  return stop;
}

function JourneyObserver({ publish }: { publish: (value: JourneyContextValue) => void }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const router = useRouter();
  const [journey] = useState(() => new Journey());
  const [traversal, setTraversal] = useState(0);
  const pop = useRef<{ id?: string } | null>(null);
  const returning = useRef<{ id: string; href: string } | null>(null);
  const restoring = useRef<string | null>(null);

  useEffect(() => {
    let expiry: number;
    function click(event: MouseEvent) {
      journey.cancel();
      window.clearTimeout(expiry);
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.altKey || event.shiftKey || !(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href]');
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute('download') || anchor.closest('[data-journey-return]') ||
          (anchor.target && anchor.target !== '_self') || anchor.origin !== location.origin) return;
      const target = destination(new URL(anchor.href));
      if (target.href === journey.current?.destination.href) return;
      // Topic and in-place specimen links replace this history entry, including on browsers without Navigation API keys.
      if (anchor.hasAttribute('data-journey-replace')) return;
      // Check cancellation at the anchor before Next handles the bubbling event.
      const capture = () => {
        if (event.defaultPrevented) return;
        journey.capture(target, snapshot(anchor), !!anchor.closest('.site-header,[data-journey-global]'));
        expiry = window.setTimeout(() => journey.cancel(), 10000);
      };
      anchor.addEventListener('click', capture, { once: true });
      window.setTimeout(() => anchor.removeEventListener('click', capture), 0);
    }
    function onPop(event: PopStateEvent) {
      journey.cancel();
      pop.current = { id: event.state?.[visitKey] };
      setTraversal(count => count + 1);
    }
    function onHashChange() {
      if (location.pathname.startsWith('/species/') && journey.current && !matches(journey.current)) {
        setTraversal(count => count + 1);
      }
    }
    document.addEventListener('click', click, true);
    // Observe traversal before the framework can commit its route during bubbling.
    window.addEventListener('popstate', onPop, true);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.clearTimeout(expiry);
      document.removeEventListener('click', click, true);
      window.removeEventListener('popstate', onPop, true);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [journey]);

  // Next updates history during commit. Record the caller before paint so
  // immediate Back cannot discard the pending snapshot between frames.
  useLayoutEffect(() => {
    const url = new URL(location.href);
    if (pathname !== url.pathname || query !== url.searchParams.toString()) return;
    const target = destination(url);
    const key = entryKey();
    const previous = journey.current;
    const traversalEntry = pop.current;
    // Next may commit the URL before our popstate listener runs. An existing
    // different entry ID belongs to a traversal, never to a fresh push.
    const existingId = history.state?.[visitKey];
    if (!traversalEntry && previous && existingId && existingId !== previous.id) return;
    pop.current = null;
    let visit: Visit;
    if (traversalEntry) {
      visit = journey.restore(traversalEntry.id, target, key);
      restoring.current = visit.id;
    } else if (previous && (key ? key === previous.entryKey :
      !journey.hasTransition(target) && previous.destination.pathname === pathname &&
      (pathname !== '/' || localizedHref(previous.destination.href, target.locale) === target.href))) {
      visit = journey.replace(target);
    } else {
      visit = journey.enter(target, key);
    }
    if (history.state?.[visitKey] !== visit.id) {
      history.replaceState({ ...history.state, [visitKey]: visit.id }, '');
    }
    const requested = returning.current;
    returning.current = null;
    if (traversalEntry && requested?.id === visit.id && requested.href !== target.href) {
      router.replace(requested.href, { scroll: false });
      return;
    }
    const parent = journey.parent;
    const href = parent && !parent.destination.href.startsWith('//')
      ? localizedHref(parent.destination.href, target.locale) : undefined;
    const restore = restoring.current === visit.id;
    restoring.current = null;
    const value: JourneyContextValue = {
      homeMa: journey.homeMa,
      mapVisit: visit.mapVisit,
      fossils: visit.fossils,
      widgets: visit.widgets,
      parent: href ? { href, search: parent?.snapshot?.searchQuery !== undefined } : undefined,
      returnToParent() {
        if (!parent || !href || returning.current) return;
        if (!matches(visit) || journey.current !== visit || !adjacent(parent)) {
          router.push(href);
          return;
        }
        returning.current = { id: parent.id, href };
        history.back();
      },
    };
    if (restore && visit.snapshot?.searchQuery !== undefined) {
      const saved = visit.snapshot;
      value.restoredSearch = {
        query: visit.snapshot.searchQuery,
        restoreFocus: () => restorePosition(visit, saved),
        dismiss() {
          if (journey.current !== visit) return;
          visit.snapshot = undefined;
          publish({ ...value, restoredSearch: undefined });
        },
      };
    }
    publish(value);
    if (restore && visit.snapshot && !value.restoredSearch) return restorePosition(visit, visit.snapshot);
  }, [pathname, query, traversal, journey, publish, router]);

  return null;
}

export function JourneyProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState(initial);
  return (
    <JourneyContext.Provider value={value}>
      <Suspense fallback={null}><JourneyObserver publish={setValue} /></Suspense>
      {children}
    </JourneyContext.Provider>
  );
}
