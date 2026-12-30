import type { LocaleCode } from '@/lib/schemas/science';

const en = {
  credits: 'Artwork credits and licenses',
  heading: 'Behind the illustration',
  original: 'Original paleoart',
  view: 'View original',
  scene: 'View scene',
  source: 'Source artwork',
  previous: 'Earlier version',
  originalLicense: 'Original',
  sceneLicense: 'Adaptation',
  style: 'Style reference',
  styleScene: 'Evofera’s AI-generated Stegosaurus',
  styleCredit: 'Original by Fred Wierum (CC BY-SA 4.0)',
  changes: 'Painting the habitat',
  concerns: 'Report an artwork concern',
};

const es: typeof en = {
  credits: 'Créditos y licencias de las ilustraciones',
  heading: 'Detrás de la ilustración',
  original: 'Paleoarte original',
  view: 'Ver original',
  scene: 'Ver escena',
  source: 'Obra de referencia',
  previous: 'Versión anterior',
  originalLicense: 'Original',
  sceneLicense: 'Adaptación',
  style: 'Referencia de estilo',
  styleScene: 'Stegosaurus de Evofera generado con IA',
  styleCredit: 'Original de Fred Wierum (CC BY-SA 4.0)',
  changes: 'La recreación del hábitat',
  concerns: 'Informar de un problema con la obra',
};

export const illustrationCopy: Record<LocaleCode, typeof en> = { en, es };
