import type { LocalizedText } from '@/lib/schemas/science';

export const directoryCopy = {
  regions: { en: 'Regions through time', es: 'Regiones a través del tiempo' },
  window: { en: '1 window into the past', es: '1 ventana al pasado' },
  windows: { en: '{count} windows into the past', es: '{count} ventanas al pasado' },
  dinosaur: { en: '1 dinosaur', es: '1 dinosaurio' },
  dinosaurs: { en: '{count} dinosaurs', es: '{count} dinosaurios' },
  exhibition: { en: 'View exhibition', es: 'Ver exposición' },
  map: { en: 'View on Ancient Earth', es: 'Ver en Tierra Antigua' },
  mapSources: { en: 'Map sources', es: 'Fuentes de los mapas' },
  mapCredit: {
    en: 'Evofera cropped these previews from its Equal Earth reconstructions using the following datasets.',
    es: 'Evofera recortó estas vistas de sus reconstrucciones en proyección Equal Earth con los siguientes datos.',
  },
  silhouettes: { en: 'Silhouette credits', es: 'Créditos de las siluetas' },
} satisfies Record<string, LocalizedText>;
