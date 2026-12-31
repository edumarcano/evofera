// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mediaOrigin } from '@/content/media-origin';
import { CONTENT_REGISTRY } from '@/content/registry';
import { searchAtlasContent } from '@/lib/search/atlas-search';
import { TimelineBar } from '@/components/map/TimelineBar';
import { SearchDialog } from '@/components/search/SearchDialog';
import { AboutDirectoryView } from '@/components/about/AboutDirectoryView';
import { SpeciesCollectionCard } from '@/components/collection/SpeciesCollectionCard';
import type { SpeciesCollectionSummary } from '@/lib/schemas/science';

let mockSearchParamsValue = 'ma=150&region=morrison-basin';

vi.mock('next/navigation', () => ({
  usePathname: () => '/about',
  useSearchParams: () => new URLSearchParams(mockSearchParamsValue),
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  mockSearchParamsValue = 'ma=150&region=morrison-basin';
});

describe('Atlas Search index & SearchDialog', () => {
  it('filters across epochs, regions, species, and specimens without discovery bookmarks', () => {
    expect(searchAtlasContent('').totalCount).toBe(0);

    const sueResults = searchAtlasContent('Sue');
    expect(sueResults.specimens.some((item) => item.id === 'fmnh-pr-2081')).toBe(true);
    expect(sueResults.specimens.find((item) => item.id === 'fmnh-pr-2081')?.href).toBe(
      '/fossil-record?fromMa=70&fromRegion=western-north-america&species=tyrannosaurus-rex&specimen=fmnh-pr-2081'
    );

    const sueEs = searchAtlasContent('FMNH PR 2081', { locale: 'es' }).specimens[0];
    expect(sueEs.subtitle).not.toMatch(/Unverified|centroid/i);
    expect(sueEs.subtitle).not.toBe(sueResults.specimens[0].subtitle);
    expect(sueEs.href).toContain('locale=es');

    const stegoResults = searchAtlasContent('Stegosaurus');
    expect(stegoResults.species.some((item) => item.id === 'stegosaurus-stenops')).toBe(true);
    expect(stegoResults.specimens.some((item) => item.id === 'usnm-4934')).toBe(true);

    const triassicResults = searchAtlasContent('230');
    expect(triassicResults.epochs.some((item) => item.id === 'late-triassic-230ma')).toBe(true);

    // Cross-language search matches both EN and ES fields while keeping active locale href
    const esCrossMatch = searchAtlasContent('Late Cretaceous', { locale: 'es' });
    expect(esCrossMatch.epochs.some((item) => item.id === 'maastrichtian-70ma')).toBe(true);
    expect(esCrossMatch.epochs.find((item) => item.id === 'maastrichtian-70ma')?.href).toBe(
      '/?ma=70&locale=es'
    );

    const dietEsMatch = searchAtlasContent('Carnívoro', { locale: 'es' });
    expect(dietEsMatch.species.some((item) => item.id === 'tyrannosaurus-rex')).toBe(true);
  });

  it('matches and renders unknown dietCategory cleanly in EN and ES', () => {
    const unknownSpecies: SpeciesCollectionSummary = {
      slug: 'test-unknown-taxon',
      binomialName: 'Testodon enigmaticus',
      cladeLabel: { en: 'Dinosauria', es: 'Dinosauria' },
      dietCategory: 'unknown',
      ageRangeMa: [70, 68],
      regionSlugs: ['western-north-america'],
      hook: { en: 'Fragmentary taxon with uncertain diet.' },
      distinguishingFeature: { en: 'Diagnostic jaw fragment.' },
      ecologicalSummary: { en: 'Late Cretaceous floodplain.' },
      scientificEvaluation: {
        status: 'uncertain',
        verificationState: 'provisional',
        evidenceBasis: { en: 'Insufficient craniodental material.' },
        citations: [{ label: 'PBDB' }],
      },
    };
    const testRegistry = {
      ...CONTENT_REGISTRY,
      speciesSummaries: [...CONTENT_REGISTRY.speciesSummaries, unknownSpecies],
    };

    const enMatch = searchAtlasContent('unknown', { locale: 'en', registry: testRegistry });
    expect(enMatch.species.some((item) => item.id === 'test-unknown-taxon')).toBe(true);

    const esMatch = searchAtlasContent('Desconocido', { locale: 'es', registry: testRegistry });
    expect(esMatch.species.some((item) => item.id === 'test-unknown-taxon')).toBe(true);

    const { rerender } = render(
      <SpeciesCollectionCard species={unknownSpecies} locale="en" />
    );
    expect(screen.getByTestId('species-card-test-unknown-taxon').textContent).toContain('Unknown');

    rerender(<SpeciesCollectionCard species={unknownSpecies} locale="es" />);
    expect(screen.getByTestId('species-card-test-unknown-taxon').textContent).toContain(
      'Desconocido'
    );
  });

  it('opens SearchDialog, filters live, clears input, and closes on Escape', () => {
    const onClose = vi.fn();
    render(<SearchDialog open={true} onClose={onClose} />);

    const dialog = screen.getByTestId('search-dialog');
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    const input = screen.getByTestId('search-input') as HTMLInputElement;
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'Morrison' } });
    const exhibition = within(dialog).getByTestId('search-result-regions-morrison-basin');
    expect(dialog.querySelector('[data-testid^="search-result-"]')).toBe(exhibition);
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('clear-search-btn'));
    expect(input.value).toBe('');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('TimelineBar', () => {
  it('renders epochs in chronological order (230 Ma -> 150 Ma -> 70 Ma) and triggers epoch switch', () => {
    const onSelectEpoch = vi.fn();
    render(
      <TimelineBar
        snapshots={CONTENT_REGISTRY.snapshots}
        activeMa={70}
        onSelectEpoch={onSelectEpoch}
      />
    );

    const nav = screen.getByTestId('timeline-bar');
    const buttons = within(nav).getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('data-testid'))).toEqual([
      'timeline-epoch-230',
      'timeline-epoch-150',
      'timeline-epoch-70',
    ]);
    expect(screen.getByTestId('timeline-epoch-70').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByTestId('timeline-epoch-150'));
    expect(onSelectEpoch).toHaveBeenCalledWith(150);
  });
});

