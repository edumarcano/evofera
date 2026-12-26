import type { SpeciesBundle } from '@/lib/schemas/science';
import ankylosaurusMagniventrisBundle from './ankylosaurus-magniventris.json';
import triceratopsHorridusBundle from './triceratops-horridus.json';

export const PUBLISHED_SPECIES_BUNDLES: SpeciesBundle[] = [
  ankylosaurusMagniventrisBundle as SpeciesBundle,
  triceratopsHorridusBundle as SpeciesBundle,
];
