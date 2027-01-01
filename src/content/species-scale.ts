import type { LocalizedText } from '@/lib/schemas/science';

// Horizontal projections, rounded to 0.1 m from the reference scale bars.
// Neither axial body lengths nor standing heights. See docs/illustrations.md.
interface Profile {
  // Reviewed SVG bytes (CRLF normalized to LF) or raw WebP bytes.
  sha256: string;
  span: number;
  reference: { url: string; credit: string };
  note: LocalizedText;
  // Visible bounds in a 2000 px wide rendering, including the grounded foot.
  bounds: [left: number, right: number, ground: number, canvasHeight: number];
  mirror?: boolean;
}

function hartman(path: string) {
  return { url: `https://www.skeletaldrawing.com/${path}/`, credit: 'Scott Hartman' };
}

export const profiles: Readonly<Partial<Record<string, Profile>>> = {
  'anzu-wyliei': {
    sha256: '3f7c1b62da0b3e46209711b4e7c6be4e19dfef0137c77c8d1218b9c11bdbdec6',
    span: 2.9, bounds: [1, 1999, 1140, 1142],
    reference: hartman('theropods/anzu-wyliei'),
    note: {
      en: 'Measured from the bony outline in Scott Hartman’s reconstruction (2.86 m). The feathered tail fan may add slightly to total length.',
      es: 'Medido a partir del contorno óseo en la reconstrucción de Scott Hartman (2,86 m). El abanico de plumas de la cola puede sumar algo a la longitud total.',
    },
  },
  'thescelosaurus-neglectus': {
    sha256: '9cdc5fa1fd39a3dd554a0b6faf20189f8f2adfae16470ce5dc07b2f8689bfad4',
    span: 4, bounds: [1, 1998, 578, 579],
    reference: hartman('ornithischians/thescelosaurus-neglectus'),
    note: {
      en: 'Based on Scott Hartman’s lateral skeletal reconstruction of an adult individual.',
      es: 'Basado en la reconstrucción esquelética lateral de Scott Hartman de un individuo adulto.',
    },
  },
  'camarasaurus-lentus': {
    sha256: '97527e21794a03d45889f45f47f69aa61fa853d32003fc68366aee44f7e4f4af',
    span: 15, bounds: [78, 1972, 945, 953],
    reference: {
      url: 'https://commons.wikimedia.org/wiki/File:Camarasaurus_Size_Comparison_by_PaleoGeek.svg',
      credit: 'PaleoGeekSquared',
    },
    note: {
      en: 'Adult estimate from PaleoGeekSquared’s 1 m grid chart. Well-known CM 11338 was a much smaller juvenile.',
      es: 'Estimación adulta del gráfico con cuadrícula de 1 m de PaleoGeekSquared. El célebre ejemplar CM 11338 era un juvenil mucho más pequeño.',
    },
  },
  'dryosaurus-altus': {
    sha256: '11656319993cf3feaed40533bc00cea5b9b5c9bdd457c27fa9d0bac987f5b936',
    span: 3, bounds: [6, 1994, 645, 651], mirror: true,
    reference: {
      url: 'https://commons.wikimedia.org/wiki/File:Dryosaurus_Scale.svg',
      credit: 'Slate Weasel',
    },
    note: {
      en: 'Silhouette and 3 m scale reference depict the closely related Morrison species Dryosaurus elderae (mirrored to face left).',
      es: 'La silueta y la referencia de escala de 3 m representan a la especie estrechamente emparentada de Morrison Dryosaurus elderae (volteada hacia la izquierda).',
    },
  },
  'apatosaurus-louisae': {
    sha256: '5bc6bc3e6c907aa74d5a75aa24e89e2d3f19b83d8dafd98433c6181bb6fa1091',
    span: 21.8, bounds: [0, 1999, 435, 436],
    reference: hartman('sauropods-and-kin/apatosaurus-louisae'),
    note: {
      en: 'Based on Scott Hartman’s reconstruction. Exact whip-tail curvature varies between reconstructions.',
      es: 'Basado en la reconstrucción de Scott Hartman. La curvatura exacta de la cola de látigo varía entre reconstrucciones.',
    },
  },
  'torvosaurus-tanneri': {
    sha256: '231440074a9905fac3e3abf382eba523fa3c5d75aa684252eada9c7d9074297a',
    span: 8, bounds: [0, 1999, 727, 728],
    reference: hartman('theropods/torvosaurus-tanneri'),
    note: {
      en: 'Based on Scott Hartman’s reconstruction (~8.0 m). Larger referred estimates reach roughly 8.8–10 m.',
      es: 'Basado en la reconstrucción de Scott Hartman (~8,0 m). Estimaciones mayores referidas alcanzan unos 8,8–10 m.',
    },
  },
  'ceratosaurus-nasicornis': {
    sha256: '1308682a1bf431ee72d5358e2cf899b4a4ae541bfc21ba0b28e0b70845268348',
    span: 5.5, bounds: [0, 1999, 727, 728],
    reference: {
      url: 'https://www.deviantart.com/randomdinos/art/Ceratosaurus-nasicornis-skeletal-reconstruction.-879213641',
      credit: 'randomdinos',
    },
    note: {
      en: 'Scaled to the holotype USNM 4735 (613 mm femur, Sombathy et al., 2025) from randomdinos’s reconstruction of UMNH 5278 (760 mm femur). The silhouette has a slightly taller torso and downward-curved tail tip.',
      es: 'Escalado al holotipo USNM 4735 (fémur de 613 mm, Sombathy et al., 2025) a partir de la reconstrucción de randomdinos de UMNH 5278 (fémur de 760 mm). La silueta tiene un torso algo más alto y la punta de la cola curvada hacia abajo.',
    },
  },
  'pachycephalosaurus-wyomingensis': {
    sha256: '5f5a3b4cead518c51985d5eade130bf57ea44b53f7a282d7743e073ad2282ec0',
    span: 4.6, bounds: [7, 1992, 631, 639],
    reference: {
      url: 'https://commons.wikimedia.org/wiki/File:Pachycephalosaurus_wyomingensis_size_chart.png',
      credit: 'Megaraptor-The-Allo',
    },
    note: {
      en: 'Estimated from the 1 m gridlines in Megaraptor-The-Allo’s chart (cross-checked against Matt Martyniuk’s ~5 m AMNH 1696 scale chart). Complete postcranial skeletons are unknown, so total body length remains interpretive.',
      es: 'Estimado a partir de la cuadrícula de 1 m del gráfico de Megaraptor-The-Allo (contrastado con el gráfico de ~5 m de AMNH 1696 de Matt Martyniuk). No se conocen esqueletos poscraneales completos, por lo que la longitud total sigue siendo interpretativa.',
    },
  },
  'eodromaeus-murphi': {
    sha256: '6369b132b6a38dee85096ff7dafae1e2ba2e564b80a8d146c572f9b51e2240ff',
    span: 1.6, bounds: [27, 1959, 810, 828], mirror: true,
    reference: {
      url: 'https://www.deviantart.com/maurissauro/art/Eodromaeus-murphi-840797450',
      credit: 'Maurissauro',
    },
    note: {
      en: 'Estimated from the 20 cm scale bar in Maurissauro’s skeletal reconstruction (cross-checked with Martínez et al., 2011: 12 cm skull, 16 cm femur in PVSJ 562). Curved neck and tail shorten the horizontal span relative to the 1.77 m axial length.',
      es: 'Estimado con la barra de escala de 20 cm de la reconstrucción esquelética de Maurissauro (contrastado con Martínez et al., 2011: cráneo de 12 cm, fémur de 16 cm en PVSJ 562). El cuello y la cola curvados reducen la distancia horizontal frente a la longitud axial de 1,77 m.',
    },
  },
  'diplodocus-carnegii': {
    sha256: '1efeea9f3cb381fea8c9ba85db6b4dcadef94025100b20bbae82d8d6c96bbc66',
    span: 24.9, bounds: [4, 1995, 388, 390],
    reference: {
      url: 'https://svpow.com/papers-by-sv-powsketeers/taylor-et-al-2025-on-the-composition-on-the-carnegie-diplodocus/#attachment_23576',
      credit: 'Taylor et al. (2025), fig. 13',
    },
    note: {
      en: 'We matched the snout and planted feet to Scott Hartman’s reconstruction. The figure shows only part of the tail, so the tip’s position comes from the silhouette.',
      es: 'Usamos el hocico y las patas apoyadas en el suelo como referencias en la reconstrucción de Scott Hartman. La figura solo muestra parte de la cola, así que la posición de la punta se estimó a partir de la silueta.',
    },
  },
  'eoraptor-lunensis': {
    sha256: 'b45e51b674021eaa701e5ff367339d2c08954ec5115d8cf993de292cc38d83f4',
    span: 1.3, bounds: [16, 1988, 547, 561],
    reference: hartman('sauropods-and-kin/eoraptor-lunensis'),
    note: {
      en: 'Based on PVSJ 512. The original size chart used a larger estimate of 1.6 m.',
      es: 'Basado en PVSJ 512. El gráfico original usaba una estimación mayor, de 1,6 m.',
    },
  },
  'herrerasaurus-ischigualastensis': {
    sha256: 'a98c2030c7bd8b55b158e32cc79fb97cadefce0f43866d5f452ef05b92985ca6',
    span: 5.6, bounds: [2, 1998, 625, 626],
    reference: hartman('theropods/herrerasaurus-ischigualastensis'),
    note: {
      en: 'A large example. Smaller individuals are also known.',
      es: 'Un ejemplar grande. También se conocen individuos más pequeños.',
    },
  },
  'tyrannosaurus-rex': {
    sha256: '5a29379b4adc289690e62b0c2a0d73f05f89fc7b72192aa1e07599bc4aecbe5a',
    span: 11.7, bounds: [0, 1998, 641, 643],
    reference: hartman('theropods/tyrannosaurus-rex/sue'),
    note: {
      en: 'SUE (FMNH PR 2081) was about 12.3 m long. The curved tail shortens the horizontal span in the skeletal drawing.',
      es: 'SUE (FMNH PR 2081) medía unos 12,3 m de largo. La curva de la cola reduce la distancia horizontal en el dibujo del esqueleto.',
    },
  },
  'triceratops-horridus': {
    sha256: '3bf2a6fab11e2e940f2e3d96f0ae67243d8b6cdb5c41481037dfb6814dc2c934',
    span: 8, bounds: [2, 1999, 840, 841],
    reference: hartman('ornithischians/triceratops-horridus'),
    note: {
      en: 'The span starts at the tip of the forward horn, beyond the beak.',
      es: 'La distancia empieza en la punta del cuerno que sobresale del pico.',
    },
  },
  'edmontosaurus-annectens': {
    sha256: '1b7541884a490671f810e1c8eddb6e0fefb0bcc27ec1dc541ccbb88be2d7b28b',
    span: 12.1, bounds: [1, 1998, 665, 666],
    reference: hartman('ornithischians/edmontosaurus-annectens'),
    note: {
      en: 'A large example on four legs. The silhouette has a higher back than the skeletal drawing.',
      es: 'Un ejemplar grande a cuatro patas. La silueta tiene el lomo más alto que el dibujo del esqueleto.',
    },
  },
  'ankylosaurus-magniventris': {
    sha256: '07d1d1e06018ea6d5907b0ff977f432b33e587de7b766fa87bf886b4811232ec',
    span: 6.5, bounds: [0, 1999, 580, 581],
    reference: hartman('ornithischians/ankylosaurus-magniventris'),
    note: {
      en: 'This reconstruction of AMNH 5214 differs from Carpenter’s earlier estimate. The incomplete tail leaves room for several possible lengths.',
      es: 'Esta reconstrucción de AMNH 5214 difiere de la estimación anterior de Carpenter. La cola incompleta admite varias longitudes posibles.',
    },
  },
  'allosaurus-fragilis': {
    sha256: 'efc60a2128acc0bf99044cd82f51fb5a84a34f61c14a183df8cafd0684be5f64',
    span: 8.1, bounds: [0, 1999, 643, 645], mirror: true,
    reference: hartman('theropods/allosaurus-fragilis'),
    note: {
      en: 'The open jaws and stride differ from the pose in the skeletal drawing.',
      es: 'La abertura de las mandíbulas y la zancada difieren de la postura del dibujo del esqueleto.',
    },
  },
  'stegosaurus-stenops': {
    sha256: '73b9e15a733299656b0e112948cb315e19a5b1869e87bd0ed7d03a5b6e48584b',
    span: 6, bounds: [6, 1998, 810, 817],
    reference: hartman('ornithischians/stegosaurus-stenops'),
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
    method: 'We use scale bars in skeletal drawings to estimate the distance from the front of each animal to the tip of its tail. Posture changes this distance. The outlines cannot establish exact height.',
    reference: 'Skeletal reference',
  },
  es: {
    title: '¿Qué tamaño tenía {name}?',
    compare: 'A la misma escala',
    person: 'Persona · 1,7 m',
    overlay: 'Superponer',
    credits: 'Escala y créditos',
    guide: 'Distancia horizontal aproximada en metros',
    method: 'Usamos las escalas de los dibujos de esqueletos para estimar la distancia desde el extremo delantero de cada animal hasta la punta de la cola. La postura cambia esa distancia. Las siluetas no permiten determinar la altura exacta.',
    reference: 'Referencia del esqueleto',
  },
};
