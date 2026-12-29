import type { LocalizedText } from '@/lib/schemas/science';

export const fossilMapCopy = {
  credits: { en: 'Map sources', es: 'Fuentes del mapa' },
  geology: { en: 'Geology', es: 'Geología' },
  explanation: {
    en: 'Macrostrat uses color to distinguish geological units on the modern map. Check the specimen record for the age of a fossil.',
    es: 'Macrostrat distingue las unidades geológicas con colores en el mapa actual. Consulta la ficha del espécimen para conocer la edad del fósil.',
  },
  overlayError: {
    en: 'The Macrostrat geology layer could not load fully.',
    es: 'No se pudo cargar parte de la capa geológica de Macrostrat.',
  },
  offline: {
    en: 'You’re offline. New map tiles are unavailable.',
    es: 'Sin conexión. No se pueden cargar nuevas partes del mapa.',
  },
  windows: { en: 'Use Ctrl + scroll to zoom', es: 'Usa Ctrl y la rueda para cambiar el zoom' },
  mac: { en: 'Use ⌘ + scroll to zoom', es: 'Usa ⌘ y la rueda para cambiar el zoom' },
  touch: { en: 'Use two fingers to move the map', es: 'Usa dos dedos para mover el mapa' },
} satisfies Record<string, LocalizedText>;
