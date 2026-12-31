// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpeciesComparison } from '@/components/collection/SpeciesComparison';
import { CONTENT_REGISTRY, getRegionBySlug, getSpeciesBySlug, getStoryForSpecies } from '@/content/registry';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

afterEach(() => {
  cleanup();
  replace.mockReset();
});

const region = getRegionBySlug('western-north-america')!;
const rex = getSpeciesBySlug('tyrannosaurus-rex')!;
const anky = getSpeciesBySlug('ankylosaurus-magniventris')!;
const stego = getSpeciesBySlug('stegosaurus-stenops')!;
const allo = getSpeciesBySlug('allosaurus-fragilis')!;

describe('SpeciesComparison', () => {
  it('replaces one member or swaps the pair in place without losing Spanish', () => {
    render(<SpeciesComparison region={region} pair={[rex, anky]} locale="es" />);
    const first = screen.getByRole('combobox', { name: 'Animal 1' });
    const second = screen.getByRole('combobox', { name: 'Animal 2' });
    const choices = CONTENT_REGISTRY.speciesSummaries.filter(s => s.regionSlugs.includes(region.slug));
    for (const selector of [first, second]) {
      expect(within(selector).getAllByRole<HTMLOptionElement>('option').map(o => o.value).sort())
        .toEqual(choices.map(s => s.slug).sort());
    }
    expect(within(second).queryByText('Stegosaurus')).toBeNull();
    fireEvent.change(first, { target: { value: anky.slug } });
    fireEvent.change(second, { target: { value: 'triceratops-horridus' } });
    const urls = replace.mock.calls.map(([href]) => new URL(href, 'https://example.org'));
    expect(urls.map(url => url.searchParams.get('compare'))).toEqual([
      'ankylosaurus-magniventris,tyrannosaurus-rex', 'tyrannosaurus-rex,triceratops-horridus',
    ]);
    for (const url of urls) {
      expect(url.pathname).toBe('/ecosystems/western-north-america');
      expect(url.searchParams.get('locale')).toBe('es');
    }
  });

  it('labels both image origins and exposes attribution, license and caveats in Spanish', () => {
    render(<SpeciesComparison region={region} pair={[rex, anky]} locale="es" />);
    for (const [slug, artist] of [[rex.slug, 'Steveoc 86'], [anky.slug, 'Emily Willoughby']]) {
      const figure = screen.getByText(artist, { selector: 'figcaption' }).closest('figure')!;
      expect(figure.textContent).toContain('Paleoarte original');
      expect(figure.querySelector('img')?.getAttribute('src')).toBe('/media/originals/' + slug + '.webp');
    }
    expect(screen.getByText(/Paleoarte original de Steveoc 86/)).toBeTruthy();
    expect(screen.getByText('Las ilustraciones no están a escala.')).toBeTruthy();
    expect(screen.getByText(region.caveat.es!)).toBeTruthy();
    fireEvent.click(screen.getByText('Créditos de las imágenes'));
    expect(screen.getByText(/Paleoarte original de Emily Willoughby/)).toBeTruthy();
    expect(screen.getAllByText(/El original se presenta en WebP/)).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'Original · CC BY-SA 3.0' }).getAttribute('href'))
      .toBe('https://creativecommons.org/licenses/by-sa/3.0/');
  });

  it('keeps Eoraptor diet unknown and links each story and record in the current region', () => {
    const basin = getRegionBySlug('ischigualasto-basin')!;
    const eoraptor = getSpeciesBySlug('eoraptor-lunensis')!;
    const herrerasaurus = getSpeciesBySlug('herrerasaurus-ischigualastensis')!;
    render(<SpeciesComparison region={basin} pair={[eoraptor, herrerasaurus]} locale="es" />);
    expect(screen.getByText('Desconocido')).toBeTruthy();
    expect(screen.getByText(eoraptor.distinguishingFeature.es!)).toBeTruthy();
    for (const [species, specimen] of [[eoraptor, 'pvsj-512'], [herrerasaurus, 'pvsj-407']] as const) {
      const story = screen.getByTestId(`compare-story-${species.slug}`) as HTMLAnchorElement;
      const fossil = screen.getByTestId(`compare-specimen-${specimen}`) as HTMLAnchorElement;
      expect(story.pathname).toBe(`/species/${species.slug}`);
      expect(fossil.pathname).toBe('/fossil-record');
      expect(new URL(fossil.href).searchParams.get('specimen')).toBe(specimen);
      for (const link of [story, fossil]) {
        const params = new URL(link.href).searchParams;
        expect(params.get('fromRegion')).toBe(basin.slug);
        expect(params.get('locale')).toBe('es');
      }
    }
  });

  it('skips stale and foreign IDs before the first owned story example, then falls back to registry order', () => {
    const registry = structuredClone(CONTENT_REGISTRY);
    const chapter = getStoryForSpecies(stego.slug, registry)!.chapters.find(c => c.kind === 'fossil_evidence')!;
    chapter.specimenIds.unshift('missing', 'amnh-5895');
    const props = { region: getRegionBySlug('morrison-basin')!, pair: [stego, allo], locale: 'en' } as const;
    const view = render(<SpeciesComparison {...props} registry={registry} />);
    expect(screen.getByRole('link', { name: /NHMUK PV R36730/ })).toBeTruthy();
    view.rerender(<SpeciesComparison {...props} registry={{ ...registry, speciesStories: [] }} />);
    expect(screen.getByRole('link', { name: /USNM PAL 4934/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /NHMUK PV R36730/ })).toBeNull();
  });

  it('keeps sparse columns aligned and omits unsupported rows and credits', () => {
    const registry = {
      ...CONTENT_REGISTRY,
      specimens: CONTENT_REGISTRY.specimens.filter(record => record.speciesSlug === anky.slug),
      mediaAssets: CONTENT_REGISTRY.mediaAssets.filter(asset => asset.id === anky.heroMediaId),
    };
    const props = { region, pair: [rex, anky], locale: 'en' } as const;
    const view = render(<SpeciesComparison {...props} registry={registry} />);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByText('No specimen listed')).toBeTruthy();
    expect(screen.getByRole('link', { name: /AMNH 5895/ })).toBeTruthy();
    view.rerender(<SpeciesComparison {...props} registry={{ ...registry, specimens: [], mediaAssets: [] }} />);
    expect(screen.queryByText('Fossil specimens')).toBeNull();
    expect(screen.queryByText('Image credits')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('renders calibrated Ceratosaurus, Pachycephalosaurus, and mirrored WebP Eodromaeus profiles', () => {
    const cerato = getSpeciesBySlug('ceratosaurus-nasicornis')!;
    const pachy = getSpeciesBySlug('pachycephalosaurus-wyomingensis')!;
    const eodromaeus = getSpeciesBySlug('eodromaeus-murphi')!;
    const eoraptor = getSpeciesBySlug('eoraptor-lunensis')!;

    const morrison = render(<SpeciesComparison region={getRegionBySlug('morrison-basin')!} pair={[cerato, allo]} locale="en" />);
    expect(morrison.getByText(/≈ 5\.5 m/)).toBeTruthy();
    expect(morrison.getByText(/≈ 8\.1 m/)).toBeTruthy();
    expect(morrison.getByRole('link', { name: 'Skeletal reference · randomdinos' })).toBeTruthy();
    morrison.unmount();

    const triassic = render(<SpeciesComparison region={getRegionBySlug('ischigualasto-basin')!} pair={[eodromaeus, eoraptor]} locale="es" />);
    expect(triassic.getByText(/≈ 1,6 m/)).toBeTruthy();
    expect(triassic.getByText(/≈ 1,3 m/)).toBeTruthy();
    const img = triassic.container.querySelector('image[href="/media/silhouettes/eodromaeus-murphi.webp"]')!;
    expect(img).toBeTruthy();
    expect(img.parentElement?.getAttribute('transform')).toContain('scale(-1 1)');
    expect(triassic.getByRole('link', { name: 'Referencia del esqueleto · Maurissauro' })).toBeTruthy();
    triassic.unmount();

    const wna = render(<SpeciesComparison region={region} pair={[pachy, rex]} locale="en" />);
    expect(wna.getByText(/≈ 4\.6 m/)).toBeTruthy();
    expect(wna.getByText(/≈ 11\.7 m/)).toBeTruthy();
    expect(wna.container.querySelector('image[href="/media/silhouettes/pachycephalosaurus-wyomingensis.webp"]')).toBeTruthy();
    expect(wna.getByRole('link', { name: 'Skeletal reference · Megaraptor-The-Allo' })).toBeTruthy();
  });
});
