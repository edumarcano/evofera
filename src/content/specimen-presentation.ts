import { PUBLISHED_SPECIES_BUNDLES } from '@/content/bundles';
import type { FossilSpecimenRecord, LocaleCode, LocalizedText } from '@/lib/schemas/science';

type Precision = 'county' | 'formation';
type Withheld = {
  kind: 'withheld';
  reason: 'review-required' | 'unsupported-point' | 'uncertain-association' | 'regional-proxy';
};
type Decision =
  | { kind: 'reference'; precision: Precision; digest: string }
  | Withheld
  | { kind: 'unmapped' };
type Location =
  | { kind: 'reference'; precision: Precision; coordinates: [number, number] }
  | Withheld
  | { kind: 'unmapped' };

const ankylosaurus = '6e74afb4c3bb10429c294645751ce48f8f92056fdaff61ac821b48c971011d68';
const ceratosaurus = '5150a5c9a91b5d44f27a2d8e55c39cc2afcdc021d7fda5701160ae55f652f26f';
const diplodocus = 'a03d64b97d6d66aa112553a0c6bd53753123be652e01a246cc0f6a77219cd504';
const eodromaeus = 'ea4c7dfd28e51f8488a9c5ab77d9a6536971fee15cac2c9c8a83101b32bd5d87';
const stegosaurus = '2d6fdc561f94ab3de59eab5de1d56cc1450451f21ed20b1e492a1350f35cf177';
const eoraptor = 'eaceba3635be7ec673e0b7d6c1155c4c8ff450d8071084fecf5a23fb3c7392d7';

