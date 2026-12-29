// Crop by asset, so a replacement illustration can have its own framing.
export const directoryFraming: Partial<Record<string, 'left' | 'right' | 'full'>> = {
  'allosaurus-fragilis-paleoart': 'right',
  'tyrannosaurus-rex-paleoart': 'right',
  'edmontosaurus-annectens-paleoart': 'left',
  'herrerasaurus-ischigualastensis-paleoart': 'left',
  'stegosaurus-stenops-paleoart': 'left',
  'wikimedia-file-ankylosaurus-magniventris-reconstruction-png': 'full',
};
