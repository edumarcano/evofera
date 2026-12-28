import { describe, expect, it } from 'vitest';
import { PUBLISHED_SPECIES_BUNDLES } from '@/content/bundles';
import { CONTENT_REGISTRY } from '@/content/registry';
import { locationFor, specimenPresentation } from '@/content/specimen-presentation';

const specimens = CONTENT_REGISTRY.specimens;
function record(id: string) {
  const specimen = specimens.find((s) => s.id === id);
  if (!specimen) throw new Error(`Missing specimen ${id}`);
  return specimen;
}

describe('reviewed specimen locations', () => {
  it.each<[string, string, number[]]>([
    ['amnh-5895', 'county', [-106.57, 47.638]],
    ['amnh-5214', 'formation', [-113.005, 51.863]],
    ['pvsj-512', 'formation', [-68.905, -31.101]],
    ['usnm-4934', 'formation', [-105.225, 38.54]],
    ['nhmuk-pv-r36730', 'county', [-107.99, 44.53]],
  ])('uses only the reviewed area for %s', (id, precision, coordinates) => {
    const specimen = record(id);
    expect(locationFor(specimen)).toEqual({ kind: 'reference', precision, coordinates });
    expect(specimenPresentation(specimen, 'es').status).toContain(
      precision === 'county' ? 'condado' : 'formación'
    );
  });

  it.each([
    'usnm-4734', 'usnm-555000', 'fmnh-pr-2081', 'mor-1125',
    'pvsj-407', 'ndgs-2000', 'amnh-5060', 'usnm-2100',
  ])('withholds %s despite coordinates', (id) => {
    const specimen = record(id);
    expect(specimen.coordinatesLonLat).toHaveLength(2);
    expect(locationFor(specimen)).toEqual({ kind: 'withheld', reason: expect.any(String) });
    expect(specimenPresentation(specimen, 'es').status).toContain('verificación');
  });

  it('keeps descriptive locality separate from a withheld point', () => {
    const specimen = record('cmn-8880');
    expect(locationFor(specimen)).toEqual({ kind: 'unmapped' });
    expect(specimenPresentation(specimen, 'es').status).toBe('Sin coordenadas disponibles');
  });

  it('rejects unreviewed records and mismatches even with plausible coordinates', () => {
    const specimen = record('amnh-5895');
    for (const changed of [
      { ...specimen, id: 'new-record' },
      { ...specimen, speciesSlug: 'stegosaurus-stenops' },
      { ...specimen, catalogNumber: 'AMNH 9999' },
      { ...specimen, localityPrecision: 'formation' as const },
      { ...specimen, coordinatesLonLat: [-106.57, 47.639] as [number, number] },
      { ...specimen, coordinatesLonLat: undefined },
    ]) {
      expect(locationFor(changed)).toEqual({ kind: 'withheld', reason: 'review-required' });
    }
  });

  it('requires fresh review on promotion even when the same point survives', () => {
    const specimen = record('pvsj-512');
    const bundle = PUBLISHED_SPECIES_BUNDLES.find((b) => b.speciesSlug === specimen.speciesSlug)!;
    const original = bundle.localizedBundleDigest;
    try {
      bundle.localizedBundleDigest = 'a'.repeat(64);
      expect(locationFor(specimen)).toEqual({ kind: 'withheld', reason: 'review-required' });
      expect(specimenPresentation(specimen, 'en').status).toContain('withheld');
    } finally {
      bundle.localizedBundleDigest = original;
    }
  });
});

describe('specimen labels', () => {
  it('provides descriptive titles and localized statuses across the collection', () => {
    expect(specimens).toHaveLength(14);
    for (const specimen of specimens) {
      const en = specimenPresentation(specimen, 'en');
      const es = specimenPresentation(specimen, 'es');
      expect(en.title).not.toBe(es.title);
      expect(en.status).not.toBe(es.status);
      expect(es.repository).not.toMatch(/pending|unverified/i);
      expect(es.formation).not.toMatch(/unverified|formation|regional context/i);
      for (const labels of [en, es]) {
        for (const value of Object.values(labels)) expect(value.trim()).not.toBe('');
      }
    }
  });

  it('preserves names and qualifications without translating catalog identifiers', () => {
    expect(specimenPresentation(record('usnm-4734'), 'es')).toMatchObject({
      repository: expect.stringMatching(/^Smithsonian National Museum of Natural History .*catálogo pendiente/),
      formation: 'Formación Morrison (solo como contexto regional)',
    });
    expect(specimenPresentation(record('pvsj-512'), 'es').repository).toMatch(/^PVSJ .*pendiente/);
    expect(specimenPresentation(record('pvsj-407'), 'es').repository).toContain('atribución sin verificar');
    expect(specimenPresentation(record('pvsj-407'), 'es').formation).toContain('contexto de la especie');
    expect(specimenPresentation(record('fmnh-pr-2081'), 'es')).toMatchObject({
      repository: 'Field Museum of Natural History', formation: 'Sin verificar',
    });
    const unknown = { ...record('fmnh-pr-2081'), id: 'new-record' };
    expect(specimenPresentation(unknown, 'es').title).toBe('Sue');
    expect(specimenPresentation({ ...unknown, nickname: undefined }, 'en').title).toBe('FMNH PR 2081');
  });
});
