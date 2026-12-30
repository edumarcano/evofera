import type { LocalizedText } from '@/lib/schemas/science';

export const speciesDirectoryCopy = {
  grid: { en: 'Grid view', es: 'Vista de cuadrícula' },
  list: { en: 'List view', es: 'Vista de lista' },
  credits: { en: 'Artwork credits', es: 'Créditos de las ilustraciones' },
} satisfies Record<string, LocalizedText>;
