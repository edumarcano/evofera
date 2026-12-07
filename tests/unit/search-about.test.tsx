// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONTENT_REGISTRY } from '@/content/registry';
import { searchAtlasContent } from '@/lib/search/atlas-search';
import { TimelineBar } from '@/components/map/TimelineBar';
import { SearchDialog } from '@/components/search/SearchDialog';
import { AboutDirectoryView } from '@/components/about/AboutDirectoryView';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('ma=150&region=morrison-basin'),
}));

afterEach(cleanup);

describe('Atlas Search index & SearchDialog', () => {
  it('filters across epochs, regions, species, and specimens without discovery bookmarks', () => {
    expect(searchAtlasContent('').totalCount).toBe(0);

    const sueResults = searchAtlasContent('Sue');
    expect(sueResults.specimens.some((item) => item.id === 'fmnh-pr-2081')).toBe(true);
    expect(sueResults.specimens.find((item) => item.id === 'fmnh-pr-2081')?.href).toBe(
      '/fossil-record?fromMa=70&fromRegion=western-north-america&species=tyrannosaurus-rex&specimen=fmnh-pr-2081'
    );

    const stegoResults = searchAtlasContent('Stegosaurus');
    expect(stegoResults.species.some((item) => item.id === 'stegosaurus-stenops')).toBe(true);
    expect(stegoResults.specimens.some((item) => item.id === 'usnm-4934')).toBe(true);

    const triassicResults = searchAtlasContent('230');
    expect(triassicResults.epochs.some((item) => item.id === 'late-triassic-230ma')).toBe(true);
  });

  it('opens SearchDialog, filters live, clears input, and closes on Escape', () => {
    const onClose = vi.fn();
    render(<SearchDialog open={true} onClose={onClose} originMa={70} />);

    const dialog = screen.getByTestId('search-dialog');
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    const input = screen.getByTestId('search-input') as HTMLInputElement;
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'Morrison' } });
    expect(within(dialog).getByTestId('search-result-regions-morrison-basin')).toBeTruthy();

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
  it('documents all 3 PALEOMAP snapshots, 10 media provenance records, and 11 specimen repositories', () => {
    render(<AboutDirectoryView />);

    expect(screen.getByTestId('about-provenance-directory')).toBeTruthy();
    expect(screen.getByTestId('about-snapshots-section').textContent).toContain('(3)');
    expect(screen.getByTestId('about-media-section').textContent).toContain('(10)');
    expect(screen.getByTestId('about-specimens-section').textContent).toContain('(11)');
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=150&region=morrison-basin'
    );
  });
});
