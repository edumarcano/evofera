// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTENT_REGISTRY, getSpecimenById, getSpeciesBySlug } from '@/content/registry';
import {
  findColocatedSpecimens,
  specimensToGeoJson,
} from '@/components/fossil/specimen-geo';
import { SpecimenDetailTabs } from '@/components/fossil/SpecimenDetailTabs';
import { FossilRecordView } from '@/components/fossil/FossilRecordView';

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
  query = initialQuery;
  replaceMock.mockReset();
});

describe('Fossil specimen GeoJSON and co-location helpers', () => {
  it('converts verified specimens into GeoJSON Point features with precision metadata', () => {
    const geojson = specimensToGeoJson(CONTENT_REGISTRY.specimens);
    expect(geojson.type).toBe('FeatureCollection');
    const mappedSpecimens = CONTENT_REGISTRY.specimens.filter(
      (s) => s.localityPrecision !== 'unmapped' && Boolean(s.coordinatesLonLat)
    );
    expect(geojson.features).toHaveLength(mappedSpecimens.length);

    const sue = geojson.features.find((f) => f.properties.id === 'fmnh-pr-2081');
    expect(sue?.geometry).toEqual({
      type: 'Point',
      coordinates: [-101.66, 44.98],
    });
    expect(sue?.properties.localityPrecision).toBe('county');
    expect(sue?.properties.catalogNumber).toBe('FMNH PR 2081');
  });

  it('groups co-located county and formation centroid specimens without falsifying coordinates', () => {
    const amnh = getSpecimenById('amnh-5060');
    expect(amnh).toBeDefined();
    const colocated = findColocatedSpecimens(amnh!, CONTENT_REGISTRY.specimens);
    expect([...colocated.map((s) => s.id)].sort()).toEqual(['amnh-5060', 'usnm-2100']);

    const pvsj407 = getSpecimenById('pvsj-407');
    const pvsj512 = getSpecimenById('pvsj-512');
    expect(pvsj407).toBeDefined();
    expect(pvsj512?.coordinatesLonLat).toEqual([-68.905, -31.101]);
    expect(
      findColocatedSpecimens(pvsj407!, CONTENT_REGISTRY.specimens).map((s) => s.id)
    ).toEqual(['pvsj-407']);
  });
});

