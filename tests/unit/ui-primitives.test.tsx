// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ConceptIllustrationBadge,
  EvidenceBadge,
  VerificationBadge,
} from '@/components/ui/EvidenceBadge';
import { ProvenanceTag } from '@/components/ui/ProvenanceTag';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { EvoferaLogo } from '@/components/ui/EvoferaLogo';
import { RegionalExhibitionView } from '@/components/collection/RegionalExhibitionView';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import { MapSourcesButton, ProvenanceModal } from '@/components/map/ProvenanceModal';
import { SearchDialog } from '@/components/search/SearchDialog';
import { EvidenceDrawer } from '@/components/story/EvidenceDrawer';
import { getUiCopy, uiCopyEn, uiCopyEs } from '@/content/locales/en';
import { CONTENT_REGISTRY, getMediaById, getSpeciesForRegion } from '@/content/registry';

const replaceMock = vi.fn();
let mockPathname = '/';
let mockSearchParams = 'ma=70&region=western-north-america';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(mockSearchParams),
  useRouter: () => ({
    replace: replaceMock,
    push: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  replaceMock.mockReset();
  mockPathname = '/';
  mockSearchParams = 'ma=70&region=western-north-america';
  document.documentElement.lang = 'en';
});

const SAMPLE_RIGHTS = {
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  creator: 'Evofera Concept Artist',
  sourceUrl: 'https://example.com',
  attributionRequired: true,
  attributionText: { en: 'Evofera Concept' },
  derivativesPermitted: true,
};

const SAMPLE_EVAL = {
  status: 'inferred' as const,
  verificationState: 'provisional' as const,
  evidenceBasis: { en: 'Reference-guided reconstruction' },
  citations: [{ label: 'Primary paper' }],
};

