// @vitest-environment jsdom
import { useState, type ComponentProps } from 'react';
import * as presentation from '@/content/specimen-presentation';
import { FossilRecordMap } from '@/components/fossil/FossilRecordMap';
import { act, cleanup, waitFor, fireEvent, render, renderHook, screen } from '@testing-library/react';
import * as journey from '@/components/layout/JourneyProvider';
import { ReturnLink } from '@/components/layout/ReturnLink';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTENT_REGISTRY, getSpecimenById, getSpeciesBySlug } from '@/content/registry';
import {
  findColocatedSpecimens,
  specimensToGeoJson,
} from '@/components/fossil/specimen-geo';
import { SpecimenDetailTabs, type SpecimenTabId } from '@/components/fossil/SpecimenDetailTabs';
import { FossilRecordView } from '@/components/fossil/FossilRecordView';

const map = vi.hoisted(() => ({
  on: vi.fn(),
  addSource: vi.fn(),
  getSource: vi.fn(),
  getLayer: vi.fn(),
  getStyle: vi.fn(),
  addLayer: vi.fn(),
  getZoom: () => 2,
  easeTo: vi.fn(),
  setPaintProperty: vi.fn(),
  stop: vi.fn(),
  remove: vi.fn(),
}));

vi.mock('maplibre-gl', () => ({
  setWorkerUrl: vi.fn(),
  Map: class {
    constructor() { return map; }
  },
}));

const initialQuery = 'fromMa=70&fromRegion=western-north-america&species=tyrannosaurus-rex&specimen=usnm-555000';
let query = initialQuery;
const replaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => '/fossil-record',
  useSearchParams: () =>
    new URLSearchParams(query),
  useRouter: () => ({
    replace: replaceMock,
    push: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  query = initialQuery;
  replaceMock.mockReset();
});

function InteractiveDetail(props: Omit<ComponentProps<typeof SpecimenDetailTabs>, 'activeTab' | 'onTabChange'>) {
  const [tab, setTab] = useState<SpecimenTabId>('found');
  return <SpecimenDetailTabs {...props} activeTab={tab} onTabChange={setTab} />;
}

describe('Fossil specimen GeoJSON and co-location helpers', () => {
  it('omits Sue and unreviewed records even with plausible coordinates', () => {
    const sue = getSpecimenById('fmnh-pr-2081')!;
    expect(specimensToGeoJson([sue, { ...sue, id: 'unreviewed' }]).features).toEqual([]);
  });

  it('exports approved coordinates with the reviewed precision', () => {
    const approved = getSpecimenById('amnh-5895')!;
    const geojson = specimensToGeoJson(CONTENT_REGISTRY.specimens);
    expect(geojson.type).toBe('FeatureCollection');
    expect(geojson.features.find((f) => f.properties.id === approved.id)).toMatchObject({
      geometry: { type: 'Point', coordinates: approved.coordinatesLonLat },
      properties: { localityPrecision: 'county', catalogNumber: approved.catalogNumber },
    });
    expect(geojson.features.map((f) => f.properties.id)).toEqual(
      CONTENT_REGISTRY.specimens.filter((s) => presentation.locationFor(s).kind === 'reference')
        .map((s) => s.id)
    );
  });

  it('groups only reviewed neighbors and lets the reader switch between them', () => {
    const first = getSpecimenById('amnh-5895')!;
    const second = { ...first, id: 'reviewed-neighbor', catalogNumber: 'Test 2' };
    const unknown = { ...first, id: 'unreviewed' };
    const records = [first, second, unknown, getSpecimenById('pvsj-512')!];
    const actual = presentation.locationFor;
    vi.spyOn(presentation, 'locationFor').mockImplementation((s) =>
      s === second ? actual(first) : actual(s)
    );
    const colocated = findColocatedSpecimens(first, records);
    expect(colocated).toEqual([first, second]);
    expect(findColocatedSpecimens(unknown, records)).toEqual([]);
    const onSelectSpecimen = vi.fn();
    render(<InteractiveDetail specimen={first} colocatedSpecimens={colocated} onSelectSpecimen={onSelectSpecimen} />);
    expect(screen.getByText('County reference area')).toBeTruthy();
    fireEvent.click(screen.getByTestId('select-colocated-reviewed-neighbor'));
    expect(onSelectSpecimen).toHaveBeenCalledWith(second.id);
    fireEvent.click(screen.getByTestId('specimen-tab-sources'));
    expect(screen.getByText(first.coordinatesLonLat!.map((v) => v.toFixed(2)).join(', '))).toBeTruthy();
  });
});

