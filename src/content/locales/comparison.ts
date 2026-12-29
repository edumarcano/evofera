import type { LocalizedText } from '@/lib/schemas/science';

export const comparisonCopy = {
  title: { en: 'Compare dinosaurs', es: 'Comparar dinosaurios' },
  animal: { en: 'Animal {number}', es: 'Animal {number}' },
  scale: { en: 'Illustrations are not to scale.', es: 'Las ilustraciones no están a escala.' },
  diet: { en: 'Diet', es: 'Dieta' },
  feature: { en: 'What stands out', es: 'Rasgos distintivos' },
  examples: { en: 'Fossil specimens', es: 'Ejemplares fósiles' },
  missing: { en: 'No specimen listed', es: 'Sin ejemplar registrado' },
  credits: { en: 'Image credits', es: 'Créditos de las imágenes' },
} satisfies Record<string, LocalizedText>;
