import type { LocalizedText } from '@/lib/schemas/science';

export const speciesDirectoryCopy = {
  artwork: { en: 'Artwork', es: 'Ilustraciones' },
  habitat: { en: 'Habitat', es: 'Hábitat' },
  original: { en: 'Original paleoart', es: 'Paleoarte original' },
  adaptation: { en: 'AI adaptation', es: 'Adaptación con IA' },
  crop: {
    en: 'Habitat scenes are cropped to fit the directory.',
    es: 'Las escenas del hábitat se recortan para ajustarse al directorio.',
  },
  grid: { en: 'Grid view', es: 'Vista de cuadrícula' },
  list: { en: 'List view', es: 'Vista de lista' },
  credits: { en: 'Artwork credits', es: 'Créditos de las ilustraciones' },
} satisfies Record<string, LocalizedText>;