describe('FossilRecordMap', () => {
  it('gates initial and subsequent centering, stale clicks and marker highlighting', async () => {
    const approved = getSpecimenById('amnh-5895')!;
    const unknown = { ...approved, id: 'unreviewed' };
    const sue = getSpecimenById('fmnh-pr-2081')!;
    const onSelectSpecimen = vi.fn();
    const props = {
      specimens: [unknown, sue, approved], onSelectSpecimen,
      showMacrostrat: false, onToggleMacrostrat: vi.fn(),
    };
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    map.on.mockClear();
    const view = render(<FossilRecordMap {...props} selectedSpecimenId={unknown.id} />);
    await waitFor(() => expect(map.on).toHaveBeenCalledWith('style.load', expect.any(Function)));
    const handler = (event: string, layer?: string) =>
      map.on.mock.calls.find(([name, id]) => name === event && (!layer || id === layer))!.at(-1);
    act(() => handler('style.load')());
    expect(map.easeTo).not.toHaveBeenCalled();
    expect(map.addSource).toHaveBeenCalledWith('specimens', expect.objectContaining({
      cluster: true, data: specimensToGeoJson([approved]),
    }));
    const click = (id: string) =>
      handler('click', 'specimen-points')({ features: [{ properties: { id } }] });
    click(unknown.id);
    click(sue.id);
    expect(onSelectSpecimen).not.toHaveBeenCalled();
    click(approved.id);
    expect(onSelectSpecimen).toHaveBeenCalledWith(approved.id);

    map.getLayer.mockReturnValue(true);
    view.rerender(<FossilRecordMap {...props} selectedSpecimenId={approved.id} />);
    expect(map.easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: approved.coordinatesLonLat }));
    view.rerender(<FossilRecordMap {...props} selectedSpecimenId={sue.id} />);
    expect(map.stop).toHaveBeenCalledOnce();
    expect(map.easeTo).toHaveBeenCalledOnce();
    expect(map.setPaintProperty).toHaveBeenLastCalledWith('specimen-points', 'circle-radius',
      ['case', ['==', ['get', 'id'], ''], 10, 7.5]);
    view.rerender(<FossilRecordMap {...props} selectedSpecimenId={approved.id} />);
    expect(map.easeTo).toHaveBeenCalledTimes(2);
    map.getLayer.mockReset();
  });
});

describe('SpecimenDetailTabs', () => {
  it.each(['en', 'es'] as const)('keeps Sue and her sources available without a map point in %s', (locale) => {
    const sue = getSpecimenById('fmnh-pr-2081')!;
    render(<InteractiveDetail specimen={sue} locale={locale} />);
    expect(screen.getByTestId('specimen-precision-badge').dataset.localityPrecision).toBe('withheld');
    fireEvent.click(screen.getByTestId('specimen-tab-sources'));
    const panel = screen.getByTestId('specimen-tabpanel-sources');
    expect(panel.textContent).toContain(presentation.specimenPresentation(sue, locale).status);
    expect(panel.textContent).not.toContain('-101.66, 44.98');
    expect(panel.querySelector('a')).toBeTruthy();
  });

  it('renders the restored tab and waits for the parent to apply a requested change', () => {
    const props = { specimen: getSpecimenById('usnm-2100')!, onTabChange: vi.fn() };
    const view = render(<SpecimenDetailTabs {...props} activeTab="sources" />);
    for (const tab of screen.getAllByRole('tab')) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!);
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id);
      expect(panel?.hidden).toBe(tab.getAttribute('aria-selected') !== 'true');
    }
    const selected = screen.getByRole('tab', { selected: true });
    expect(selected.getAttribute('aria-controls')).toBe(screen.getByRole('tabpanel').id);
    expect(selected.id).toBe('specimen-tab-sources');
    fireEvent.click(screen.getByTestId('specimen-tab-found'));
    expect(props.onTabChange).toHaveBeenCalledWith('found');
    expect(screen.getByRole('tab', { selected: true })).toBe(selected);
    view.rerender(<SpecimenDetailTabs {...props} activeTab="found" />);
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('specimen-tab-found');
    expect(selected.tabIndex).toBe(-1);
  });

  it('supports 4-tab click and ArrowLeft/ArrowRight keyboard navigation', () => {
    const usnm2100 = getSpecimenById('usnm-2100')!;
    render(
      <InteractiveDetail
        specimen={usnm2100}
        species={getSpeciesBySlug(usnm2100.speciesSlug)}
        originRegion="western-north-america"
      />
    );

    // Tab 1: What was found (panel is focusable via tabIndex=0)
    const foundPanel = screen.getByTestId('specimen-tabpanel-found');
    expect(foundPanel).toBeTruthy();
    expect(foundPanel.getAttribute('tabindex')).toBe('0');

    // ArrowRight -> Tab 2: What was reconstructed (focus moves to newly selected tab)
    const tab1 = screen.getByTestId('specimen-tab-found');
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-reconstructed');
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-reconstructed'));

    // ArrowRight -> Tab 3: What it reveals (with species story link)
    fireEvent.keyDown(screen.getByTestId('specimen-tab-reconstructed'), { key: 'ArrowRight' });
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-reveals');
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-reveals'));
    expect(screen.getByTestId('specimen-story-link-triceratops-horridus').getAttribute('href')).toBe(
      '/species/triceratops-horridus?fromMa=70&fromRegion=western-north-america&section=evolution-in-rock-layers'
    );

    // End -> Tab 4: Locality & Sources
    fireEvent.keyDown(screen.getByTestId('specimen-tab-reveals'), { key: 'End' });
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-sources');
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-sources'));
    expect(screen.getByText(/Horner.*Goodwin.*2006/)).toBeTruthy();

    // ArrowLeft -> Tab 3: What it reveals
    fireEvent.keyDown(screen.getByTestId('specimen-tab-sources'), { key: 'ArrowLeft' });
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-reveals');
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-reveals'));

    // Home -> Tab 1: What was found
    fireEvent.keyDown(screen.getByTestId('specimen-tab-reveals'), { key: 'Home' });
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-found');
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-found'));
  });
});

