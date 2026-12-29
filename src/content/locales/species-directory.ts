import type { LocalizedText } from '@/lib/schemas/science';

export const speciesDirectoryCopy = {
  grid: { en: 'Grid view', es: 'Vista de cuadrícula' },
  list: { en: 'List view', es: 'Vista de lista' },
  credits: { en: 'Artwork credits', es: 'Créditos de las ilustraciones' },
  crop: {
    en: 'Some images are cropped for display. Each retains its original license.',
    es: 'Algunas imágenes se muestran recortadas. Cada una conserva su licencia original.',
  },
  'ai-generated': { en: 'AI-generated', es: 'Imagen de IA' },
  'licensed-paleoart': { en: 'Paleoart', es: 'Paleoarte' },
} satisfies Record<string, LocalizedText>;
