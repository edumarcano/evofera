import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mediaOrigin } from '@/content/media-origin';
import { CONTENT_REGISTRY } from '@/content/registry';

describe('published illustration origins', () => {
  const assets = CONTENT_REGISTRY.mediaAssets;

  it('matches the eight generated adaptations listed in the notices', () => {
    const generated = assets.filter((asset) => mediaOrigin(asset).kind === 'ai-generated');
    expect(generated.map((asset) => asset.id).sort()).toEqual([
      'allosaurus-fragilis-paleoart',
      'ankylosaurus-magniventris-paleoart',
      'edmontosaurus-annectens-paleoart',
      'eoraptor-lunensis-paleoart',
      'herrerasaurus-ischigualastensis-paleoart',
      'stegosaurus-stenops-paleoart',
      'triceratops-horridus-paleoart',
      'tyrannosaurus-rex-paleoart',
    ]);
  });

  it.each([
    ['allosaurus-fragilis', 'Fred Wierum', 'Allosaurus_Revised.jpg', 'by-sa/4.0'],
    ['ankylosaurus-magniventris', 'Emily Willoughby', 'Ankylosaurus_magniventris_reconstruction.png', 'by-sa/3.0'],
    ['edmontosaurus-annectens', 'Connor Ashbridge', 'Edmontosaurus_annectens.png', 'by/4.0'],
    ['eoraptor-lunensis', 'Nobu Tamura', 'Eoraptor_NT_small.jpg', 'by-sa/4.0'],
    ['herrerasaurus-ischigualastensis', 'Fred Wierum', 'Herrerasaurus_ischigualastensis_Illustration.jpg', 'by-sa/4.0'],
    ['stegosaurus-stenops', 'Fred Wierum', 'Stegosaurus_stenops_Life_Reconstruction.png', 'by-sa/4.0'],
    ['triceratops-horridus', 'TotalDino', 'Triceratops_TD.png', 'by/4.0'],
    ['tyrannosaurus-rex', 'Steveoc 86', 'Tyrannosaurus-rex-Profile-steveoc86_(coloured).png', 'by-sa/4.0'],
  ])('keeps the reviewed source and license for %s', (slug, artist, file, license) => {
    const asset = assets.find(a => a.id === slug + '-paleoart')!;
    const commons = 'https://commons.wikimedia.org/wiki/File:';
    expect(asset.legalRights.sourceUrl).toBe(commons + file);
    expect(asset.legalRights.licenseUrl).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(asset.paleoartSource).toMatchObject({
      artist, src: '/media/originals/' + slug + '.webp',
      licenseUrl: 'https://creativecommons.org/licenses/' + license + '/',
    });
    expect(asset.paleoartSource?.styleSourceUrl).toBe(slug === 'stegosaurus-stenops'
      ? undefined : commons + 'Stegosaurus_stenops_Life_Reconstruction.png');
  });

  it('pairs each generated scene with its licensed source and a provisional evaluation', () => {
    for (const asset of assets.filter(a => mediaOrigin(a).kind === 'ai-generated')) {
      const source = asset.paleoartSource!;
      expect(source.src).toBe(asset.src.replace('/species/', '/originals/'));
      expect(existsSync('public' + source.src)).toBe(true);
      expect(source.alt.es).toBeTruthy();
      expect(asset.legalRights.license).toBe('CC BY-SA 4.0');
      for (const lang of ['en', 'es'] as const) {
        const credit = asset.legalRights.attributionText[lang];
        expect(credit).toContain(source.artist);
        expect(credit).toContain(source.license);
        expect(credit).toContain(source.title);
      }
      expect(asset.isConceptIllustration).toBe(true);
      expect(asset.scientificEvaluation.verificationState).toBe('provisional');
    }
  });

  it('accounts for all eight silhouettes and flags no reviewed assets', () => {
    const silhouettes = assets.filter((asset) => mediaOrigin(asset).kind === 'silhouette');
    expect(silhouettes).toHaveLength(8);
    expect(silhouettes).toEqual(assets.filter((asset) => asset.kind === 'silhouette'));
    expect(assets.filter((asset) => mediaOrigin(asset).needsReview)).toEqual([]);
  });

  it('does not infer provenance from a familiar suffix, license or concept flag', () => {
    const unknown = { ...assets[0], id: 'new-paleoart', isConceptIllustration: true };
    expect(mediaOrigin(unknown)).toEqual({
      kind: 'unclassified',
      label: { en: 'Image', es: 'Imagen' },
      needsReview: true,
    });
  });
});