// References below identify the bundle citations and specimen checks in each
// species' verification-report.json. Some reports describe an earlier draft.
const reviews: Partial<Record<string, { decision: Decision; title: Required<LocalizedText> }>> = {
  // Smithsonian, Sombathy Table 2, and PBDB 78829–78833 support Garden Park,
  // Fremont County. Coordinates [-105.224701, 38.539501] round cleanly.
  'usnm-4735': {
    decision: { kind: 'reference', precision: 'county', digest: ceratosaurus },
    title: { en: 'Holotype skeleton and horned skull', es: 'Esqueleto holotipo y cráneo con cuerno' },
  },
  // No public coordinates supplied for BYU 881-12893.
  'byu-881-12893': {
    decision: { kind: 'unmapped' },
    title: { en: 'Large referred skeleton', es: 'Gran esqueleto referido' },
  },
  // Exact Carter County coordinates are held by the Burpee Museum.
  'bmr-p2001-4-5': {
    decision: { kind: 'unmapped' },
    title: { en: 'Isolated skull dome', es: 'Cúpula craneal aislada' },
  },
  // PBDB collection 102380 (56324, occ 908663) supports Ischigualasto Formation
  // reference area only; rounded point [-67.936, -30.068].
  'pvsj-560': {
    decision: { kind: 'reference', precision: 'formation', digest: eodromaeus },
    title: { en: 'Holotype skeleton', es: 'Esqueleto holotipo' },
  },
  // Referred skeleton sharing PBDB collection 102380 rounded coordinates.
  'pvsj-562': {
    decision: { kind: 'reference', precision: 'formation', digest: eodromaeus },
    title: { en: 'Referred partial skeleton', es: 'Esqueleto parcial referido' },
  },
  // Brezinski & Kollar (2008) place Sheep Creek in Albany County, Wyoming.
  // PBDB collection 57897 (18803–18805) rounds to [-105.916, 42.152].
  'cm-84': {
    decision: { kind: 'reference', precision: 'county', digest: diplodocus },
    title: { en: 'Holotype neck and back skeleton', es: 'Esqueleto holotipo del cuello y la espalda' },
  },
  // Paratype material sharing PBDB collection 57897 rounded coordinates.
  // Individual quarry positions are unresolved.
  'cm-94': {
    decision: { kind: 'reference', precision: 'county', digest: diplodocus },
    title: { en: 'Paratype skeleton (composite mount)', es: 'Esqueleto paratipo (montaje compuesto)' },
  },
  // Chure & Loewen (2020) describe the nasals. The Morrison placeholder
  // has neither a verified collection locality nor a documented point source.
  'usnm-4734': {
    decision: { kind: 'withheld', reason: 'regional-proxy' },
    title: { en: 'Paired nasal bones', es: 'Los dos huesos nasales' },
  },
  // Arbour & Mallon (2017) place the holotype at Gilbert Creek, Garfield
  // County. The supplied point rounds the PBDB 68847 collection coordinates.
  'amnh-5895': {
    decision: { kind: 'reference', precision: 'county', digest: ankylosaurus },
    title: { en: 'Partial skull and neck armor', es: 'Cráneo parcial y armadura del cuello' },
  },
  // Arbour & Mallon support the Red Deer River, Scollard association and
  // rounded PBDB 18963–18965 point. Conflicting Montana entries are excluded.
  'amnh-5214': {
    decision: { kind: 'reference', precision: 'formation', digest: ankylosaurus },
    title: { en: 'Skull and tail club', es: 'Cráneo y maza caudal' },
  },
  // Arbour & Mallon and Carpenter support Alberta, conflicting with PBDB
  // 68854 in Montana. The bundle supplies no point.
  'cmn-8880': {
    decision: { kind: 'unmapped' },
    title: { en: 'Skull and left lower jaw', es: 'Cráneo y mitad izquierda de la mandíbula' },
  },
  // Drumheller et al. (2022) support Slope County. The PBDB points belong
  // to other specimens and the supplied county point lacks a cited source.
  'ndgs-2000': {
    decision: { kind: 'withheld', reason: 'unsupported-point' },
    title: { en: 'Dakota’s preserved skin', es: 'La piel conservada de Dakota' },
  },
  // AMNH 47798 records Niobrara and historical Converse. No point source
  // was matched in this record. The shared pair alone cannot establish one.
  'amnh-5060': {
    decision: { kind: 'withheld', reason: 'unsupported-point' },
    title: { en: 'Partial skeleton with skin', es: 'Esqueleto parcial con piel' },
  },
  // PBDB 56334–56338 represent one Ischigualasto collection. Its rounded
  // point supports formation context only, with no independent site check.
  'pvsj-512': {
    decision: { kind: 'reference', precision: 'formation', digest: eoraptor },
    title: { en: 'Skull and leg bones', es: 'Cráneo y huesos de la pata' },
  },
  // PBDB 61827 links the humerus but supplies no locality or coordinates.
  // The park proxy and taxon-level formation cannot locate this specimen.
  'pvsj-407': {
    decision: { kind: 'withheld', reason: 'regional-proxy' },
    title: { en: 'Humerus', es: 'Húmero' },
  },
  // Galton supports Garden Park. PBDB 18740 supplies the rounded Morrison
  // collection point, without establishing a particular quarry.
  'usnm-4934': {
    decision: { kind: 'reference', precision: 'formation', digest: stegosaurus },
    title: { en: 'Skeleton with 17 plates', es: 'Esqueleto con 17 placas' },
  },
  // Maidment et al. (2015) place Sophie near Shell. The published pair
  // corrects the draft rounding against TIGERweb Big Horn County 56003.
  'nhmuk-pv-r36730': {
    decision: { kind: 'reference', precision: 'county', digest: stegosaurus },
    title: { en: 'Sophie’s skeleton and plates', es: 'El esqueleto y las placas de Sophie' },
  },
  // TIGERweb 56027 supports a Niobrara internal point. The Smithsonian ARK
  // did not establish this specimen's historical Converse County assignment.
  'usnm-2100': {
    decision: { kind: 'withheld', reason: 'uncertain-association' },
    title: { en: 'Skull with brow horns', es: 'Cráneo con cuernos sobre los ojos' },
  },
  // Farlow et al. (1995) describe MOR 555. The cross-reference needs
  // catalog confirmation and the broader Montana evidence supplies no point.
  'usnm-555000': {
    decision: { kind: 'withheld', reason: 'unsupported-point' },
    title: { en: 'Wankel rex skeleton', es: 'Esqueleto del Wankel rex' },
  },
  // Brochu documents Sue. South Dakota context and PBDB 19018/61867
  // provide no specimen-linked county point.
  'fmnh-pr-2081': {
    decision: { kind: 'withheld', reason: 'unsupported-point' },
    title: { en: 'Sue’s skull and skeleton', es: 'El cráneo y el esqueleto de Sue' },
  },
  // Schweitzer et al. (2005) identify the tissue sample. The census places
  // B-rex in Montana but does not substantiate this county point.
  'mor-1125': {
    decision: { kind: 'withheld', reason: 'unsupported-point' },
    title: { en: 'B-rex hindlimb bones', es: 'Huesos de las patas traseras de B-rex' },
  },
};

