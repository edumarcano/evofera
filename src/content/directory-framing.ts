// Crop by asset, so a replacement illustration can have its own framing.
export const directoryFraming: Partial<Record<string, 'left' | 'right' | 'top'>> = {
  'allosaurus-fragilis-paleoart': 'right',
  'tyrannosaurus-rex-paleoart': 'right',
  'edmontosaurus-annectens-paleoart': 'left',
  'herrerasaurus-ischigualastensis-paleoart': 'top',
  'stegosaurus-stenops-paleoart': 'right',
  'ankylosaurus-magniventris-paleoart': 'left',
  'triceratops-horridus-paleoart': 'right',
  'eoraptor-lunensis-paleoart': 'left',
};