describe('AboutDirectoryView', () => {
  it('documents all PALEOMAP snapshots, media provenance records, and specimen repositories from the registry', () => {
    render(<AboutDirectoryView />);

    expect(screen.getByTestId('about-provenance-directory')).toBeTruthy();
    expect(screen.getByTestId('about-snapshots-section').textContent).toContain(
      `(${CONTENT_REGISTRY.snapshots.length})`
    );
    expect(screen.getByTestId('about-media-section').textContent).toContain(
      `(${CONTENT_REGISTRY.mediaAssets.length})`
    );
    expect(screen.getByTestId('about-specimens-section').textContent).toContain(
      `(${CONTENT_REGISTRY.specimens.length})`
    );
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=150&region=morrison-basin'
    );
  });

  it('renders localized Spanish DatasetLicenseRecord titles and media attributionText when ?locale=es', () => {
    mockSearchParamsValue = 'ma=70&region=western-north-america&locale=es';
    render(<AboutDirectoryView />);

    const snapshotsSection = screen.getByTestId('about-snapshots-section').textContent ?? '';
    expect(snapshotsSection).toContain('Modelos Paleodigitales de Elevación PALEOMAP (Mapa 17');
    expect(snapshotsSection).toContain('Verificación de referencia del Maastrichtiense en Paleobiology Database (PBDB)');
    expect(snapshotsSection).not.toContain('[object Object]');

    const mediaSection = screen.getByTestId('about-media-section').textContent ?? '';
    expect(mediaSection).toContain('Paleoarte original de Steveoc 86');
    const media = within(screen.getByTestId('about-media-section'));
    for (const asset of CONTENT_REGISTRY.mediaAssets) {
      const credit = document.getElementById('media-' + asset.id)!;
      expect(within(credit).getByText(mediaOrigin(asset).label.es)).toBeTruthy();
    }
    const ankylosaurus = media.getByText(/Paleoarte original de Emily Willoughby/).closest('article')!;
    expect(ankylosaurus.textContent).toContain('WebP');
    expect(ankylosaurus.textContent).toContain('generada con IA');
    expect(mediaSection).toContain('FunkMonk revisó la cabeza y la coraza.');
    expect(mediaSection).not.toContain('[object Object]');
  });
});

it.each(['ma=70&region=western-north-america', 'fromMa=230&locale=es'])(
  'links About to all species and resolves Allosaurus search results from %s',
  (query) => {
    mockSearchParamsValue = query;
    const { container } = render(<AboutDirectoryView />);
    const es = query.includes('locale=es');
    expect(container.querySelector('header a[href^="/species"]')?.getAttribute('href')).toBe(
      es ? '/species?locale=es' : '/species'
    );
    fireEvent.click(screen.getByTestId('open-search-btn'));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Allosaurus' } });
    expect(screen.getByRole('dialog').querySelector('a[href^="/species/"]')?.getAttribute('href')).toBe(
      '/species/allosaurus-fragilis?fromMa=150&fromRegion=morrison-basin' +
        (es ? '&locale=es' : '')
    );
  }
);
