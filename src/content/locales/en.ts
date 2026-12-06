import type { LocaleCode, LocalizedText } from '@/lib/schemas/science';

export type { LocaleCode, LocalizedText };

export function resolveText(text: LocalizedText, locale: LocaleCode = 'en'): string {
  return (locale === 'es' ? text.es : undefined) ?? text.en;
}

export const uiCopyEn = {
  brand: {
    name: 'Evofera',
    subtitle: 'Ancient Earth Atlas',
  },
  nav: {
    explore: { en: 'Ancient Earth', es: 'Tierra Antigua' } satisfies LocalizedText,
    ecosystems: { en: 'Ecosystems', es: 'Ecosistemas' } satisfies LocalizedText,
  },
  snapshot: {
    eraBadge: 'Late Cretaceous · Maastrichtian',
    modelAgePill: '~70 Ma Reconstruction',
    collectionContextNote: 'Western North America context: 68–66 Ma faunas',
  },
  controls: {
    zoomIn: 'Zoom in map',
    zoomOut: 'Zoom out map',
    resetView: 'Reset world view',
    focusLaramidia: 'Focus Western North America (Laramidia)',
    openProvenance: 'Data & Limitations',
    closePanel: 'Close panel',
    expandDetails: 'View scientific details',
    collapseDetails: 'Minimize panel',
  },
  regionPreview: {
    eyebrow: 'Maastrichtian Region Preview',
    mapModelLabel: 'Paleomap Slice',
    fossilWindowLabel: 'Target Collection Window',
    phaseNotice: 'Curated ~70 Ma plate frame paired with 68–66 Ma fauna context',
    precisionNote: 'Generalized continental corridor; does not depict pinpoint dinosaur habitats.',
  },
  provenance: {
    title: 'Scientific Provenance & Licensing',
    subtitle: 'Legal rights and scientific reliability are tracked independently.',
    scientificHeading: 'Scientific Basis & Limitations',
    legalHeading: 'Datasets & Legal Licenses',
    modelAgeField: 'Plate Model Age',
    stratigraphicField: 'Stratigraphic Equivalent',
    collectionField: 'Intended Fossil Context',
    projectionField: 'Cartographic Projection',
    resolutionField: 'DEM Grid Resolution',
    licenseLabel: 'License',
    statusLabel: 'Reliability Status',
    conceptIllustration: 'Concept Illustration',
    evidenceLabels: {
      observed: 'Observed',
      observedDesc: 'Directly documented specimen or measurement',
      inferred: 'Inferred',
      inferredDesc: 'Supported comparative or biomechanical interpretation',
      uncertain: 'Uncertain',
      uncertainDesc: 'Contested, incomplete, or unresolved evidence',
      model_reconstruction: 'Model Reconstruction',
      modelReconstructionDesc: 'Published plate-tectonic or paleogeographic synthesis',
    },
    verificationLabels: {
      verified: 'Verified Record',
      provisional: 'Provisional',
      placeholder: 'Concept Placeholder',
    },
  },
  a11y: {
    mapRegionLabel: 'Interactive 2D Equal Earth paleomap of Late Cretaceous Earth (~70 Ma)',
    selectRegionPrefix: 'Select region:',
  },
} as const;