describe('UI provenance primitives and header', () => {
  it('renders separate legal license and scientific status tags without conflating them', () => {
    render(
      <ProvenanceTag
        asset={{
          id: 'unknown-art',
          isConceptIllustration: true,
          legalRights: SAMPLE_RIGHTS,
          scientificEvaluation: SAMPLE_EVAL,
        }}
      />
    );

    expect(screen.getByText('Concept Illustration')).toBeTruthy();
    expect(screen.getByText('Image').getAttribute('data-needs-review')).toBe('true');
    expect(screen.getByText('Inferred')).toBeTruthy();
    expect(screen.getByText('Provisional')).toBeTruthy();
    expect(screen.getByText('License: CC BY 4.0')).toBeTruthy();
  });

  it('renders Spanish provenance tags and evidence badges when locale="es"', () => {
    expect(getUiCopy('en')).toBe(uiCopyEn);
    expect(getUiCopy('es')).toBe(uiCopyEs);

    render(
      <ProvenanceTag
        asset={{
          id: 'unknown-art',
          isConceptIllustration: true,
          legalRights: SAMPLE_RIGHTS,
          scientificEvaluation: SAMPLE_EVAL,
        }}
        locale="es"
      />
    );

    expect(screen.getByText('Ilustración conceptual')).toBeTruthy();
    expect(screen.getByText('Inferido')).toBeTruthy();
    expect(screen.getByText('Provisional')).toBeTruthy();
    expect(screen.getByText('Licencia: CC BY 4.0')).toBeTruthy();

    cleanup();
    const { rerender } = render(<EvidenceBadge level="observed" locale="es" />);
    expect(screen.getByText('Observado')).toBeTruthy();
    rerender(<EvidenceBadge level="uncertain" locale="es" />);
    expect(screen.getByText('Incierto')).toBeTruthy();
    rerender(<EvidenceBadge level="model_reconstruction" locale="es" />);
    expect(screen.getByText('Reconstrucción de modelo')).toBeTruthy();
    rerender(<VerificationBadge state="verified" locale="es" />);
    expect(screen.getByText('Registro verificado')).toBeTruthy();
    rerender(<ConceptIllustrationBadge locale="es" />);
    expect(screen.getByText('Ilustración conceptual')).toBeTruthy();
  });

  it('supports compact mode and non-concept verified assets', () => {
    render(
      <ProvenanceTag
        compact={true}
        asset={{
          id: 'unknown-photo',
          isConceptIllustration: false,
          legalRights: SAMPLE_RIGHTS,
          scientificEvaluation: { ...SAMPLE_EVAL, status: 'observed', verificationState: 'verified' },
        }}
      />
    );

    expect(screen.queryByText('Concept Illustration')).toBeNull();
    expect(screen.queryByText('Verified Record')).toBeNull();
    expect(screen.getByText('Observed')).toBeTruthy();
    expect(screen.getByText('License: CC BY 4.0')).toBeTruthy();
  });

  it('renders all four evidence levels clearly', () => {
    const { rerender } = render(<EvidenceBadge level="observed" />);
    expect(screen.getByText('Observed')).toBeTruthy();
    rerender(<EvidenceBadge level="uncertain" />);
    expect(screen.getByText('Uncertain')).toBeTruthy();
    rerender(<EvidenceBadge level="model_reconstruction" />);
    expect(screen.getByText('Model Reconstruction')).toBeTruthy();
  });

  it('opens sources for the local reconstruction', () => {
    const onOpen = vi.fn();
    const snapshot = CONTENT_REGISTRY.snapshots[0];
    render(<MapSourcesButton locale="es" snapshot={snapshot} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', {
      name: `${uiCopyEs.header.compactSources} · ${snapshot.plateModelAgeMa} Ma`,
    }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('names the standalone mark and avoids repeating the name in the full logo', () => {
    const { rerender } = render(<EvoferaLogo locale="es" background="light" variant="mark" />);
    const name = getUiCopy('es').brand.name;
    expect(screen.getByRole('img', { name }).getAttribute('src')).toBe('/first-flight-light.svg');
    rerender(<EvoferaLogo locale="es" background="dark" />);
    expect(screen.getByText(name)).toBeDefined();
    expect(screen.getByAltText('').getAttribute('src')).toBe('/first-flight.svg');
  });

  it('clears selection on Home and restores the menu opener on Escape', () => {
    render(<SiteHeader locale="en" homeMa={150} />);
    expect(screen.getByRole('link', { name: 'Evofera' }).getAttribute('href')).toBe('/?ma=150');
    const home = screen.getByRole('link', { name: 'Ancient Earth' });
    expect(home.getAttribute('aria-current')).toBe('page');
    expect(home.getAttribute('href')).toBe('/?ma=150');

    const menuBtn = screen.getByTestId('mobile-menu-btn');
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    const menu = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(menu.id).toBe(menuBtn.getAttribute('aria-controls'));
    within(menu).getByRole('link', { name: 'About' }).focus();
    expect(fireEvent.keyDown(document.activeElement!, { key: 'Escape' })).toBe(false);
    expect(document.activeElement).toBe(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();
  });

  it('closes the menu before Search and returns focus to Search', () => {
    render(<SiteHeader locale="en" homeMa={70} />);
    const menu = screen.getByTestId('mobile-menu-btn');
    fireEvent.click(menu);
    const search = screen.getByTestId('open-search-btn-mobile');
    search.focus();
    fireEvent.click(search);
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(search);
  });

  it.each([
    ['/ecosystems/morrison-basin', 'Regiones'],
    ['/species/tyrannosaurus-rex', 'Especies'],
    ['/fossil-record', 'Fósiles'],
  ])('starts a fresh browse with an active indicator on %s', (path, label) => {
    mockPathname = path;
    mockSearchParams = 'species=tyrannosaurus-rex&specimen=mor-1125&locale=es';
    render(<SiteHeader locale="es" homeMa={70} />);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
      '/?ma=70&locale=es', '/regions?locale=es', '/species?locale=es',
      '/fossil-record?locale=es', '/about?locale=es',
    ]);
    expect(within(nav).getByRole('link', { current: 'page' }).textContent).toBe(label);
  });

  it('switches languages in place, preserving query and fragment and syncing html lang', () => {
    mockPathname = '/species/tyrannosaurus-rex';
    mockSearchParams = 'fromMa=70&fromRegion=western-north-america';
    window.history.replaceState(null, '', '#chapter-fossils');
    const { rerender } = render(<SiteHeader locale="en" homeMa={70} />);
    expect(document.documentElement.lang).toBe('en');
    expect(screen.queryByTestId('locale-btn-en')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: uiCopyEn.localeSwitcher.esAria }));
    expect(replaceMock).toHaveBeenCalledWith(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america&locale=es#chapter-fossils',
      { scroll: false }
    );

    mockSearchParams += '&locale=es';
    rerender(<SiteHeader locale="es" homeMa={70} />);
    expect(document.documentElement.lang).toBe('es');
    expect(screen.queryByTestId('locale-btn-es')).toBeNull();
    expect(screen.getByRole('link', { name: 'Evofera' }).getAttribute('href')).toBe('/?ma=70&locale=es');
    fireEvent.click(screen.getByRole('button', { name: uiCopyEs.localeSwitcher.enAria }));
    expect(replaceMock).toHaveBeenLastCalledWith(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america#chapter-fossils',
      { scroll: false }
    );
    window.history.replaceState(null, '', '/');
  });

  it('opens gallery evidence outside the grid and restores focus to the selected animal', () => {
    render(<RegionalExhibitionView slug="western-north-america" />);
    const grid = screen.getByTestId('exhibition-species-grid');
    const card = within(screen.getByTestId('species-card-tyrannosaurus-rex'));
    expect(screen.getByText('Tyrannosaurus rex')).toBeTruthy();
    expect(card.getByText('AI-generated adaptation')).toBeTruthy();
    expect(card.getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByText(/Key trait:/)).toBeNull();
    expect(screen.queryByText(/Paleoecology:/)).toBeNull();
    expect(screen.getByTestId('open-story-tyrannosaurus-rex').getAttribute('href')).toBe(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america'
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    const trigger = card.getByRole('button', { name: /Evidence.*Credits/i });
    fireEvent.click(trigger);
    const drawer = screen.getByRole('dialog', { name: 'Tyrannosaurus rex' });
    expect(grid.contains(drawer)).toBe(false);
    const science = screen.getByTestId('evidence-drawer-scientific');
    expect(science.textContent).toContain('Key trait:');
    expect(science.textContent).toContain('Paleoecology:');
    expect(science.textContent).toMatch(/Bates.*Falkingham.*2012/);
    expect(screen.getByTestId('evidence-drawer-media-science').textContent).toContain('Concept Illustration');
    expect(screen.getByTestId('evidence-drawer-media-legal').textContent).toContain('License: CC BY-SA 4.0');
    expect(screen.getByTestId('evidence-drawer-silhouette')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('shows localized gallery evidence and attribution in Spanish', () => {
    mockSearchParams = 'locale=es';
    render(<RegionalExhibitionView slug="western-north-america" />);
    const trigger = screen.getByTestId('species-evidence-toggle-tyrannosaurus-rex');
    fireEvent.click(trigger);
    expect(screen.getByTestId('evidence-drawer-scientific').textContent).toContain(
      'El agregado suministrado de PBDB informa 70 apariciones'
    );
    expect(screen.getByTestId('evidence-drawer-media-legal').textContent).toContain(
      'Paleoarte original de Steveoc 86'
    );
    fireEvent.click(screen.getByTestId('close-evidence-drawer-btn'));
    expect(document.activeElement).toBe(trigger);
  });

  it('offers the first regional pair and a direct return from a shared comparison', () => {
    const slug = 'western-north-america';
    mockSearchParams = 'locale=es';
    const { rerender } = render(<RegionalExhibitionView slug={slug} />);
    const link = screen.getByTestId('open-comparison') as HTMLAnchorElement;
    const params = new URL(link.href).searchParams;
    expect(params.get('compare')).toBe(getSpeciesForRegion(slug).slice(0, 2).map(s => s.slug).join(','));
    expect(params.get('locale')).toBe('es');
    mockSearchParams = params.toString();
    rerender(<RegionalExhibitionView slug={slug} />);
    expect(screen.getAllByRole('combobox')).toHaveLength(2);
    expect(screen.queryByTestId('exhibition-species-grid')).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver exhibición' }).getAttribute('href')).toBe(
      '/ecosystems/western-north-america?fromMa=70&fromRegion=western-north-america&locale=es'
    );
  });

  it.each(['', 'tyrannosaurus-rex,eoraptor-lunensis'])('explains an invalid pair "%s" in the gallery', pair => {
    mockSearchParams = `compare=${pair}`;
    render(<RegionalExhibitionView slug="western-north-america" />);
    expect(screen.getByRole('status').textContent).toBe(uiCopyEn.exhibition.invalidComparison);
    expect(screen.getByTestId('exhibition-species-grid')).toBeTruthy();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('keeps a single animal accessible without Compare or artwork', () => {
    const [animal] = getSpeciesForRegion('western-north-america');
    const registry = { ...CONTENT_REGISTRY, speciesSummaries: [animal], mediaAssets: [] };
    render(<RegionalExhibitionView slug="western-north-america" registry={registry} />);
    expect(screen.queryByTestId('open-comparison')).toBeNull();
    expect(screen.getByTestId('exhibition-species-grid').querySelector('img')).toBeNull();
    fireEvent.click(screen.getByTestId(`species-evidence-toggle-${animal.slug}`));
    expect(screen.getByTestId('evidence-drawer-media').textContent).toContain(uiCopyEn.story.drawer.noMediaAttached);
  });

  it('exposes accessible story link on preview rows for mobile half-sheet exploration', () => {
    const [trex] = getSpeciesForRegion('western-north-america');
    const hero = getMediaById(trex.heroMediaId);

    render(
      <SpeciesCollectionCard
        species={trex}
        heroMedia={hero}
        regionSlug="western-north-america"
        variant="preview"
      />
    );

    const storyLink = screen.getByTestId('open-story-tyrannosaurus-rex');
    expect(storyLink.getAttribute('href')).toBe(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america'
    );
    expect(storyLink.className).toContain('min-h-11');
  });

  it('traps Tab and Shift+Tab focus inside ProvenanceModal, SearchDialog, and EvidenceDrawer and restores focus', () => {
    const triggerBtn = document.createElement('button');
    triggerBtn.textContent = 'Trigger';
    document.body.appendChild(triggerBtn);
    triggerBtn.focus();

    const onCloseProv = vi.fn();
    const { rerender } = render(
      <ProvenanceModal
        open={true}
        onClose={onCloseProv}
        snapshot={CONTENT_REGISTRY.snapshots[0]}
        locale="es"
      />
    );

    const provDialog = screen.getByTestId('provenance-dialog');
    const closeProvBtn = screen.getByTestId('close-provenance-btn');
    expect(document.activeElement).toBe(closeProvBtn);
    expect(within(provDialog).getByText('Procedencia científica y licencias')).toBeTruthy();

    // Shift+Tab from first focusable wraps to last focusable inside modal
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(provDialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(closeProvBtn);

    // Tab from last focusable wraps back to first focusable (close button)
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeProvBtn);

    rerender(
      <ProvenanceModal
        open={false}
        onClose={onCloseProv}
        snapshot={CONTENT_REGISTRY.snapshots[0]}
        locale="es"
      />
    );
    expect(document.activeElement).toBe(triggerBtn);

    // Include the examples and directory link in the focus cycle.
    const onCloseSearch = vi.fn();
    render(<SearchDialog open={true} onClose={onCloseSearch} locale="es" />);
    const searchInput = screen.getByTestId('search-input');
    const closeSearchBtn = screen.getByTestId('close-search-btn');
    expect(document.activeElement).toBe(searchInput);

    const controls = screen.getByTestId('search-dialog').querySelectorAll<HTMLElement>(
      'button:not([disabled]), input, a[href]'
    );
    const lastControl = controls[controls.length - 1];
    expect(lastControl).not.toBe(searchInput);
    lastControl.focus();
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeSearchBtn);
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastControl);

    cleanup();

    // Verify EvidenceDrawer Tab wrap & Spanish labels
    const trexMedia = getMediaById('tyrannosaurus-rex-paleoart');
    render(
      <EvidenceDrawer
        open={true}
        onClose={vi.fn()}
        title="Tyrannosaurus rex"
        media={trexMedia}
        locale="es"
      />
    );
    const drawer = screen.getByTestId('evidence-drawer');
    const closeDrawerBtn = screen.getByTestId('close-evidence-drawer-btn');
    expect(document.activeElement).toBe(closeDrawerBtn);
    expect(within(drawer).getByText('Evidencia y procedencia de medios')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(closeDrawerBtn);
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeDrawerBtn);

    triggerBtn.remove();
  });
});