describe('SpecimenDetailTabs', () => {
  it('supports 4-tab click and ArrowLeft/ArrowRight keyboard navigation with county precision badge', () => {
    const usnm2100 = getSpecimenById('usnm-2100')!;
    const amnh5060 = getSpecimenById('amnh-5060')!;
    const onSelectSpecimen = vi.fn();

    render(
      <SpecimenDetailTabs
        specimen={usnm2100}
        species={getSpeciesBySlug(usnm2100.speciesSlug)}
        colocatedSpecimens={[usnm2100, amnh5060]}
        onSelectSpecimen={onSelectSpecimen}
        originRegion="western-north-america"
      />
    );

    expect(screen.getByTestId('specimen-precision-badge').getAttribute('data-locality-precision')).toBe(
      'county'
    );
    expect(screen.getByText('County Centroid (Exact site withheld)')).toBeTruthy();

    // Co-located switcher allows selecting AMNH 5060 directly
    fireEvent.click(screen.getByTestId('select-colocated-amnh-5060'));
    expect(onSelectSpecimen).toHaveBeenCalledWith('amnh-5060');

    // Tab 1: What was found (panel is focusable via tabIndex=0)
    const foundPanel = screen.getByTestId('specimen-tabpanel-found');
    expect(foundPanel).toBeTruthy();
    expect(foundPanel.getAttribute('tabindex')).toBe('0');

    // ArrowRight -> Tab 2: What was reconstructed (focus moves to newly selected tab)
    const tab1 = screen.getByTestId('specimen-tab-found');
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(screen.getByTestId('specimen-tabpanel-reconstructed')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-reconstructed'));

    // ArrowRight -> Tab 3: What it reveals (with species story link)
    fireEvent.keyDown(screen.getByTestId('specimen-tab-reconstructed'), { key: 'ArrowRight' });
    expect(screen.getByTestId('specimen-tabpanel-reveals')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-reveals'));
    expect(screen.getByTestId('specimen-story-link-triceratops-horridus').getAttribute('href')).toBe(
      '/species/triceratops-horridus?fromMa=70&fromRegion=western-north-america'
    );

    // End -> Tab 4: Locality & Sources
    fireEvent.keyDown(screen.getByTestId('specimen-tab-reveals'), { key: 'End' });
    expect(screen.getByTestId('specimen-tabpanel-sources')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-sources'));
    expect(screen.getByText(/Horner.*Goodwin.*2006/)).toBeTruthy();

    // ArrowLeft -> Tab 3: What it reveals
    fireEvent.keyDown(screen.getByTestId('specimen-tab-sources'), { key: 'ArrowLeft' });
    expect(screen.getByTestId('specimen-tabpanel-reveals')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-reveals'));

    // Home -> Tab 1: What was found
    fireEvent.keyDown(screen.getByTestId('specimen-tab-reveals'), { key: 'Home' });
    expect(screen.getByTestId('specimen-tabpanel-found')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('specimen-tab-found'));
  });
});

describe('FossilRecordView', () => {
  it.each([
    ['eoraptor-lunensis', '230', 'ischigualasto-basin'],
    ['allosaurus-fragilis', '150', 'morrison-basin'],
  ])('updates both story actions after filtering to %s', (slug, ma, region) => {
    const view = render(<FossilRecordView />);
    fireEvent.click(screen.getByTestId(`filter-species-${slug}`));
    query = replaceMock.mock.calls[0][0].split('?')[1];
    view.rerender(<FossilRecordView />);
    fireEvent.click(screen.getByTestId('specimen-tab-reveals'));
    const href = `/species/${slug}?fromMa=${ma}&fromRegion=${region}`;
    expect.soft(screen.getByTestId('back-to-story-link').getAttribute('href')).toBe(href);
    expect(screen.getByTestId(`specimen-story-link-${slug}`).getAttribute('href')).toBe(href);
  });

  it('honors an explicit specimen over a conflicting filter and map context', () => {
    query = 'ma=70&region=western-north-america&species=tyrannosaurus-rex&specimen=pvsj-512&locale=es';
    render(<FossilRecordView />);
    expect(screen.getByTestId('back-to-story-link').getAttribute('href')).toBe(
      '/species/eoraptor-lunensis?fromMa=230&fromRegion=ischigualasto-basin&locale=es'
    );
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=230&region=ischigualasto-basin&locale=es'
    );
    expect(screen.getByTestId('specimen-dir-usnm-555000')).toBeTruthy();
  });

  it('renders URL-synced specimen explorer, Macrostrat toggle, species filter, and return links', async () => {
    render(<FossilRecordView />);

    expect(screen.getByTestId('fossil-record-caveat')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /USNM PAL 555000/ })).toBeTruthy();

    // Return-context URLs
    expect(screen.getByTestId('back-to-story-link').getAttribute('href')).toBe(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america'
    );
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=70&region=western-north-america'
    );

    // Macrostrat toggle button mounts via dynamic FossilRecordMap
    const macrostratBtn = await screen.findByTestId('toggle-macrostrat-btn');
    expect(macrostratBtn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(macrostratBtn);
    expect(macrostratBtn.getAttribute('aria-pressed')).toBe('false');

    // Filter to All Taxa syncs URL cleanly
    fireEvent.click(screen.getByTestId('filter-species-all'));
    expect(replaceMock).toHaveBeenCalledWith(
      '/fossil-record?fromMa=70&fromRegion=western-north-america&specimen=usnm-555000',
      { scroll: false }
    );
  });
});
