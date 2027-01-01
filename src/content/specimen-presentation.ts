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

const ankylosaurus = '7a6afcb7b8f53efeb70a71cb817fff1252908562da036c1301c7e1e72d1a7a9f';
const ceratosaurus = '50a235426fa3fe4db45212ef6a87225b8e22096d6120c9b2a910ddeadc04e2d3';
const diplodocus = '8c5df8250778d2a01527382b9e463757ac40d67f68748b82e7debab49ffe7820';
const eodromaeus = '992f46340d917c66abcc2e97cc2cd6843dab26342606a56503baf43e9939b0a5';
const stegosaurus = '8d4ea604483ec041f1f3c4731b3859fe0026dd8f183c5047067f13591b8e98c5';
const eoraptor = 'ae1bfe9726936d7cdc47ca78eaa7bc6f0e77e42cc48d3557604fc52f7f736556';
const dryosaurus = 'db8bdbe295d825710d443eff9f500cbb35483637b4fcc1823edc8935fa162361';
const thescelosaurus = '4e7db4cd677ed34e557d570d862c2e719efa27faadf35549763c7b0f621c8b25';

// References below identify the bundle citations and specimen checks in each
// species' verification-report.json. Some reports describe an earlier draft.
const reviews: Partial<Record<string, { decision: Decision; title: Required<LocalizedText> }>> = {
  // Carpenter & Galton (2018) and PBDB 18916 support Quarry 5, Como Bluff
  // (Carbon County border, Wyoming); rounded point [-106.079, 41.879].
  'ypm-1876': {
    decision: { kind: 'reference', precision: 'county', digest: dryosaurus },
    title: { en: 'Holotype partial skeleton', es: 'Esqueleto parcial holotipo' },
  },
  // No public coordinates supplied for ACM 12370.
  'acm-12370': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred partial skeleton', es: 'Esqueleto parcial referido' },
  },
  // Boyd (2014) and PBDB 18697 support Doegie Creek, Niobrara County, Wyoming;
  // rounded point [-104.571, 43.272].
  'usnm-7757': {
    decision: { kind: 'reference', precision: 'county', digest: thescelosaurus },
    title: { en: 'Holotype postcranial skeleton', es: 'Esqueleto poscraneal holotipo' },
  },
  'usnm-7758': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred partial skeleton', es: 'Esqueleto parcial referido' },
  },
  'ncsm-15728': {
    decision: { kind: 'unmapped' },
    title: { en: 'Skull and skeleton (“Willo”)', es: 'Cráneo y esqueleto («Willo»)' },
  },
  'cm-78000': {
    decision: { kind: 'unmapped' },
    title: { en: 'Holotype partial skeleton', es: 'Esqueleto parcial holotipo' },
  },
  'cm-78001': {
    decision: { kind: 'unmapped' },
    title: { en: 'Paratype partial skeleton', es: 'Esqueleto parcial paratipo' },
  },
  'mrf-319': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred partial skeleton', es: 'Esqueleto parcial referido' },
  },
  'fmnh-pr-2296': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred limb bones', es: 'Huesos referidos de las extremidades' },
  },
  'cm-3018': {
    decision: { kind: 'unmapped' },
    title: { en: 'Holotype skeleton', es: 'Esqueleto holotipo' },
  },
  'cm-11162': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred skull', es: 'Cráneo referido' },
  },
  'cm-11338': {
    decision: { kind: 'unmapped' },
    title: { en: 'Juvenile skeleton', es: 'Esqueleto juvenil' },
  },
  'byuvp-2002': {
    decision: { kind: 'unmapped' },
    title: { en: 'Holotype forelimb elements', es: 'Elementos holotipo de las extremidades anteriores' },
  },
  'byuvp-9122': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred upper jaw', es: 'Maxilar superior referido' },
  },
  'fmnh-pr-3060': {
    decision: { kind: 'unmapped' },
    title: { en: 'Referred partial specimen', es: 'Espécimen parcial referido' },
  },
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
