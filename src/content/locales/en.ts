import type {
  LocaleCode,
  LocalizedText,
  SpeciesCollectionSummary,
} from '@/lib/schemas/science';

export type { LocaleCode, LocalizedText };

export function resolveText(text: LocalizedText, locale: LocaleCode = 'en'): string {
  return (locale === 'es' ? text.es : undefined) ?? text.en;
}

export interface UiCopy {
  brand: {
    name: string;
    subtitle: string;
  };
  localeSwitcher: {
    switchLabel: string;
    enLabel: string;
    esLabel: string;
    enAria: string;
    esAria: string;
  };
  nav: {
    explore: LocalizedText;
    ecosystems: LocalizedText;
    species: LocalizedText;
    fossilRecord: LocalizedText;
    about: LocalizedText;
  };
  diets: Record<SpeciesCollectionSummary['dietCategory'], LocalizedText>;
  header: {
    primaryNavAria: string;
    mobileNavAria: string;
    openMenu: string;
    closeMenu: string;
    compactSources: string;
    sourcesAria: string;
  };
  snapshot: {
    eraBadge: string;
    modelAgePill: string;
    modelReconstructionSuffix: string;
    collectionContextNote: string;
  };
  controls: {
    zoomIn: string;
    zoomOut: string;
    resetView: string;
    focusLaramidia: string;
    openProvenance: string;
    closePanel: string;
    expandDetails: string;
    collapseDetails: string;
  };
  map: {
    projectionBadge: string;
    modelCoastlinesSuffix: string;
    zoomLabel: string;
  };
  regionPreview: {
    eyebrow: string;
    mapModelLabel: string;
    fossilWindowLabel: string;
    phaseNotice: string;
    precisionNote: string;
    selectRegionAction: string;
    focusRegionAction: string;
    openRegionCta: string;
    openExhibition: string;
    featuredSpeciesPrefix: string;
    featuredSpeciesSuffix: string;
    speciesCountSuffix: string;
    drawerAriaSuffix: string;
    mobileSheetAriaSuffix: string;
    sheetExplore: string;
    sheetFullView: string;
    sheetPeek: string;
    switchSheetAriaPrefix: string;
    sheetStateLabels: {
      peek: string;
      half: string;
      expanded: string;
    };
    tapExploreHint: string;
    closeDrawerAria: string;
  };
  collectionCard: {
    keyTraitLabel: string;
    paleoecologyLabel: string;
    evidenceAndCredits: string;
    readStory: string;
    openStoryAria: string;
    artworkAttributionLabel: string;
    silhouetteLabel: string;
  };
  exhibition: {
    notFound: string;
    returnToMap: string;
    backToMapPrefix: string;
    taxaCountLabel: string;
    paleoCorridorSuffix: string;
    featuredDinosaursHeading: string;
    cardProvenanceSubheading: string;
    sectionAriaLabel: string;
  };
  provenance: {
    title: string;
    subtitle: string;
    scientificHeading: string;
    legalHeading: string;
    modelAgeField: string;
    stratigraphicField: string;
    collectionField: string;
    projectionField: string;
    resolutionField: string;
    licenseLabel: string;
    statusLabel: string;
    conceptIllustration: string;
    sourceRecordPrefix: string;
    paleomapSuffix: string;
    projectionValue: string;
    evidenceLabels: {
      observed: string;
      observedDesc: string;
      inferred: string;
      inferredDesc: string;
      uncertain: string;
      uncertainDesc: string;
      model_reconstruction: string;
      modelReconstructionDesc: string;
    };
    verificationLabels: {
      verified: string;
      provisional: string;
      placeholder: string;
    };
  };
  story: {
    openStoryCta: string;
    overviewHeading: string;
    dossierHeading: string;
    keyTraitLabel: string;
    paleoecologyLabel: string;
    strataWindowLabel: string;
    cladeLabel: string;
    dietLabel: string;
    regionsLabel: string;
    chapterPrefix: string;
    chaptersCountSuffix: string;
    chaptersAriaLabel: string;
    evidenceButton: string;
    dossierEvidenceButton: string;
    backToRegion: string;
    backToMap: string;
    notFoundTitle: string;
    notFoundBody: string;
    returnHome: string;
    fallbackNoticeTitle: string;
    fallbackNoticeBody: string;
    noAdditionalNotes: string;
    drawer: {
      title: string;
      subtitle: string;
      scientificSectionTitle: string;
      mediaSectionTitle: string;
      claimsHeading: string;
      evidenceBasisLabel: string;
      citationsHeading: string;
      noMediaAttached: string;
      legalRightsHeading: string;
      mediaScienceHeading: string;
      silhouetteHeading: string;
      creatorLabel: string;
      attributionLabel: string;
      sourceRecordLabel: string;
      derivativesYes: string;
      derivativesNo: string;
      closeLabel: string;
    };
    chapterKinds: {
      narrative: string;
      comparison: string;
      evidence_breakdown: string;
      timeline_sequence: string;
      ontogeny: string;
      biomechanics: string;
      ecology: string;
      fossil_evidence: string;
      adaptive_trait: string;
    };
    fields: {
      preservedElements: string;
      inferredElements: string;
      uncertainQuestions: string;
      estimatedSize: string;
      method: string;
      coexistingTaxa: string;
      linkedSpecies: string;
      recoveredSummary: string;
      reconstructedSummary: string;
      specimensHeading: string;
      specimenPendingLabel: string;
      traitName: string;
      evolutionaryContext: string;
    };
    navigation: {
      whyWeKnowThis: string;
      claimSingular: string;
      claimPlural: string;
      jumpToChapterAria: string;
      jumpToFossils: string;
      bonusFactsHeading: string;
      nextHeading: string;
      nextSubtitle: string;
      exploreFossilRecord: string;
      exploreFossilRecordDesc: string;
    };
    widgets: {
      illustrativeComparison: string;
      referenceLabel: string;
      scaleUpperRangeLabel: string;
      studyMethodsToggle: string;
      detailedStageNotesToggle: string;
      approximateLocation: string;
      uncertainDebateLabel: string;
      revealTapHint: string;
      revealHideHint: string;
      revealModes: {
        question: string;
        fun_fact: string;
        closer_look: string;
        bonus_note: string;
      };
      completenessStatuses: {
        recovered: string;
        partial: string;
        missing: string;
        unknown: string;
      };
      skeletalZones: {
        skull: string;
        jaw_teeth: string;
        neck: string;
        trunk_back: string;
        tail: string;
        forelimbs: string;
        hindlimbs: string;
        armor_integument: string;
      };
      sourcesCountSuffix: string;
    };
  };
  fossilRecord: {
    eyebrow: string;
    title: string;
    caveat: string;
    filterHeading: string;
    filterAll: string;
    macrostratLabel: string;
    macrostratAttribution: string;
    directoryHeading: string;
    colocatedHeading: string;
    colocatedNotice: string;
    inspectSpecimenCta: string;
    readSpeciesStoryCta: string;
    backToStory: string;
    backToRegion: string;
    backToMap: string;
    zoomIn: string;
    zoomOut: string;
    resetView: string;
    openSheetExplore: string;
    openSheetExpanded: string;
    openSheetPeek: string;
    loadingMap: string;
    specimensCountSuffix: string;
    directoryAriaLabel: string;
    inspectorAriaLabel: string;
    mobileSheetAriaLabel: string;
    mapCanvasAriaLabel: string;
    tabsAriaLabel: string;
    switchSheetAriaPrefix: string;
    mapFallbackNotice: string;
    tabs: {
      found: string;
      reconstructed: string;
      reveals: string;
      sources: string;
    };
    precisionLabels: {
      county: string;
      formation: string;
      verified_site: string;
      unmapped: string;
    };
    fields: {
      repository: string;
      formation: string;
      locality: string;
      ageRange: string;
      coordinates: string;
      coordinatesUnavailable: string;
      precision: string;
    };
  };
  timeline: {
    ariaLabel: string;
    epochShortLabels: Record<number, string>;
  };
  search: {
    buttonLabel: string;
    shortcutHint: string;
    dialogTitle: string;
    placeholder: string;
    clearLabel: string;
    closeLabel: string;
    emptyPrompt: string;
    noResults: string;
    groups: {
      epochs: string;
      regions: string;
      species: string;
      specimens: string;
    };
  };
  about: {
    eyebrow: string;
    shortBadge: string;
    title: string;
    intro: string;
    backToMap: string;
    principlesHeading: string;
    principles: ReadonlyArray<{ title: string; body: string }>;
    snapshotsHeading: string;
    mediaHeading: string;
    specimensHeading: string;
    openMapPrefix: string;
    openMapSuffix: string;
  };
  a11y: {
    mapRegionLabelPrefix: string;
    selectRegionPrefix: string;
  };
}

