import type { MediaAssetRecord } from '@/lib/schemas/science';

// The seven subsequent studies used this adaptation as their style reference.
export const paintedStegosaurus = '/media/species/stegosaurus-stenops.webp';

const labels = {
  'ai-generated': { en: 'AI-generated adaptation', es: 'Adaptación generada con IA' },
  'licensed-paleoart': { en: 'Licensed paleoart', es: 'Paleoarte con licencia' },
  silhouette: { en: 'Silhouette', es: 'Silueta' },
  unclassified: { en: 'Image', es: 'Imagen' },
};

// Reviewed against THIRD_PARTY_NOTICES.md and the published species bundles.
// Concept status describes scientific uncertainty, independent of how the art was made.
const reviewed = new Map<string, Exclude<keyof typeof labels, 'unclassified'>>([
  ['allosaurus-fragilis-paleoart', 'ai-generated'],
  ['ceratosaurus-nasicornis-paleoart', 'ai-generated'],
  ['diplodocus-carnegii-paleoart', 'ai-generated'],
  ['edmontosaurus-annectens-paleoart', 'ai-generated'],
  ['eodromaeus-murphi-paleoart', 'ai-generated'],
  ['eoraptor-lunensis-paleoart', 'ai-generated'],
  ['herrerasaurus-ischigualastensis-paleoart', 'ai-generated'],
  ['pachycephalosaurus-wyomingensis-paleoart', 'ai-generated'],
  ['stegosaurus-stenops-paleoart', 'ai-generated'],
  ['triceratops-horridus-paleoart', 'ai-generated'],
  ['tyrannosaurus-rex-paleoart', 'ai-generated'],
  ['ankylosaurus-magniventris-paleoart', 'ai-generated'],
  ['anzu-wyliei-paleoart', 'licensed-paleoart'],
  ['apatosaurus-louisae-paleoart', 'licensed-paleoart'],
  ['camarasaurus-lentus-paleoart', 'licensed-paleoart'],
  ['dryosaurus-altus-paleoart', 'licensed-paleoart'],
  ['thescelosaurus-neglectus-paleoart', 'licensed-paleoart'],
  ['torvosaurus-tanneri-paleoart', 'licensed-paleoart'],
  ['anzu-wyliei-silhouette', 'silhouette'],
  ['apatosaurus-louisae-silhouette', 'silhouette'],
  ['camarasaurus-lentus-silhouette', 'silhouette'],
  ['dryosaurus-altus-silhouette', 'silhouette'],
  ['thescelosaurus-neglectus-silhouette', 'silhouette'],
  ['torvosaurus-tanneri-silhouette', 'silhouette'],
  ['eoraptor-lunensis-silhouette', 'silhouette'],
  ['herrerasaurus-ischigualastensis-silhouette', 'silhouette'],
  ['allosaurus-fragilis-silhouette', 'silhouette'],
  ['ceratosaurus-nasicornis-silhouette', 'silhouette'],
  ['diplodocus-carnegii-silhouette', 'silhouette'],
  ['eodromaeus-murphi-silhouette', 'silhouette'],
  ['stegosaurus-stenops-silhouette', 'silhouette'],
  ['phylopic-ankylosaurus-magniventris', 'silhouette'],
  ['edmontosaurus-annectens-silhouette', 'silhouette'],
  ['pachycephalosaurus-wyomingensis-silhouette', 'silhouette'],
  ['triceratops-horridus-silhouette', 'silhouette'],
  ['tyrannosaurus-rex-silhouette', 'silhouette'],
]);

export function mediaOrigin(asset: Pick<MediaAssetRecord, 'id'>) {
  const kind = reviewed.get(asset.id) ?? 'unclassified';
  return { kind, label: labels[kind], needsReview: kind === 'unclassified' };
}
