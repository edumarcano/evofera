import type { LocalizedText } from '@/lib/schemas/science';

// Horizontal projections, rounded to 0.1 m from the reference scale bars.
// Neither axial body lengths nor standing heights. See docs/illustrations.md.
interface Profile {
  // Reviewed SVG bytes with CRLF normalized to LF.
  svgSha256: string;
  span: number;
  reference: string;
  note: LocalizedText;
  // Visible bounds in a 2000 px wide rendering, including the grounded foot.
  bounds: [left: number, right: number, ground: number, canvasHeight: number];
  mirror?: boolean;
}

export const profiles: Readonly<Partial<Record<string, Profile>>> = {
  'eoraptor-lunensis': {
    svgSha256: 'b45e51b674021eaa701e5ff367339d2c08954ec5115d8cf993de292cc38d83f4',
    span: 1.3, bounds: [16, 1988, 547, 561],
    reference: 'sauropods-and-kin/eoraptor-lunensis',
    note: {
      en: 'Based on PVSJ 512. The original size chart used a larger estimate of 1.6 m.',
      es: 'Basado en PVSJ 512. El gráfico original usaba una estimación mayor, de 1,6 m.',
    },
  },
  'herrerasaurus-ischigualastensis': {
    svgSha256: 'a98c2030c7bd8b55b158e32cc79fb97cadefce0f43866d5f452ef05b92985ca6',
    span: 5.6, bounds: [2, 1998, 625, 626],
    reference: 'theropods/herrerasaurus-ischigualastensis',
    note: {
      en: 'A large example. Smaller individuals are also known.',
      es: 'Un ejemplar grande. También se conocen individuos más pequeños.',
    },
  },
  'tyrannosaurus-rex': {
    svgSha256: '5a29379b4adc289690e62b0c2a0d73f05f89fc7b72192aa1e07599bc4aecbe5a',
    span: 11.7, bounds: [0, 1998, 641, 643],
    reference: 'theropods/tyrannosaurus-rex/sue',
    note: {
      en: 'SUE (FMNH PR 2081) was about 12.3 m long. The curved tail shortens the horizontal span in the skeletal drawing.',
      es: 'SUE (FMNH PR 2081) medía unos 12,3 m de largo. La curva de la cola reduce la distancia horizontal en el dibujo del esqueleto.',
    },
  },
  'triceratops-horridus': {
    svgSha256: '3bf2a6fab11e2e940f2e3d96f0ae67243d8b6cdb5c41481037dfb6814dc2c934',
    span: 8, bounds: [2, 1999, 840, 841],
    reference: 'ornithischians/triceratops-horridus',
    note: {
      en: 'The span starts at the tip of the forward horn, beyond the beak.',
      es: 'La distancia empieza en la punta del cuerno que sobresale del pico.',
    },
  },
  'edmontosaurus-annectens': {
    svgSha256: '1b7541884a490671f810e1c8eddb6e0fefb0bcc27ec1dc541ccbb88be2d7b28b',
    span: 12.1, bounds: [1, 1998, 665, 666],
    reference: 'ornithischians/edmontosaurus-annectens',
    note: {
      en: 'A large example on four legs. The silhouette has a higher back than the skeletal drawing.',
      es: 'Un ejemplar grande a cuatro patas. La silueta tiene el lomo más alto que el dibujo del esqueleto.',
    },
  },
  'ankylosaurus-magniventris': {
    svgSha256: '07d1d1e06018ea6d5907b0ff977f432b33e587de7b766fa87bf886b4811232ec',
    span: 6.5, bounds: [0, 1999, 580, 581],
    reference: 'ornithischians/ankylosaurus-magniventris',
    note: {
      en: 'This reconstruction of AMNH 5214 differs from Carpenter’s earlier estimate. The incomplete tail leaves room for several possible lengths.',
      es: 'Esta reconstrucción de AMNH 5214 difiere de la estimación anterior de Carpenter. La cola incompleta admite varias longitudes posibles.',
    },
  },
  'allosaurus-fragilis': {
    svgSha256: 'efc60a2128acc0bf99044cd82f51fb5a84a34f61c14a183df8cafd0684be5f64',
    span: 8.1, bounds: [0, 1999, 643, 645], mirror: true,
    reference: 'theropods/allosaurus-fragilis',
    note: {
      en: 'The open jaws and stride differ from the pose in the skeletal drawing.',
      es: 'La abertura de las mandíbulas y la zancada difieren de la postura del dibujo del esqueleto.',
    },
  },
  'stegosaurus-stenops': {
    svgSha256: '73b9e15a733299656b0e112948cb315e19a5b1869e87bd0ed7d03a5b6e48584b',
    span: 6, bounds: [6, 1998, 810, 817],
    reference: 'ornithischians/stegosaurus-stenops',
    note: {
      en: 'Sophie (NHMUK PV R36730) was still growing. Larger individuals are known.',
      es: 'Sophie (NHMUK PV R36730) aún estaba creciendo. Se conocen individuos más grandes.',
    },
  },
};

export const scaleCopy = {
  en: {
    title: 'How big was {name}?',
    compare: 'At the same scale',
    person: 'Person · 1.7 m',
    overlay: 'Overlay',
    credits: 'Scale & credits',
    guide: 'Approximate horizontal span in metres',
    method: 'Each profile spans the same distance as its example in Scott Hartman’s skeletal drawings. Posture changes the span. The outlines illustrate proportions and cannot establish exact height.',
    reference: 'Skeletal reference',
  },
  es: {
    title: '¿Qué tamaño tenía {name}?',
    compare: 'A la misma escala',
    person: 'Persona · 1,7 m',
    overlay: 'Superponer',
    credits: 'Escala y créditos',
    guide: 'Distancia horizontal aproximada en metros',
    method: 'Cada perfil abarca la misma distancia que su ejemplo en los dibujos de esqueletos de Scott Hartman. La postura afecta a esa distancia. Las siluetas ilustran las proporciones y no permiten determinar la altura exacta.',
    reference: 'Referencia del esqueleto',
  },
};
