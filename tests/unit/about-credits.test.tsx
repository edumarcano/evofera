// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AboutDirectoryView } from '@/components/about/AboutDirectoryView';
import { CONTENT_REGISTRY as registry } from '@/content/registry';
import { specimenPresentation } from '@/content/specimen-presentation';

vi.mock('next/navigation', () => ({
  usePathname: () => '/about',
  useSearchParams: () => new URLSearchParams('fromMa=230&locale=es'),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  history.replaceState(null, '', '/');
});

it('opens and focuses a linked credit on arrival and after fragment navigation', () => {
  history.replaceState(null, '', '/about?locale=es#specimen-amnh-5895');
  render(<AboutDirectoryView />);
  expect(document.activeElement?.id).toBe('specimen-amnh-5895');
  expect(document.activeElement?.closest('details')?.open).toBe(true);
  const example = screen.getByTestId('about-provenance-directory').querySelector('a[href^="/fossil-record"]')!;
  expect(example.getAttribute('href')).toContain('specimen=amnh-5895');
  expect(example.getAttribute('href')).toContain('fromMa=70');
  for (const id of [
    ...registry.snapshots.flatMap(s => [`map-${s.id}`, ...s.datasets.map(d => `dataset-${s.id}-${d.id}`)]),
    ...registry.mediaAssets.map(a => `media-${a.id}`),
    ...registry.specimens.map(s => `specimen-${s.id}`),
  ]) {
    const article = document.getElementById(id)!;
    expect(article.querySelector(`a[href="#${id}"]`)).toBeTruthy();
    const group = article.closest('details')!;
    group.open = false;
    history.replaceState(null, '', '#' + id);
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(group.open).toBe(true);
    expect(document.activeElement).toBe(article);
  }
});

it('keeps localized evaluations, images, source links and specimen destinations with their records', () => {
  render(<AboutDirectoryView />);
  for (const asset of registry.mediaAssets) {
    const credit = document.getElementById('media-' + asset.id)!;
    expect(credit.querySelector('img')?.getAttribute('alt')).toBe(asset.alt.es);
    expect(credit.textContent).toContain(asset.legalRights.attributionText.es);
    expect(credit.textContent).toContain(asset.scientificEvaluation.evidenceBasis.es);
    expect(credit.querySelector(`a[href="${asset.legalRights.sourceUrl}"]`)).toBeTruthy();
    expect(credit.querySelector(`a[href="${asset.legalRights.licenseUrl}"]`)).toBeTruthy();
  }
  for (const specimen of registry.specimens) {
    const credit = document.getElementById('specimen-' + specimen.id)!;
    const display = specimenPresentation(specimen, 'es');
    for (const value of [display.title, display.repository, display.formation, display.status, specimen.catalogNumber]) {
      expect(credit.textContent).toContain(value);
    }
    const destination = new URL(credit.querySelector<HTMLAnchorElement>('a[href^="/fossil-record"]')!.href);
    expect(destination.searchParams.get('specimen')).toBe(specimen.id);
    expect(destination.searchParams.get('locale')).toBe('es');
    for (const citation of specimen.scientificEvaluation.citations) {
      expect(credit.textContent).toContain(citation.label);
      if (citation.url) expect(credit.querySelector(`a[href="${citation.url}"]`)).toBeTruthy();
    }
  }
});
