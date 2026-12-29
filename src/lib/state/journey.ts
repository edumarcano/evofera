import type { LocaleCode } from '@/lib/schemas/science';
import { getStoryForSpecies } from '@/content/registry';
import { resolveMapContext } from './destinations';
import { parseExploreState } from './explore-url';

export interface Destination {
  pathname: string;
  href: string;
  locale: LocaleCode;
  mapAge?: number;
  section?: string;
  specimen?: string;
}

export function destination(url: URL): Destination {
  const { pathname, searchParams } = url;
  const params = new URLSearchParams(searchParams);
  params.sort();
  const state = parseExploreState(params);
  const slug = /^\/species\/([a-z0-9-]+)\/?$/.exec(pathname)?.[1];
  const chapters = slug ? getStoryForSpecies(slug)?.chapters : undefined;
  const chapter = chapters?.find(item => item.id === state.section)
    ?? chapters?.find(item => url.hash === `#chapter-${item.id}`)
    ?? chapters?.[0];
  return {
    pathname,
    href: pathname + (params.size ? '?' + params : '') + url.hash,
    locale: state.locale ?? 'en',
    section: chapter?.id,
    specimen: state.specimen,
    mapAge: pathname === '/' ? resolveMapContext(params).snapshot.plateModelAgeMa : undefined,
  };
}

export function localizedHref(href: string, locale: LocaleCode) {
  const url = new URL(href, 'https://evofera.invalid');
  const params = url.searchParams;
  if (locale === 'es') params.set('locale', locale);
  else params.delete('locale');
  params.sort();
  return url.pathname + url.search + url.hash;
}

export interface VisitSnapshot {
  // The focused link identifies the group and result. Only the visit ID goes into history.
  searchQuery?: string;
  focus: { testId?: string; href: string };
  windowY: number;
  containers: { depth: number; top: number; left: number }[];
}

export interface EarthSnapshot {
  sidePicker?: boolean;
  snapshotId: string;
  center: number[];
  zoom: number;
  before?: { center: number[]; zoom: number };
  opener?: string;
  sheet: 'peek' | 'half' | 'expanded';
}

export interface WidgetValues {
  reveal_card: boolean;
  growth_arc: number;
}

export interface FossilVisit {
  record?: { id: string; tab: 'found' | 'reconstructed' | 'reveals' | 'sources' };
  layers: { geology: boolean };
}

export interface Visit {
  fossils: FossilVisit;
  mapVisit: { current?: EarthSnapshot };
  widgets: Map<string, Partial<WidgetValues>>;
  id: string;
  parentId?: string;
  destination: Destination;
  snapshot?: VisitSnapshot;
  entryKey?: string;
}

export const visitKey = 'evoferaVisitId';

export class Journey {
  private visits = new Map<string, Visit>();
  private pending?: { href: string; caller?: string; snapshot: VisitSnapshot };
  current?: Visit;
  homeMa = 70;
  private readonly layers = { geology: false };

  get parent() {
    return this.current?.parentId ? this.visits.get(this.current.parentId) : undefined;
  }

  capture(target: Destination, snapshot: VisitSnapshot, global: boolean) {
    this.pending = { href: target.href, caller: global ? undefined : this.current?.id, snapshot };
  }

  cancel() {
    this.pending = undefined;
  }

  hasTransition(target: Destination) {
    return this.pending?.href === target.href;
  }

  private activate(visit: Visit) {
    this.cancel();
    this.current = visit;
    this.homeMa = visit.destination.mapAge ?? this.homeMa;
    this.visits.delete(visit.id);
    this.visits.set(visit.id, visit);
    if (this.visits.size > 50) this.visits.delete(this.visits.keys().next().value!);
    return visit;
  }

  enter(target: Destination, entryKey?: string) {
    const pending = this.hasTransition(target) ? this.pending : undefined;
    if (pending && this.current) this.current.snapshot = pending.snapshot;
    return this.activate({
      id: crypto.getRandomValues(new Uint32Array(4)).join('-'),
      destination: target, fossils: { layers: this.layers }, mapVisit: {}, widgets: new Map(), entryKey, parentId: pending?.caller,
    });
  }

  replace(target: Destination) {
    if (!this.current) return this.enter(target);
    const previous = this.current.destination;
    const sameSection = previous.pathname === target.pathname && previous.section === target.section;
    return this.activate({
      ...this.current, destination: target,
      fossils: this.current.fossils.record?.id === target.specimen
        ? this.current.fossils : { layers: this.layers },
      widgets: sameSection ? this.current.widgets : new Map(),
      snapshot: sameSection ? this.current.snapshot : undefined,
    });
  }

  restore(id: string | undefined, target: Destination, entryKey?: string) {
    this.cancel();
    const visit = id && this.visits.get(id);
    if (visit && visit.destination.href === target.href && visit.entryKey === entryKey) {
      return this.activate(visit);
    }
    return this.enter(target, entryKey);
  }
}