function reviewFor(specimen: FossilSpecimenRecord) {
  const review = reviews[specimen.id];
  const bundle = PUBLISHED_SPECIES_BUNDLES.find((b) => b.speciesSlug === specimen.speciesSlug);
  const record = bundle?.specimens.find((s) => s.id === specimen.id);
  if (!review || !record || record.catalogNumber !== specimen.catalogNumber) return;
  if (review.decision.kind === 'reference' && (
    bundle?.localizedBundleDigest !== review.decision.digest ||
    record.localityPrecision !== review.decision.precision ||
    specimen.localityPrecision !== review.decision.precision ||
    !record.coordinatesLonLat ||
    record.coordinatesLonLat.some((value, i) => value !== specimen.coordinatesLonLat?.[i])
  )) return;
  return review;
}

export function locationFor(specimen: FossilSpecimenRecord): Location {
  const decision = reviewFor(specimen)?.decision;
  if (decision?.kind === 'reference' && specimen.coordinatesLonLat) {
    return { kind: 'reference', precision: decision.precision, coordinates: [...specimen.coordinatesLonLat] };
  }
  if (decision?.kind === 'withheld') return { ...decision };
  if (decision?.kind === 'unmapped' && specimen.localityPrecision === 'unmapped' && !specimen.coordinatesLonLat) {
    return { kind: 'unmapped' };
  }
  return { kind: 'withheld', reason: 'review-required' };
}

const statusLabels: Record<Precision | 'withheld' | 'unmapped', Required<LocalizedText>> = {
  county: { en: 'County reference area', es: 'Área de referencia del condado' },
  formation: { en: 'Formation reference area', es: 'Área de referencia de la formación' },
  withheld: { en: 'Location withheld pending verification', es: 'Ubicación oculta hasta su verificación' },
  unmapped: { en: 'No coordinates available', es: 'Sin coordenadas disponibles' },
};

const repositories: Partial<Record<string, Required<LocalizedText>>> = {
  'usnm-4734': {
    en: 'Smithsonian National Museum of Natural History (catalog attribution pending verification)',
    es: 'Smithsonian National Museum of Natural History (atribución de catálogo pendiente de verificación)',
  },
  'pvsj-512': {
    en: 'PVSJ (institutional attribution pending independent verification)',
    es: 'PVSJ (atribución institucional pendiente de verificación independiente)',
  },
  'pvsj-407': {
    en: 'Museo de Ciencias Naturales, Universidad Nacional de San Juan (attribution unverified)',
    es: 'Museo de Ciencias Naturales, Universidad Nacional de San Juan (atribución sin verificar)',
  },
};

const formations: Partial<Record<string, Required<LocalizedText>>> = {
  Unverified: { en: 'Unverified', es: 'Sin verificar' },
  'Morrison Formation (regional context only)': {
    en: 'Morrison Formation (regional context only)',
    es: 'Formación Morrison (solo como contexto regional)',
  },
  'Morrison': { en: 'Morrison Formation', es: 'Formación Morrison' },
  'Morrison Formation': { en: 'Morrison Formation', es: 'Formación Morrison' },
  'Hell Creek': { en: 'Hell Creek Formation', es: 'Formación Hell Creek' },
  'Hell Creek Formation': { en: 'Hell Creek Formation', es: 'Formación Hell Creek' },
  'Lance Formation': { en: 'Lance Formation', es: 'Formación Lance' },
  'Ischigualasto': { en: 'Ischigualasto Formation', es: 'Formación Ischigualasto' },
  'Ischigualasto Formation': { en: 'Ischigualasto Formation', es: 'Formación Ischigualasto' },
};

const herrerasaurusContext: Required<LocalizedText> = {
  en: 'Ischigualasto Formation (species context only)',
  es: 'Formación Ischigualasto (solo como contexto de la especie)',
};

export function specimenPresentation(specimen: FossilSpecimenRecord, locale: LocaleCode) {
  const location = locationFor(specimen);
  const status = location.kind === 'reference' ? location.precision : location.kind;
  return {
    title: reviewFor(specimen)?.title[locale] ?? specimen.nickname ?? specimen.catalogNumber,
    repository: repositories[specimen.id]?.[locale] ?? specimen.repository,
    formation: specimen.id === 'pvsj-407' && specimen.formation === 'Ischigualasto Formation'
      ? herrerasaurusContext[locale]
      : formations[specimen.formation]?.[locale] ?? specimen.formation,
    status: statusLabels[status][locale],
  };
}
