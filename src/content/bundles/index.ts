import type { SpeciesBundle } from '@/lib/schemas/science';
import allosaurusFragilisBundle from './allosaurus-fragilis.json';
import ankylosaurusMagniventrisBundle from './ankylosaurus-magniventris.json';
import edmontosaurusAnnectensBundle from './edmontosaurus-annectens.json';
import triceratopsHorridusBundle from './triceratops-horridus.json';
import tyrannosaurusRexBundle from './tyrannosaurus-rex.json';

export const PUBLISHED_SPECIES_BUNDLES: SpeciesBundle[] = [
  allosaurusFragilisBundle as SpeciesBundle,
  ankylosaurusMagniventrisBundle as SpeciesBundle,
  edmontosaurusAnnectensBundle as SpeciesBundle,
  triceratopsHorridusBundle as SpeciesBundle,
  tyrannosaurusRexBundle as SpeciesBundle,
];
