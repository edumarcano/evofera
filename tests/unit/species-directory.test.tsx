// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SpeciesDirectoryView } from '@/components/collection/SpeciesDirectoryView';
import { CONTENT_REGISTRY, getMediaById } from '@/content/registry';

let query = '';
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query) }));
vi.mock('@/components/layout/SiteHeader', () => ({ SiteHeader: () => <header /> }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  query = '';
});

test('both layouts keep all story destinations and artwork credits', () => {
  render(<SpeciesDirectoryView />);
  const animals = within(screen.getByRole('list'));
  const links = animals.getAllByRole('link');
  const ordered = [...CONTENT_REGISTRY.speciesSummaries].sort((a, b) => a.binomialName.localeCompare(b.binomialName, 'en'));
  const allosaurus = animals.getByRole('link', { name: /Allosaurus fragilis/ });
  const rex = animals.getByRole('link', { name: /Tyrannosaurus rex/ });
  expect(allosaurus.getAttribute('href')).toBe('/species/allosaurus-fragilis?fromMa=150&fromRegion=morrison-basin');
  expect(allosaurus.textContent).not.toContain('Morrison');
  expect(screen.getByRole('button', { name: 'Grid view' }).getAttribute('aria-pressed')).toBe('true');

  expect(screen.getByRole('button', { name: 'Habitat' }).getAttribute('aria-pressed')).toBe('true');
  for (const layout of ['Grid view', 'List view']) {
    fireEvent.click(screen.getByRole('button', { name: layout }));
    fireEvent.click(screen.getByRole('button', { name: 'Habitat' }));
    expect(allosaurus.querySelector('img')?.getAttribute('src')).toBe('/media/species/allosaurus-fragilis.webp');
    expect(allosaurus.textContent).toContain('AI adaptation');
    fireEvent.click(screen.getByRole('button', { name: 'Original paleoart' }));
    expect(animals.getAllByRole('link')).toEqual(links);
    expect(links.map(link => link.getAttribute('href')?.split('?')[0])).toEqual(ordered.map(s => '/species/' + s.slug));
    expect(rex.textContent).not.toContain('T. rex');
    for (const [i, animal] of ordered.entries()) {
      expect(links[i].textContent).toContain(animal.binomialName + animal.ageRangeMa.join('–') + ' Ma');
      const media = getMediaById(animal.heroMediaId);
      const source = media?.paleoartSource;
      expect(links[i].querySelector('img')?.getAttribute('src')).toBe(source?.src ?? media?.src);
      if (source) expect(links[i].textContent).toContain(source.artist);
    }
  }
  expect(allosaurus.textContent).toContain('Morrison');
  const credits = screen.getByText('Artwork credits').closest('details')!;
  fireEvent.click(credits.querySelector('summary')!);
  for (const animal of CONTENT_REGISTRY.speciesSummaries) {
    for (const id of [animal.heroMediaId, animal.silhouetteMediaId]) {
      if (!id) continue;
      const rights = getMediaById(id)!.legalRights;
      const section = credits.querySelector(`section[data-credit="${id}"]`)!;
      expect(section.querySelector('h2')?.textContent).toContain(animal.binomialName);
      expect(section.textContent).toContain(rights.attributionText.en);
      expect(Array.from(section.querySelectorAll('a')).map(a => a.getAttribute('href')))
        .toEqual(expect.arrayContaining([rights.sourceUrl, rights.licenseUrl]));
    }
  }
});

test('remembers layout between visits and locales without adding a query parameter', () => {
  const first = render(<SpeciesDirectoryView />);
  fireEvent.click(screen.getByRole('button', { name: 'List view' }));
  fireEvent.click(screen.getByRole('button', { name: 'Original paleoart' }));
  first.unmount();
  query = 'locale=es';
  render(<SpeciesDirectoryView />);
  expect(screen.getByRole('button', { name: 'Vista de lista' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Paleoarte original' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('link', { name: /Ankylosaurus magniventris/ }).getAttribute('href')).toBe(
    '/species/ankylosaurus-magniventris?fromMa=70&fromRegion=western-north-america&locale=es'
  );
});

test('blocked storage leaves layout changes usable', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException(); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException(); });
  render(<SpeciesDirectoryView />);
  const list = screen.getByRole('button', { name: 'List view' });
  fireEvent.click(list);
  expect(list.getAttribute('aria-pressed')).toBe('true');
});

test('unknown preferences default to grid and a failed image leaves its story usable', () => {
  localStorage.setItem('evofera.species.view', 'unknown');
  render(<SpeciesDirectoryView />);
  expect(screen.getByRole('button', { name: 'Grid view' }).getAttribute('aria-pressed')).toBe('true');
  const link = screen.getByRole('link', { name: /Allosaurus fragilis/ });
  fireEvent.error(link.querySelector('img')!);
  expect(link.querySelector('img')).toBeNull();
  expect(link.textContent).toContain('Allosaurus fragilis');
  expect(link.getAttribute('href')).toContain('/species/allosaurus-fragilis?');
});

test('offsets the first visible animal after a scrolled layout change', () => {
  render(<SpeciesDirectoryView />);
  vi.stubGlobal('scrollY', 250);
  const scrollBy = vi.fn();
  vi.stubGlobal('scrollBy', scrollBy);
  const rows = screen.getAllByRole('listitem');
  vi.spyOn(rows[2], 'getBoundingClientRect')
    .mockReturnValueOnce(new DOMRect(0, 20, 170, 160))
    .mockReturnValue(new DOMRect(0, 10, 360, 75));
  fireEvent.click(screen.getByRole('button', { name: 'List view' }));
  expect(scrollBy).toHaveBeenCalledWith({ top: -10, behavior: 'instant' });
});
