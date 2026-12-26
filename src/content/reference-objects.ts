import type { LocalizedText, ReferenceObjectKey } from '@/lib/schemas/science';

export interface ReferenceObjectSpec {
  key: ReferenceObjectKey;
  label: LocalizedText;
  lengthM: number;
  heightM: number;
  massKg: number;
  note: LocalizedText;
}

/**
 * Approximate illustrative everyday reference objects for deterministic scale and
 * analogy widgets. Values are typical order-of-magnitude anchors, not exact specimen
 * measurements.
 */
export const REFERENCE_OBJECTS: Readonly<Record<ReferenceObjectKey, ReferenceObjectSpec>> = {
  house_cat: {
    key: 'house_cat',
    label: { en: 'House cat', es: 'Gato doméstico' },
    lengthM: 0.46,
    heightM: 0.24,
    massKg: 4,
    note: {
      en: 'Illustrative typical adult domestic cat (~4 kg).',
      es: 'Referencia ilustrativa de un gato doméstico adulto típico (~4 kg).',
    },
  },
  adult_human: {
    key: 'adult_human',
    label: { en: 'Adult human', es: 'Persona adulta' },
    lengthM: 0.5,
    heightM: 1.7,
    massKg: 70,
    note: {
      en: 'Illustrative typical adult human (~1.7 m tall, ~70 kg).',
      es: 'Referencia ilustrativa de una persona adulta típica (~1.7 m de altura, ~70 kg).',
    },
  },
  compact_car: {
    key: 'compact_car',
    label: { en: 'Compact car', es: 'Auto compacto' },
    lengthM: 4.3,
    heightM: 1.45,
    massKg: 1400,
    note: {
      en: 'Illustrative typical compact passenger car (~4.3 m long, ~1,400 kg).',
      es: 'Referencia ilustrativa de un auto compacto típico (~4.3 m de largo, ~1,400 kg).',
    },
  },
  pickup_truck: {
    key: 'pickup_truck',
    label: { en: 'Pickup truck', es: 'Camioneta pickup' },
    lengthM: 5.5,
    heightM: 1.9,
    massKg: 2300,
    note: {
      en: 'Illustrative typical light-duty pickup truck (~5.5 m long, ~2,300 kg).',
      es: 'Referencia ilustrativa de una camioneta pickup típica (~5.5 m de largo, ~2,300 kg).',
    },
  },
  city_bus: {
    key: 'city_bus',
    label: { en: 'City bus', es: 'Autobús urbano' },
    lengthM: 12,
    heightM: 3.1,
    massKg: 12000,
    note: {
      en: 'Illustrative standard single-deck transit bus (~12 m long, ~12,000 kg).',
      es: 'Referencia ilustrativa de un autobús urbano estándar (~12 m de largo, ~12,000 kg).',
    },
  },
};

export function getReferenceMetricValue(
  key: ReferenceObjectKey,
  metric: 'length_m' | 'height_m' | 'mass_kg'
): number {
  const spec = REFERENCE_OBJECTS[key];
  if (metric === 'length_m') return spec.lengthM;
  if (metric === 'height_m') return spec.heightM;
  return spec.massKg;
}
