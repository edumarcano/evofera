export type LocaleCode = 'en' | 'es';

export interface LocalizedText {
  en: string;
  /** Prepared for Phase 4 Spanish localization; omitted until translated. */
  es?: string;
}

export function resolveText(text: LocalizedText, locale: LocaleCode = 'en'): string {
  return (locale === 'es' ? text.es : undefined) ?? text.en;
}

export const uiCopyEn = {
  brand: {
    name: 'Evofera',
    subtitle: 'Ancient Earth · Feasibility Build',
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
    phaseNotice: 'Phase 0A Paleomap Prototype · Species collections arrive in Phase 1',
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
  },
  a11y: {
    mapRegionLabel: 'Interactive 2D Equal Earth paleomap of Late Cretaceous Earth (~70 Ma)',
    selectRegionPrefix: 'Select region:',
  },
} as const;
