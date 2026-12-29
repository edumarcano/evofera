import { describe, expect, it } from 'vitest';
import { mediaOrigin } from '@/content/media-origin';
import { CONTENT_REGISTRY } from '@/content/registry';

describe('published illustration origins', () => {
  const assets = CONTENT_REGISTRY.mediaAssets;

  it('matches the seven generated scenes listed in the notices', () => {
    const generated = assets.filter((asset) => mediaOrigin(asset).kind === 'ai-generated');
    expect(generated.map((asset) => asset.id).sort()).toEqual([
      'allosaurus-fragilis-paleoart',
      'edmontosaurus-annectens-paleoart',
      'eoraptor-lunensis-paleoart',
      'herrerasaurus-ischigualastensis-paleoart',
      'stegosaurus-stenops-paleoart',
      'triceratops-horridus-paleoart',
      'tyrannosaurus-rex-paleoart',
    ]);
  });

  it('keeps the adapted reconstruction provisional and separately licensed', () => {
    const art = assets.filter((asset) => mediaOrigin(asset).kind === 'licensed-paleoart');
    expect(art).toHaveLength(1);
    expect(art[0]).toMatchObject({
      id: 'wikimedia-file-ankylosaurus-magniventris-reconstruction-png',
      isConceptIllustration: true,
      legalRights: { license: 'CC BY-SA 3.0', creator: expect.stringContaining('Emily Willoughby') },
      scientificEvaluation: { verificationState: 'provisional' },
    });
  });

  it('accounts for all four silhouettes and flags no reviewed assets', () => {
    const silhouettes = assets.filter((asset) => mediaOrigin(asset).kind === 'silhouette');
    expect(silhouettes).toHaveLength(4);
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
