import type { LocaleCode } from '@/lib/schemas/science';

const en = {
  eyebrow: 'About Evofera',
  title: 'A world before us',
  intro: 'Evofera began with a fascination for dinosaurs and evolution. How much of a living animal can we piece together from the fossils it left behind?',
  example: 'Take Ankylosaurus. Specimen AMNH 5895 preserves fragments of both bands of armor around its neck. The tail club we see in reconstructions comes from another individual.',
  explore: 'Explore the neck armor of Ankylosaurus',
  credits: 'Sources and credits',
  evidence: 'How do we know?',
  observation: 'The shape of a fossil bone is something we can observe. How the animal used it is often an inference. Evofera uses AI to help research and translate stories. Follow each specimen to the museum records and published studies behind the interpretation.',
  dates: 'Why do the dates differ?',
  maps: 'Ma means millions of years ago. Each map reconstructs a single moment. The 70 Ma map, for example, sets the scene for a collection from western North America dating to roughly 68–66 Ma. On the modern map, a point can represent a whole county or rock formation. Some locations are too uncertain to plot.',
  images: 'How are the animals illustrated?',
  art: 'Some scenes are generated with AI using anatomical references. The Ankylosaurus illustration is adapted from licensed paleoart. Colors and soft tissues can be speculative in either case. The license explains reuse. The evidence notes describe what remains uncertain.',
  mapCredits: 'Maps by age',
  artCredits: 'Illustrations and silhouettes',
  fossils: 'Fossils and references',
  permalink: 'Link to this credit',
  record: 'Open specimen',
  file: 'Open image',
};

const es: typeof en = {
  eyebrow: 'Sobre Evofera',
  title: 'Un mundo antes de nosotros',
  intro: 'Evofera nació de la fascinación por los dinosaurios y la evolución. ¿Cuánto podemos reconstruir de un animal vivo a partir de los fósiles que dejó?',
  example: 'Pensemos en Ankylosaurus. El ejemplar AMNH 5895 conserva fragmentos de las dos bandas de armadura del cuello. La maza de la cola que vemos en las reconstrucciones procede de otro individuo.',
  explore: 'Explora la armadura del cuello de Ankylosaurus',
  credits: 'Fuentes y créditos',
  evidence: '¿Cómo lo sabemos?',
  observation: 'Podemos observar la forma de un hueso fósil. A menudo tenemos que inferir cómo lo usaba el animal. Evofera usa IA como apoyo para investigar y traducir las historias. En cada ficha puedes consultar los registros de museos y los estudios publicados que sustentan la interpretación.',
  dates: '¿Por qué difieren las fechas?',
  maps: 'Ma significa millones de años. Cada mapa reconstruye un momento concreto. Por ejemplo, el mapa de hace 70 Ma sirve de contexto para una colección del oeste de Norteamérica de hace unos 68 a 66 Ma. En el mapa actual, un punto puede representar todo un condado o una formación geológica. Algunas ubicaciones son demasiado inciertas para situarlas en el mapa.',
  images: '¿Cómo se ilustran los animales?',
  art: 'Algunas escenas se generan con IA a partir de referencias anatómicas. La ilustración de Ankylosaurus es una adaptación de paleoarte con licencia. En ambos casos, los colores y los tejidos blandos pueden ser especulativos. La licencia explica cómo reutilizar la imagen. Las notas sobre la evidencia describen las incertidumbres.',
  mapCredits: 'Mapas por antigüedad',
  artCredits: 'Ilustraciones y siluetas',
  fossils: 'Fósiles y referencias',
  permalink: 'Enlace a este crédito',
  record: 'Abrir ficha del ejemplar',
  file: 'Abrir imagen',
};

export const aboutCopy: Record<LocaleCode, typeof en> = { en, es };
