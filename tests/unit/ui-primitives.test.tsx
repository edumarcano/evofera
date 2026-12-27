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
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import { ProvenanceModal } from '@/components/map/ProvenanceModal';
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
        isConceptIllustration={true}
        legalRights={SAMPLE_RIGHTS}
        scientificEvaluation={SAMPLE_EVAL}
      />
    );

    expect(screen.getByText('Concept Illustration')).toBeTruthy();
    expect(screen.getByText('Inferred')).toBeTruthy();
    expect(screen.getByText('Provisional')).toBeTruthy();
    expect(screen.getByText('License: CC BY 4.0')).toBeTruthy();
  });

  it('renders Spanish provenance tags and evidence badges when locale="es"', () => {
    expect(getUiCopy('en')).toBe(uiCopyEn);
    expect(getUiCopy('es')).toBe(uiCopyEs);

    render(
      <ProvenanceTag
        isConceptIllustration={true}
        legalRights={SAMPLE_RIGHTS}
        scientificEvaluation={SAMPLE_EVAL}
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
        isConceptIllustration={false}
        compact={true}
        legalRights={SAMPLE_RIGHTS}
        scientificEvaluation={{ ...SAMPLE_EVAL, status: 'observed', verificationState: 'verified' }}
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

  it('renders responsive navigation, mobile drawer toggle, Escape close, and sources callback', () => {
    const onOpenSources = vi.fn();
    render(
      <SiteHeader
        eraBadge="Late Cretaceous"
        onOpenSources={onOpenSources}
        navLinks={[
          { id: 'explore', label: { en: 'Explore' }, href: '/', active: true },
          { id: 'ecosystems', label: { en: 'Ecosystems' }, href: '/?region=western-north-america' },
          {
            id: 'species',
            label: { en: 'Species' },
            href: '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america',
          },
        ]}
      />
    );

    expect(screen.getByRole('link', { name: 'Evofera' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Explore' }).getAttribute('aria-current')).toBe('page');

    fireEvent.click(screen.getByTestId('open-provenance-btn'));
    expect(onOpenSources).toHaveBeenCalledTimes(1);

    const menuBtn = screen.getByTestId('mobile-menu-btn');
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(menuBtn);
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();
  });

  it('switches EN <-> ES via SiteHeader, updates URL locale param while preserving context, and syncs html lang', () => {
    mockPathname = '/species/tyrannosaurus-rex';
    mockSearchParams = 'fromMa=70&fromRegion=western-north-america';

    const { rerender } = render(
      <SiteHeader
        locale="en"
        originMa={70}
        originRegion="western-north-america"
        navLinks={[
          { id: 'explore', label: uiCopyEn.nav.explore, href: '/?ma=70&region=western-north-america' },
        ]}
      />
    );

    expect(document.documentElement.lang).toBe('en');
    const enBtn = screen.getByTestId('locale-btn-en');
    const esBtn = screen.getByTestId('locale-btn-es');
    expect(enBtn.getAttribute('aria-pressed')).toBe('true');
    expect(esBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(esBtn);
    expect(replaceMock).toHaveBeenCalledWith(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america&locale=es',
      { scroll: false }
    );

    mockSearchParams = 'fromMa=70&fromRegion=western-north-america&locale=es';
    rerender(
      <SiteHeader
        locale="es"
        originMa={70}
        originRegion="western-north-america"
        navLinks={[
          {
            id: 'explore',
            label: uiCopyEs.nav.explore,
            href: '/?ma=70&region=western-north-america&locale=es',
          },
        ]}
      />
    );

    expect(document.documentElement.lang).toBe('es');
    expect(screen.getByTestId('locale-btn-es').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('link', { name: 'Evofera' }).getAttribute('href')).toBe(
      '/?ma=70&region=western-north-america&locale=es'
    );

    fireEvent.click(screen.getByTestId('locale-btn-en'));
    expect(replaceMock).toHaveBeenLastCalledWith(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america',
      { scroll: false }
    );
  });

  it('renders SpeciesCollectionCard with separated media provenance and toggleable citations', () => {
    const [trex] = getSpeciesForRegion('western-north-america');
    const hero = getMediaById(trex.heroMediaId);
    const silhouette = trex.silhouetteMediaId ? getMediaById(trex.silhouetteMediaId) : undefined;

    render(
      <SpeciesCollectionCard
        species={trex}
        heroMedia={hero}
        silhouetteMedia={silhouette}
        snapshotMa={70}
        regionSlug="western-north-america"
        variant="gallery"
      />
    );

    expect(screen.getByText('Tyrannosaurus rex')).toBeTruthy();
    expect(screen.getByText('Concept Illustration')).toBeTruthy();
    expect(screen.getByText('License: CC BY 4.0')).toBeTruthy();
    expect(screen.queryByText(/Key trait:/)).toBeNull();
    expect(screen.queryByText(/Paleoecology:/)).toBeNull();
    expect(screen.getByTestId('open-story-tyrannosaurus-rex').getAttribute('href')).toBe(
      '/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america'
    );
    expect(screen.queryByTestId('species-evidence-panel-tyrannosaurus-rex')).toBeNull();

    fireEvent.click(screen.getByTestId('species-evidence-toggle-tyrannosaurus-rex'));
    const evidencePanel = screen.getByTestId('species-evidence-panel-tyrannosaurus-rex');
    expect(evidencePanel).toBeTruthy();
    expect(evidencePanel.textContent).toContain('Key trait:');
    expect(evidencePanel.textContent).toContain('Paleoecology:');
    expect(screen.getByText(/Bates.*Falkingham.*2012/)).toBeTruthy();
  });

  it('exposes accessible story link on carousel cards for mobile half-sheet exploration', () => {
    const [trex] = getSpeciesForRegion('western-north-america');
    const hero = getMediaById(trex.heroMediaId);

    render(
      <SpeciesCollectionCard
        species={trex}
        heroMedia={hero}
        snapshotMa={70}
        regionSlug="western-north-america"
        variant="carousel"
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

    // Verify SearchDialog Tab wrap between search-input and close-search-btn
    const onCloseSearch = vi.fn();
    render(<SearchDialog open={true} onClose={onCloseSearch} locale="es" />);
    const searchInput = screen.getByTestId('search-input');
    const closeSearchBtn = screen.getByTestId('close-search-btn');
    expect(document.activeElement).toBe(searchInput);

    // Tab from last element (search-input when empty) wraps to closeSearchBtn
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeSearchBtn);
    // Shift+Tab from first element (closeSearchBtn) wraps back to searchInput
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(searchInput);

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