describe('FossilRecordView', () => {
  it.each([
    ['?section=piecing-together-a-rare-giant#chapter-tail-club-physics', 'es', 'Pistas fósiles'],
    ['#chapter-piecing-together-a-rare-giant', 'en', 'Fossil clues'],
  ] as const)('names the original story topic for %s', (suffix, locale, title) => {
    const { result } = renderHook(journey.useJourney);
    vi.spyOn(journey, 'useJourney').mockReturnValue({
      ...result.current, parent: { href: `/species/ankylosaurus-magniventris${suffix}` },
    });
    render(<ReturnLink locale={locale} />);
    expect(screen.getByTestId('journey-return').textContent).toContain(`Ankylosaurus magniventris · ${title}`);
  });

  it.each([
    ['eoraptor-lunensis', '230', 'ischigualasto-basin', 'pvsj-512-window-into-the-dawn'],
    ['allosaurus-fragilis', '150', 'morrison-basin', 'neotype-and-allosaurus-species'],
  ])('updates both story actions after filtering to %s', (slug, ma, region, section) => {
    const view = render(<FossilRecordView />);
    fireEvent.change(screen.getByTestId('fossil-filter'), { target: { value: slug } });
    query = replaceMock.mock.calls[0][0].split('?')[1];
    view.rerender(<FossilRecordView />);
    expect(screen.queryByRole('tablist')).toBeNull();
    const record = CONTENT_REGISTRY.specimens.find((s) => s.speciesSlug === slug)!;
    const link = screen.getByTestId(`specimen-dir-${record.id}`);
    query = new URL(link.getAttribute('href')!, window.location.href).search;
    view.rerender(<FossilRecordView />);
    fireEvent.click(screen.getByTestId('specimen-tab-reveals'));
    const href = `/species/${slug}?fromMa=${ma}&fromRegion=${region}&section=${section}`;
    expect.soft(screen.getByTestId('back-to-story-link').getAttribute('href')).toBe(href);
    expect(screen.getByTestId(`specimen-story-link-${slug}`).getAttribute('href')).toBe(href);
  });

  it('honors an explicit specimen over a conflicting filter and map context', () => {
    query = 'ma=70&region=western-north-america&species=tyrannosaurus-rex&specimen=pvsj-512&locale=es';
    render(<FossilRecordView />);
    expect(screen.getByTestId('back-to-story-link').getAttribute('href')).toBe(
      '/species/eoraptor-lunensis?fromMa=230&fromRegion=ischigualasto-basin&section=pvsj-512-window-into-the-dawn&locale=es'
    );
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=230&region=ischigualasto-basin&locale=es'
    );
    expect(screen.getByTestId<HTMLSelectElement>('fossil-filter').value).toBe('');
    const chooser = screen.getByTestId<HTMLSelectElement>('specimen-chooser');
    expect(chooser.value).toBe('pvsj-512');
    expect(Array.from(chooser.options, (option) => option.value)).toContain('usnm-555000');
    expect(screen.queryByTestId('specimen-dir-usnm-555000')).toBeNull();
  });

  it.each(['', 'specimen=stale'])('opens the full directory without selecting a record for %s', (search) => {
    query = search;
    render(<FossilRecordView />);
    expect(screen.queryByTestId('specimen-detail-sheet')).toBeNull();
    expect(screen.queryByTestId('specimen-chooser')).toBeNull();
    for (const record of CONTENT_REGISTRY.specimens) {
      const link = screen.getByTestId(`specimen-dir-${record.id}`);
      expect(link.textContent).toContain(record.catalogNumber);
      expect(new URL(link.getAttribute('href')!, window.location.href).searchParams.get('specimen')).toBe(record.id);
    }
  });

  it.each(CONTENT_REGISTRY.specimens)('opens $id directly with the correct evidence', (record) => {
    query = `specimen=${record.id}`;
    render(<FossilRecordView />);
    expect(screen.getByTestId('specimen-detail-sheet').querySelector('h2')?.textContent).toContain(record.catalogNumber);
    expect(screen.getByTestId('specimen-tabpanel-found').textContent).toContain(record.preservedMaterial.en);
    if (presentation.locationFor(record).kind !== 'reference') {
      expect(screen.getByTestId('fossil-record-caveat').textContent).toContain('See Locality & Sources');
      expect(screen.queryByTestId('fossil-map-canvas')).toBeNull();
    }
  });

  it('shows an empty directory without selecting a record or creating a map', () => {
    query = '';
    render(<FossilRecordView registry={{ ...CONTENT_REGISTRY, specimens: [] }} />);
    expect(screen.getByText('No specimens in this selection.')).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByTestId('fossil-map-canvas')).toBeNull();
  });

  it('starts a different specimen on its own preserved material', () => {
    const view = render(<FossilRecordView />);
    fireEvent.click(screen.getByTestId('specimen-tab-sources'));
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-sources');
    query = 'specimen=fmnh-pr-2081';
    view.rerender(<FossilRecordView />);
    expect(screen.getByRole('tabpanel').id).toBe('specimen-tabpanel-found');
    expect(screen.getByRole('tabpanel').textContent).toContain(getSpecimenById('fmnh-pr-2081')!.preservedMaterial.en);
  });

  it('returns to the filtered directory from the empty chooser option', () => {
    render(<FossilRecordView />);
    fireEvent.change(screen.getByTestId('specimen-chooser'), { target: { value: '' } });
    expect(replaceMock).toHaveBeenCalledWith(
      '/fossil-record?fromMa=70&fromRegion=western-north-america&species=tyrannosaurus-rex',
      { scroll: false }
    );
  });

  it('renders URL-synced specimen detail, species filter and return links', () => {
    render(<FossilRecordView />);

    expect(screen.getByRole('heading', { level: 2, name: /USNM PAL 555000/ })).toBeTruthy();

    // Return-context URLs
    expect(screen.getByTestId('back-to-story-link').getAttribute('href')).toBe(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america&section=three-fossils-windows-into-life'
    );
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=70&region=western-north-america'
    );

    fireEvent.change(screen.getByTestId('fossil-filter'), { target: { value: '' } });
    expect(replaceMock).toHaveBeenCalledWith(
      '/fossil-record?fromMa=70&fromRegion=western-north-america',
      { scroll: false }
    );
  });

  it('keeps records available when the filtered map has no approved points', () => {
    query = 'species=tyrannosaurus-rex';
    render(<FossilRecordView />);
    fireEvent.click(screen.getByTestId('fossil-browse-map'));
    expect(screen.getByTestId('fossil-record-caveat').textContent).toContain('No map points');
    expect(screen.queryByTestId('fossil-map-canvas')).toBeNull();
    expect(screen.getByTestId('specimen-dir-usnm-555000')).toBeTruthy();
  });

  it('offers geology only on request when browsing filtered locations', async () => {
    query = 'species=eoraptor-lunensis';
    render(<FossilRecordView />);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByTestId('specimen-dir-usnm-555000')).toBeNull();
    expect(screen.getByTestId('specimen-dir-pvsj-512')).toBeTruthy();
    fireEvent.click(screen.getByTestId('fossil-browse-map'));
    const geology = await screen.findByTestId('toggle-macrostrat-btn');
    expect(geology.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(geology);
    expect(geology.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(geology);
    expect(geology.getAttribute('aria-pressed')).toBe('false');
  });
});