const SHARED_NAV: UiCopy['nav'] = {
  explore: { en: 'Ancient Earth', es: 'Tierra Antigua' },
  ecosystems: { en: 'Ecosystems', es: 'Ecosistemas' },
  species: { en: 'Species', es: 'Especies' },
  fossilRecord: { en: 'Fossil Record', es: 'Registro Fósil' },
  about: { en: 'About', es: 'Acerca de' },
};

const SHARED_DIETS: UiCopy['diets'] = {
  carnivore: { en: 'Carnivore', es: 'Carnívoro' },
  herbivore: { en: 'Herbivore', es: 'Herbívoro' },
  omnivore: { en: 'Omnivore', es: 'Omnívoro' },
  unknown: { en: 'Unknown', es: 'Desconocido' },
};

export const uiCopyEn: UiCopy = {
  brand: {
    name: 'Evofera',
    subtitle: 'Ancient Earth Atlas',
  },
  localeSwitcher: {
    switchLabel: 'Language',
    enLabel: 'EN',
    esLabel: 'ES',
    enAria: 'Switch language to English',
    esAria: 'Switch language to Spanish',
  },
  nav: SHARED_NAV,
  diets: SHARED_DIETS,
  header: {
    primaryNavAria: 'Primary navigation',
    mobileNavAria: 'Mobile navigation',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    compactSources: 'Sources',
    sourcesAria: 'Data & Limitations',
  },
  snapshot: {
    eraBadge: 'Late Cretaceous · Maastrichtian',
    modelAgePill: '~70 Ma Reconstruction',
    modelReconstructionSuffix: 'Ma Reconstruction',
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
  map: {
    projectionBadge: 'Equal Earth (EPSG:8857)',
    modelCoastlinesSuffix: 'Ma + PBDB Coastlines',
    zoomLabel: 'Zoom',
  },
  regionPreview: {
    eyebrow: 'Maastrichtian Region Preview',
    mapModelLabel: 'Paleomap Slice',
    fossilWindowLabel: 'Target Collection Window',
    phaseNotice: 'Curated ~70 Ma plate frame paired with 68–66 Ma fauna context',
    precisionNote: 'Generalized continental corridor; does not depict pinpoint dinosaur habitats.',
    selectRegionAction: 'Select',
    focusRegionAction: 'Focus',
    openRegionCta: 'Open Full Regional Exhibition',
    openExhibition: 'Open Full Regional Exhibition',
    featuredSpeciesPrefix: '',
    featuredSpeciesSuffix: 'Featured Species',
    speciesCountSuffix: 'Species',
    drawerAriaSuffix: 'regional collection',
    mobileSheetAriaSuffix: 'mobile collection sheet',
    sheetExplore: 'Explore',
    sheetFullView: 'Full View',
    sheetPeek: 'Peek',
    switchSheetAriaPrefix: 'Switch sheet view (current:',
    sheetStateLabels: {
      peek: 'peek',
      half: 'half',
      expanded: 'expanded',
    },
    tapExploreHint: 'Tap Explore ↑',
    closeDrawerAria: 'Close panel',
  },
  collectionCard: {
    keyTraitLabel: 'Key trait: ',
    paleoecologyLabel: 'Paleoecology: ',
    evidenceAndCredits: 'Evidence & Credits',
    readStory: 'Read Story',
    openStoryAria: 'Open story for',
    artworkAttributionLabel: 'Artwork attribution: ',
    silhouetteLabel: 'Silhouette: ',
  },
  exhibition: {
    notFound: 'Region not found',
    returnToMap: 'Return to Ancient Earth',
    backToMapPrefix: 'Back to Ancient Earth',
    taxaCountLabel: 'Verified Regional Taxa',
    paleoCorridorSuffix: 'Paleogeographic Corridor',
    featuredDinosaursHeading: 'Featured {era} Dinosaurs',
    cardProvenanceSubheading:
      'Each card tracks legal media licensing separately from scientific reliability and cites primary sources.',
    sectionAriaLabel: 'Species exhibition',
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
    sourceRecordPrefix: 'Source record',
    paleomapSuffix: '(PALEOMAP)',
    projectionValue: 'Equal Earth (EPSG:8857)',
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
  story: {
    openStoryCta: 'Read Story',
    overviewHeading: 'Species Story Overview',
    dossierHeading: 'Verified Species Dossier',
    keyTraitLabel: 'Distinguishing Trait',
    paleoecologyLabel: 'Paleoecological Context',
    strataWindowLabel: 'Stratigraphic Range',
    cladeLabel: 'Clade',
    dietLabel: 'Dietary Guild',
    regionsLabel: 'Regional Faunas',
    chapterPrefix: 'Chapter',
    chaptersCountSuffix: 'Story Chapters',
    chaptersAriaLabel: 'Species story chapters',
    evidenceButton: 'Chapter Evidence & Credits',
    dossierEvidenceButton: 'Dossier Evidence & Credits',
    backToRegion: 'Back to Region',
    backToMap: 'Back to Ancient Earth',
    notFoundTitle: 'Species not found',
    notFoundBody: 'No species record matches this route in the current curated atlas.',
    returnHome: 'Return to Ancient Earth',
    fallbackNoticeTitle: 'Full multi-chapter narrative forthcoming',
    fallbackNoticeBody:
      'Detailed story chapters for this taxon are being authored and verified in the next release. Curated scientific summary, fossil context, and media provenance remain inspectable below.',
    noAdditionalNotes: 'No additional notes recorded.',
    drawer: {
      title: 'Evidence & Media Provenance',
      subtitle: 'Scientific claims and legal media rights are documented independently.',
      scientificSectionTitle: 'Scientific Evaluation & Citations',
      mediaSectionTitle: 'Media Legal Rights & Provenance',
      claimsHeading: 'Chapter Claims',
      evidenceBasisLabel: 'Evidence Basis',
      citationsHeading: 'Primary Citations',
      noMediaAttached:
        'This chapter presents text and structured evidence without an attached visual asset.',
      legalRightsHeading: 'Legal Licensing & Attribution',
      mediaScienceHeading: 'Visual Reconstruction Reliability',
      silhouetteHeading: 'Taxonomic Silhouette Provenance',
      creatorLabel: 'Creator',
      attributionLabel: 'Attribution',
      sourceRecordLabel: 'Source Record',
      derivativesYes: 'Derivatives permitted under stated license',
      derivativesNo: 'Derivatives restricted',
      closeLabel: 'Close evidence drawer',
    },
    chapterKinds: {
      narrative: 'Natural History Narrative',
      comparison: 'Comparative Anatomy & Metrics',
      evidence_breakdown: 'Evidence & Uncertainty Breakdown',
      timeline_sequence: 'Evolutionary & Stratigraphic Sequence',
      ontogeny: 'Ontogeny & Growth Series',
      biomechanics: 'Biomechanics & Functional Morphology',
      ecology: 'Coexisting Fauna & Paleoecology',
      fossil_evidence: 'Fossil Record & Specimens',
      adaptive_trait: 'Key Adaptive Trait',
    },
    fields: {
      preservedElements: 'Directly Preserved Evidence',
      inferredElements: 'Supported Inferences',
      uncertainQuestions: 'Open Scientific Questions',
      estimatedSize: 'Estimated Size',
      method: 'Analytical Method',
      coexistingTaxa: 'Coexisting Community Context',
      linkedSpecies: 'Explore Coexisting Species',
      recoveredSummary: 'Recovered Fossil Material',
      reconstructedSummary: 'Reconstructed Elements',
      specimensHeading: 'Referenced Specimens',
      specimenPendingLabel: 'Catalog reference (specimen record pending)',
      traitName: 'Adaptive Trait',
      evolutionaryContext: 'Evolutionary Context',
    },
    navigation: {
      whyWeKnowThis: 'Why do we know this?',
      claimSingular: 'claim',
      claimPlural: 'claims',
      jumpToChapterAria: 'Jump to story section',
      jumpToFossils: 'Fossil Map',
      bonusFactsHeading: 'Quick discoveries',
      nextHeading: 'What to explore next',
      nextSubtitle: 'Keep following the evidence across species and museum localities.',
      exploreFossilRecord: 'Explore Fossil Record',
      exploreFossilRecordDesc: 'Inspect curated museum specimens on a modern map.',
    },
    widgets: {
      illustrativeComparison: 'Illustrative comparison',
      referenceLabel: 'Reference',
      scaleUpperRangeLabel: 'upper estimate',
      studyMethodsToggle: 'Study methods & raw values',
      detailedStageNotesToggle: 'Detailed stage notes',
      approximateLocation: 'Approximate location · see Fossil Map',
      uncertainDebateLabel: 'Active debate / uncertain assignment',
      revealTapHint: 'Tap to reveal',
      revealHideHint: 'Tap to hide',
      revealModes: {
        question: 'Quick question',
        fun_fact: 'Did you know?',
        closer_look: 'Closer look',
        bonus_note: 'Bonus note',
      },
      completenessStatuses: {
        recovered: 'Recovered',
        partial: 'Partial',
        missing: 'Missing',
        unknown: 'Unknown',
      },
      skeletalZones: {
        skull: 'Skull',
        jaw_teeth: 'Jaw & teeth',
        neck: 'Neck',
        trunk_back: 'Trunk & back',
        tail: 'Tail',
        forelimbs: 'Forelimbs',
        hindlimbs: 'Hindlimbs',
        armor_integument: 'Skin / armor',
      },
      sourcesCountSuffix: 'cited',
    },
  },
  fossilRecord: {
    eyebrow: 'Modern Locality & Museum Explorer',
    title: 'Evofera Fossil Record',
    caveat:
      'Coordinates show modern museum and county/formation discovery localities—not ancient prehistoric habitats or single-bed coexistence.',
    filterHeading: 'Filter by Species',
    filterAll: 'All Taxa',
    macrostratLabel: 'Macrostrat Geology',
    macrostratAttribution:
      'Basemap © OpenFreeMap / OpenMapTiles / OSM · Geology © Macrostrat, CC BY 4.0',
    directoryHeading: 'Verified Specimens',
    colocatedHeading: 'Co-located County Centroid Records',
    colocatedNotice:
      'Multiple specimens share this county centroid where exact quarry coordinates are withheld.',
    inspectSpecimenCta: 'Inspect on Fossil Record Map',
    readSpeciesStoryCta: 'Read Species Story',
    backToStory: 'Back to Species Story',
    backToRegion: 'Back to Region',
    backToMap: 'Back to Ancient Earth',
    zoomIn: 'Zoom in fossil map',
    zoomOut: 'Zoom out fossil map',
    resetView: 'Reset specimen map view',
    openSheetExplore: 'Specimens',
    openSheetExpanded: 'Details',
    openSheetPeek: 'Map',
    loadingMap: 'Loading fossil locality map...',
    specimensCountSuffix: 'Specimens',
    directoryAriaLabel: 'Specimen directory and species filters',
    inspectorAriaLabel: 'Selected fossil specimen details',
    mobileSheetAriaLabel: 'Fossil record mobile specimen sheet',
    mapCanvasAriaLabel: 'Interactive modern fossil discovery map across the Americas',
    tabsAriaLabel: 'Specimen details',
    switchSheetAriaPrefix: 'Switch fossil sheet view (current:',
    mapFallbackNotice:
      'Interactive vector basemap offline or unavailable; specimen directory remains active.',
    tabs: {
      found: 'What was found',
      reconstructed: 'What was reconstructed',
      reveals: 'What it reveals',
      sources: 'Locality & Sources',
    },
    precisionLabels: {
      county: 'County Centroid (Exact site withheld)',
      formation: 'Formation Centroid',
      verified_site: 'Verified Locality',
      unmapped: 'Unmapped',
    },
    fields: {
      repository: 'Repository',
      formation: 'Geological Formation',
      locality: 'Discovery Locality',
      ageRange: 'Stratigraphic Window',
      coordinates: 'Mapped Coordinates (Lon, Lat)',
      coordinatesUnavailable: 'Coordinates unavailable',
      precision: 'Locality Precision',
    },
  },
  timeline: {
    ariaLabel: 'Geologic time slice selector',
    epochShortLabels: {
      230: 'Late Triassic',
      150: 'Late Jurassic',
      70: 'Late Cretaceous',
    },
  },
  search: {
    buttonLabel: 'Search',
    shortcutHint: 'Ctrl+K',
    dialogTitle: 'Search the Evofera Atlas',
    placeholder:
      'Search epochs, regions, dinosaurs, formations, or specimens (e.g. Sue, 150 Ma)...',
    clearLabel: 'Clear search',
    closeLabel: 'Close search',
    emptyPrompt:
      'Type to search across {epochs} geologic epochs, {regions} regional faunas, {species} dinosaur species, and {specimens} museum specimens.',
    noResults: 'No matching epochs, regions, species, or specimens found.',
    groups: {
      epochs: 'Geologic Epochs',
      regions: 'Ancient Regions',
      species: 'Dinosaur Species',
      specimens: 'Museum Specimens',
    },
  },
  about: {
    eyebrow: 'Scientific Provenance & Methodology',
    shortBadge: 'Provenance Directory',
    title: 'Sources, Licensing & Evidence Standards',
    intro:
      'Evofera separates legal media licensing from scientific reliability, grounds claims in peer-reviewed literature and museum catalogs, and discloses model uncertainty openly.',
    backToMap: 'Back to Ancient Earth',
    principlesHeading: 'Scientific Integrity & Provenance Guardrails',
    principles: [
      {
        title: 'Legal vs. Scientific Separation',
        body: 'Evofera combines open-licensed paleoart with provisional AI-generated scenes guided by anatomical references. Image licenses describe reuse rights, while evidence notes explain scientific reliability and uncertainty.',
      },
      {
        title: 'Exact Plate Slices Without Invented Interpolation',
        body: 'Ancient Earth pairs PALEOMAP PaleoDEMs and PaleoCoastlines at published slices (230 Ma, 150 Ma, 70 Ma), documenting stratigraphic offsets transparently instead of fabricating intermediate coastlines.',
      },
      {
        title: 'Locality Precision & Non-Invention',
        body: 'Modern specimen coordinates use county or formation centroids when exact quarry GPS is restricted, never conflate museum composites with single skeletons, and never elevate contested hypotheses to settled fact.',
      },
    ],
    snapshotsHeading: 'PALEOMAP Reconstructions & Cartographic Datasets',
    mediaHeading: 'Visual Media Provenance & Concept Disclosures',
    specimensHeading: 'Verified Museum Specimen Repositories',
    openMapPrefix: 'Open',
    openMapSuffix: 'Ma Map',
  },
  a11y: {
    mapRegionLabelPrefix: 'Interactive 2D Equal Earth paleomap:',
    selectRegionPrefix: 'Select region:',
  },
};

export const uiCopyEs: UiCopy = {
  brand: {
    name: 'Evofera',
    subtitle: 'Atlas de la Tierra Antigua',
  },
  localeSwitcher: {
    switchLabel: 'Idioma',
    enLabel: 'EN',
    esLabel: 'ES',
    enAria: 'Cambiar idioma a inglés',
    esAria: 'Cambiar idioma a español',
  },
  nav: SHARED_NAV,
  diets: SHARED_DIETS,
  header: {
    primaryNavAria: 'Navegación principal',
    mobileNavAria: 'Navegación móvil',
    openMenu: 'Abrir menú de navegación',
    closeMenu: 'Cerrar menú de navegación',
    compactSources: 'Fuentes',
    sourcesAria: 'Datos y limitaciones',
  },
  snapshot: {
    eraBadge: 'Cretácico Tardío · Maastrichtiense',
    modelAgePill: 'Reconstrucción ~70 Ma',
    modelReconstructionSuffix: 'Ma (Reconstrucción)',
    collectionContextNote: 'Contexto de Norteamérica occidental: faunas de 68–66 Ma',
  },
  controls: {
    zoomIn: 'Acercar mapa',
    zoomOut: 'Alejar mapa',
    resetView: 'Restablecer vista global',
    focusLaramidia: 'Enfocar Norteamérica occidental (Laramidia)',
    openProvenance: 'Datos y limitaciones',
    closePanel: 'Cerrar panel',
    expandDetails: 'Ver detalles científicos',
    collapseDetails: 'Minimizar panel',
  },
  map: {
    projectionBadge: 'Equal Earth (EPSG:8857)',
    modelCoastlinesSuffix: 'Ma + Líneas de costa PBDB',
    zoomLabel: 'Zoom',
  },
  regionPreview: {
    eyebrow: 'Vista regional del Maastrichtiense',
    mapModelLabel: 'Corte paleogeográfico',
    fossilWindowLabel: 'Ventana fósil objetivo',
    phaseNotice: 'Marco de placas de ~70 Ma combinado con contexto faunístico de 68–66 Ma',
    precisionNote:
      'Corredor continental generalizado; no representa hábitats puntuales de dinosaurios.',
    selectRegionAction: 'Seleccionar',
    focusRegionAction: 'Enfocar',
    openRegionCta: 'Abrir exhibición regional completa',
    openExhibition: 'Abrir exhibición regional completa',
    featuredSpeciesPrefix: '',
    featuredSpeciesSuffix: 'especies destacadas',
    speciesCountSuffix: 'Especies',
    drawerAriaSuffix: 'colección regional',
    mobileSheetAriaSuffix: 'panel móvil de colección',
    sheetExplore: 'Explorar',
    sheetFullView: 'Vista completa',
    sheetPeek: 'Resumen',
    switchSheetAriaPrefix: 'Cambiar vista del panel (actual:',
    sheetStateLabels: {
      peek: 'resumen',
      half: 'media',
      expanded: 'completa',
    },
    tapExploreHint: 'Toca Explorar ↑',
    closeDrawerAria: 'Cerrar panel',
  },
  collectionCard: {
    keyTraitLabel: 'Rasgo clave: ',
    paleoecologyLabel: 'Paleoecología: ',
    evidenceAndCredits: 'Evidencia y créditos',
    readStory: 'Leer historia',
    openStoryAria: 'Abrir historia de',
    artworkAttributionLabel: 'Atribución de ilustración: ',
    silhouetteLabel: 'Silueta: ',
  },
  exhibition: {
    notFound: 'Región no encontrada',
    returnToMap: 'Volver a Tierra Antigua',
    backToMapPrefix: 'Volver a Tierra Antigua',
    taxaCountLabel: 'Taxones regionales verificados',
    paleoCorridorSuffix: '· Corredor paleogeográfico',
    featuredDinosaursHeading: 'Dinosaurios destacados · {era}',
    cardProvenanceSubheading:
      'Cada ficha registra las licencias legales de los medios por separado de la confiabilidad científica y cita fuentes primarias.',
    sectionAriaLabel: 'Exhibición de especies',
  },
  provenance: {
    title: 'Procedencia científica y licencias',
    subtitle:
      'Los derechos legales y la confiabilidad científica se documentan de forma independiente.',
    scientificHeading: 'Base científica y limitaciones',
    legalHeading: 'Conjuntos de datos y licencias legales',
    modelAgeField: 'Edad del modelo de placas',
    stratigraphicField: 'Equivalente estratigráfico',
    collectionField: 'Contexto fósil previsto',
    projectionField: 'Proyección cartográfica',
    resolutionField: 'Resolución de grilla DEM',
    licenseLabel: 'Licencia',
    statusLabel: 'Estado de confiabilidad',
    conceptIllustration: 'Ilustración conceptual',
    sourceRecordPrefix: 'Registro fuente',
    paleomapSuffix: '(PALEOMAP)',
    projectionValue: 'Equal Earth (EPSG:8857)',
    evidenceLabels: {
      observed: 'Observado',
      observedDesc: 'Espécimen o medición documentada directamente',
      inferred: 'Inferido',
      inferredDesc: 'Interpretación comparativa o biomecánica respaldada',
      uncertain: 'Incierto',
      uncertainDesc: 'Evidencia debatida, incompleta o sin resolver',
      model_reconstruction: 'Reconstrucción de modelo',
      modelReconstructionDesc: 'Síntesis tectónica de placas o paleogeográfica publicada',
    },
    verificationLabels: {
      verified: 'Registro verificado',
      provisional: 'Provisional',
      placeholder: 'Marcador conceptual',
    },
  },
  story: {
    openStoryCta: 'Leer historia',
    overviewHeading: 'Resumen de la historia',
    dossierHeading: 'Expediente científico verificado',
    keyTraitLabel: 'Rasgo distintivo',
    paleoecologyLabel: 'Contexto paleoecológico',
    strataWindowLabel: 'Rango estratigráfico',
    cladeLabel: 'Clado',
    dietLabel: 'Gremio trófico',
    regionsLabel: 'Faunas regionales',
    chapterPrefix: 'Capítulo',
    chaptersCountSuffix: 'Capítulos de historia',
    chaptersAriaLabel: 'Capítulos de la historia de la especie',
    evidenceButton: 'Evidencia y créditos del capítulo',
    dossierEvidenceButton: 'Evidencia y créditos del expediente',
    backToRegion: 'Volver a la región',
    backToMap: 'Volver a Tierra Antigua',
    notFoundTitle: 'Especie no encontrada',
    notFoundBody: 'Ningún registro de especie coincide con esta ruta en el atlas actual.',
    returnHome: 'Volver a Tierra Antigua',
    fallbackNoticeTitle: 'Narrativa completa en capítulos próximamente',
    fallbackNoticeBody:
      'Los capítulos detallados de este taxón están siendo redactados y verificados para la próxima entrega. El resumen científico, el contexto fósil y la procedencia de medios siguen disponibles abajo.',
    noAdditionalNotes: 'No hay notas adicionales registradas.',
    drawer: {
      title: 'Evidencia y procedencia de medios',
      subtitle:
        'Las afirmaciones científicas y los derechos legales de los medios se documentan por separado.',
      scientificSectionTitle: 'Evaluación científica y citas',
      mediaSectionTitle: 'Derechos legales y procedencia de medios',
      claimsHeading: 'Afirmaciones del capítulo',
      evidenceBasisLabel: 'Base de evidencia',
      citationsHeading: 'Citas primarias',
      noMediaAttached:
        'Este capítulo presenta texto y evidencia estructurada sin un recurso visual adjunto.',
      legalRightsHeading: 'Licencia legal y atribución',
      mediaScienceHeading: 'Confiabilidad de la reconstrucción visual',
      silhouetteHeading: 'Procedencia de la silueta taxonómica',
      creatorLabel: 'Creador',
      attributionLabel: 'Atribución',
      sourceRecordLabel: 'Registro fuente',
      derivativesYes: 'Obras derivadas permitidas bajo la licencia indicada',
      derivativesNo: 'Obras derivadas restringidas',
      closeLabel: 'Cerrar panel de evidencia',
    },
    chapterKinds: {
      narrative: 'Narrativa de historia natural',
      comparison: 'Anatomía comparada y métricas',
      evidence_breakdown: 'Desglose de evidencia e incertidumbre',
      timeline_sequence: 'Secuencia evolutiva y estratigráfica',
      ontogeny: 'Ontogenia y serie de crecimiento',
      biomechanics: 'Biomecánica y morfología funcional',
      ecology: 'Fauna coexistente y paleoecología',
      fossil_evidence: 'Registro fósil y especímenes',
      adaptive_trait: 'Rasgo adaptativo clave',
    },
    fields: {
      preservedElements: 'Evidencia preservada directamente',
      inferredElements: 'Inferencias respaldadas',
      uncertainQuestions: 'Preguntas científicas abiertas',
      estimatedSize: 'Tamaño estimado',
      method: 'Método analítico',
      coexistingTaxa: 'Contexto de la comunidad coexistente',
      linkedSpecies: 'Explorar especies coexistentes',
      recoveredSummary: 'Material fósil recuperado',
      reconstructedSummary: 'Elementos reconstruidos',
      specimensHeading: 'Especímenes referenciados',
      specimenPendingLabel: 'Referencia de catálogo (registro pendiente)',
      traitName: 'Rasgo adaptativo',
      evolutionaryContext: 'Contexto evolutivo',
    },
    navigation: {
      whyWeKnowThis: '¿Por qué sabemos esto?',
      claimSingular: 'afirmación',
      claimPlural: 'afirmaciones',
      jumpToChapterAria: 'Ir a una sección de la historia',
      jumpToFossils: 'Mapa fósil',
      bonusFactsHeading: 'Hallazgos rápidos',
      nextHeading: 'Qué explorar después',
      nextSubtitle: 'Sigue la evidencia entre especies y localidades de museo.',
      exploreFossilRecord: 'Explorar registro fósil',
      exploreFossilRecordDesc: 'Inspecciona especímenes de museo en un mapa moderno.',
    },
    widgets: {
      illustrativeComparison: 'Comparación ilustrativa',
      referenceLabel: 'Referencia',
      scaleUpperRangeLabel: 'estimación superior',
      studyMethodsToggle: 'Métodos de estudio y valores',
      detailedStageNotesToggle: 'Notas detalladas por etapa',
      approximateLocation: 'Ubicación aproximada · ver Mapa fósil',
      uncertainDebateLabel: 'Debate activo / asignación incierta',
      revealTapHint: 'Toca para descubrir',
      revealHideHint: 'Toca para ocultar',
      revealModes: {
        question: 'Pregunta rápida',
        fun_fact: '¿Sabías que...?',
        closer_look: 'Mirada cercana',
        bonus_note: 'Nota adicional',
      },
      completenessStatuses: {
        recovered: 'Recuperado',
        partial: 'Parcial',
        missing: 'Ausente',
        unknown: 'Desconocido',
      },
      skeletalZones: {
        skull: 'Cráneo',
        jaw_teeth: 'Mandíbula y dientes',
        neck: 'Cuello',
        trunk_back: 'Tronco y lomo',
        tail: 'Cola',
        forelimbs: 'Extremidades anteriores',
        hindlimbs: 'Extremidades posteriores',
        armor_integument: 'Piel / coraza',
      },
      sourcesCountSuffix: 'citadas',
    },
  },
  fossilRecord: {
    eyebrow: 'Explorador moderno de localidades y museos',
    title: 'Registro Fósil de Evofera',
    caveat:
      'Las coordenadas muestran museos y localidades modernas de hallazgo (condado o formación), no hábitats prehistóricos antiguos ni coexistencia en un mismo estrato.',
    filterHeading: 'Filtrar por especie',
    filterAll: 'Todos los taxones',
    macrostratLabel: 'Geología Macrostrat',
    macrostratAttribution:
      'Mapa base © OpenFreeMap / OpenMapTiles / OSM · Geología © Macrostrat, CC BY 4.0',
    directoryHeading: 'Especímenes verificados',
    colocatedHeading: 'Registros en el mismo centroide de condado',
    colocatedNotice:
      'Múltiples especímenes comparten este centroide de condado cuando las coordenadas exactas del yacimiento están restringidas.',
    inspectSpecimenCta: 'Inspeccionar en el mapa de registro fósil',
    readSpeciesStoryCta: 'Leer historia de la especie',
    backToStory: 'Volver a la historia',
    backToRegion: 'Volver a la región',
    backToMap: 'Volver a Tierra Antigua',
    zoomIn: 'Acercar mapa fósil',
    zoomOut: 'Alejar mapa fósil',
    resetView: 'Restablecer vista de especímenes',
    openSheetExplore: 'Especímenes',
    openSheetExpanded: 'Detalles',
    openSheetPeek: 'Mapa',
    loadingMap: 'Cargando mapa de localidades fósiles...',
    specimensCountSuffix: 'Especímenes',
    directoryAriaLabel: 'Directorio de especímenes y filtros por especie',
    inspectorAriaLabel: 'Detalles del espécimen fósil seleccionado',
    mobileSheetAriaLabel: 'Panel móvil de registro fósil',
    mapCanvasAriaLabel: 'Mapa interactivo moderno de descubrimientos fósiles en las Américas',
    tabsAriaLabel: 'Detalles del espécimen',
    switchSheetAriaPrefix: 'Cambiar vista del panel fósil (actual:',
    mapFallbackNotice:
      'Mapa base vectorial sin conexión o no disponible; el directorio de especímenes sigue activo.',
    tabs: {
      found: 'Qué se encontró',
      reconstructed: 'Qué se reconstruyó',
      reveals: 'Qué revela',
      sources: 'Localidad y fuentes',
    },
    precisionLabels: {
      county: 'Centroide de condado (sitio exacto reservado)',
      formation: 'Centroide de formación',
      verified_site: 'Localidad verificada',
      unmapped: 'Sin ubicación en el mapa',
    },
    fields: {
      repository: 'Repositorio',
      formation: 'Formación geológica',
      locality: 'Localidad de hallazgo',
      ageRange: 'Ventana estratigráfica',
      coordinates: 'Coordenadas mapeadas (Lon, Lat)',
      coordinatesUnavailable: 'Coordenadas no disponibles',
      precision: 'Precisión de localidad',
    },
  },
  timeline: {
    ariaLabel: 'Selector de época geológica',
    epochShortLabels: {
      230: 'Triásico Tardío',
      150: 'Jurásico Tardío',
      70: 'Cretácico Tardío',
    },
  },
  search: {
    buttonLabel: 'Buscar',
    shortcutHint: 'Ctrl+K',
    dialogTitle: 'Buscar en el Atlas Evofera',
    placeholder:
      'Buscar épocas, regiones, dinosaurios, formaciones o especímenes (ej. Sue, 150 Ma)...',
    clearLabel: 'Limpiar búsqueda',
    closeLabel: 'Cerrar búsqueda',
    emptyPrompt:
      'Escribe para buscar entre {epochs} épocas geológicas, {regions} faunas regionales, {species} especies de dinosaurios y {specimens} especímenes de museo.',
    noResults: 'No se encontraron épocas, regiones, especies ni especímenes coincidentes.',
    groups: {
      epochs: 'Épocas geológicas',
      regions: 'Regiones antiguas',
      species: 'Especies de dinosaurios',
      specimens: 'Especímenes de museo',
    },
  },
  about: {
    eyebrow: 'Procedencia científica y metodología',
    shortBadge: 'Directorio de procedencia',
    title: 'Fuentes, licencias y estándares de evidencia',
    intro:
      'Evofera separa las licencias legales de los medios de su confiabilidad científica, fundamenta cada afirmación en literatura revisada por pares y catálogos de museos, y expone abiertamente la incertidumbre de los modelos.',
    backToMap: 'Volver a Tierra Antigua',
    principlesHeading: 'Principios de integridad científica y procedencia',
    principles: [
      {
        title: 'Separación entre licencias legales y ciencia',
        body: 'Evofera combina paleoarte con licencia abierta y escenas provisionales generadas con IA a partir de referencias anatómicas. Las licencias indican cómo se pueden reutilizar las imágenes y las notas de evidencia explican su confiabilidad e incertidumbre científica.',
      },
      {
        title: 'Cortes de placas exactos sin interpolación inventada',
        body: 'Tierra Antigua combina PaleoDEM y PaleoCoastlines de PALEOMAP en cortes publicados (230 Ma, 150 Ma, 70 Ma), documentando los desfases estratigráficos con transparencia en lugar de fabricar costas intermedias.',
      },
      {
        title: 'Precisión de localidad y rigor de evidencia',
        body: 'Las coordenadas modernas utilizan centroides de condado o formación cuando el GPS exacto del yacimiento está restringido, nunca mezclan esqueletos compuestos como individuos únicos ni presentan hipótesis debatidas como hechos cerrados.',
      },
    ],
    snapshotsHeading: 'Reconstrucciones PALEOMAP y conjuntos cartográficos',
    mediaHeading: 'Procedencia visual y avisos de ilustraciones conceptuales',
    specimensHeading: 'Repositorios de especímenes de museo verificados',
    openMapPrefix: 'Abrir mapa de',
    openMapSuffix: 'Ma',
  },
  a11y: {
    mapRegionLabelPrefix: 'Paleomapa interactivo 2D Equal Earth:',
    selectRegionPrefix: 'Seleccionar región:',
  },
};

export function getUiCopy(locale: LocaleCode = 'en'): UiCopy {
  return locale === 'es' ? uiCopyEs : uiCopyEn;
}
