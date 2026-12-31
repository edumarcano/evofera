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
  returnTo: string;
  brand: {
    name: string;
    subtitle: string;
  };
  localeSwitcher: {
    enLabel: string;
    esLabel: string;
    enAria: string;
    esAria: string;
  };
  nav: {
    explore: LocalizedText;
    regions: LocalizedText;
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
    world: string;
    sources: string;
    fossilDates: string;
    datesExplanation: string;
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
    fossilWindow: string;
    animals: string;
    compare: string;
    viewExhibition: string;
    invalidComparison: string;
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
    pronunciationLabel: string;
    nameMeaningLabel: string;
    drawer: {
      title: string;
      subtitle: string;
      scientificSectionTitle: string;
      nameEtymologyHeading: string;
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
      previousSection: string;
      nextSection: string;
      previous: string;
      overview: string;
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
    title: string;
    filterAll: string;
    filterHeading: string;
    chooseSpecimen: string;
    showDirectory: string;
    browseMap: string;
    hideMap: string;
    modernMap: string;
    staleSpecimen: string;
    emptyDirectory: string;
    unavailablePoint: string;
    imageCredits: string;
    specimenCount: string;
    specimensCount: string;
    caveat: string;
    noLocations: string;
    macrostratLabel: string;
    macrostratAttribution: string;
    directoryHeading: string;
    colocatedHeading: string;
    colocatedNotice: string;
    inspectSpecimenCta: string;
    readSpeciesStoryCta: string;
    backToRegion: string;
    backToMap: string;
    zoomIn: string;
    zoomOut: string;
    resetView: string;
    loadingMap: string;
    directoryAriaLabel: string;
    inspectorAriaLabel: string;
    mapCanvasAriaLabel: string;
    tabsAriaLabel: string;
    mapFallbackNotice: string;
    tabs: {
      found: string;
      reconstructed: string;
      reveals: string;
      sources: string;
    };
    fields: {
      repository: string;
      formation: string;
      locality: string;
      ageRange: string;
      coordinates: string;
      coordinatesUnavailable: string;
      sourceMapNote: string;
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
    examples: string;
    allSpecies: string;
    returnLabel: string;
    resultCount: string;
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
  regions: { en: 'Regions', es: 'Regiones' },
  species: { en: 'Species', es: 'Especies' },
  fossilRecord: { en: 'Fossils', es: 'Fósiles' },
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
    enLabel: 'EN',
    esLabel: 'ES',
    enAria: 'Switch language to English',
    esAria: 'Switch language to Spanish',
  },
  returnTo: 'Back to {name}',
  nav: SHARED_NAV,
  diets: SHARED_DIETS,
  header: {
    primaryNavAria: 'Primary navigation',
    mobileNavAria: 'Mobile navigation',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    compactSources: 'Sources',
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
    world: 'World',
    sources: 'Map sources and dates',
    fossilDates: 'Fossils from ~{range} Ma',
    datesExplanation: 'Ma means million years ago. The map shows Earth {age} million years ago. The fossils in a collection can come from a different span of time, even outside the date shown on the map.',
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
    fossilWindow: 'Fossil window',
    animals: 'Dinosaurs of this region',
    compare: 'Compare two dinosaurs',
    viewExhibition: 'View exhibition',
    invalidComparison: 'This comparison is unavailable.',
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
    chapterPrefix: 'Section',
    chaptersCountSuffix: 'Sections',
    chaptersAriaLabel: 'Species profile sections',
    evidenceButton: 'Section Evidence & Credits',
    dossierEvidenceButton: 'Dossier Evidence & Credits',
    backToRegion: 'Back to Region',
    backToMap: 'Ancient Earth',
    notFoundTitle: 'Species not found',
    notFoundBody: 'No species record matches this route in the current curated atlas.',
    returnHome: 'Return to Ancient Earth',
    fallbackNoticeTitle: 'Full multi-section profile forthcoming',
    fallbackNoticeBody:
      'Detailed sections for this taxon are being authored and verified in the next release. Curated scientific summary, fossil context, and media provenance remain inspectable below.',
    noAdditionalNotes: 'No additional notes recorded.',
    pronunciationLabel: 'Pronunciation',
    nameMeaningLabel: 'Literal meaning',
    drawer: {
      title: 'Evidence & Media Provenance',
      subtitle: 'Scientific claims and legal media rights are documented independently.',
      scientificSectionTitle: 'Scientific Evaluation & Citations',
      nameEtymologyHeading: 'Name & Etymology',
      mediaSectionTitle: 'Media Legal Rights & Provenance',
      claimsHeading: 'Section Claims',
      evidenceBasisLabel: 'Evidence Basis',
      citationsHeading: 'Primary Citations',
      noMediaAttached:
        'This section presents text and structured evidence without an attached visual asset.',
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
      whyWeKnowThis: 'How do we know?',
      claimSingular: 'claim',
      claimPlural: 'claims',
      jumpToChapterAria: 'Jump to story section',
      previousSection: 'Previous section',
      nextSection: 'Next section',
      previous: 'Previous',
      overview: 'Overview',
      jumpToFossils: 'Fossil Map',
      bonusFactsHeading: 'Quick discoveries',
      nextHeading: 'What to explore next',
      nextSubtitle: 'Keep following the evidence across species and museum localities.',
      exploreFossilRecord: 'Explore Fossil Record',
      exploreFossilRecordDesc: 'Explore museum specimens and their sources.',
    },
    widgets: {
      illustrativeComparison: 'Illustrative comparison',
      referenceLabel: 'Reference',
      scaleUpperRangeLabel: 'upper estimate',
      studyMethodsToggle: 'Study methods & raw values',
      detailedStageNotesToggle: 'Detailed stage notes',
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
    title: 'Fossil collection',
    filterAll: 'All animals',
    filterHeading: 'Filter by animal',
    chooseSpecimen: 'Choose a specimen',
    showDirectory: 'View collection',
    browseMap: 'Explore locations',
    hideMap: 'Hide map',
    modernMap: 'Modern geography',
    staleSpecimen: 'We couldn’t find that specimen. Choose another record below.',
    emptyDirectory: 'No specimens in this selection.',
    unavailablePoint: 'See Locality & Sources for the recorded locality and its evidence.',
    imageCredits: 'Illustration credits',
    specimenCount: '{count} specimen',
    specimensCount: '{count} specimens',
    noLocations: 'No map points for these specimens. See each record for locality details and sources.',
    caveat:
      'Points mark county or formation reference areas on a modern map. They do not identify exact dig sites or show which animals lived together.',
    macrostratLabel: 'Macrostrat Geology',
    macrostratAttribution:
      'Basemap © OpenFreeMap / OpenMapTiles / OpenStreetMap · Geology © Macrostrat, CC BY 4.0',
    directoryHeading: 'Specimens',
    colocatedHeading: 'Shared reference area',
    colocatedNotice:
      'These records share a map point. Their exact discovery sites may differ.',
    inspectSpecimenCta: 'Inspect specimen',
    readSpeciesStoryCta: 'Read the story of {name}',
    backToRegion: 'Back to Region',
    backToMap: 'Ancient Earth',
    zoomIn: 'Zoom in fossil map',
    zoomOut: 'Zoom out fossil map',
    resetView: 'Reset specimen map view',
    loadingMap: 'Loading fossil locality map...',
    directoryAriaLabel: 'Specimen directory and species filters',
    inspectorAriaLabel: 'Selected fossil specimen details',
    mapCanvasAriaLabel: 'Interactive modern fossil discovery map across the Americas',
    tabsAriaLabel: 'Specimen details',
    mapFallbackNotice:
      'Interactive vector basemap offline or unavailable; specimen directory remains active.',
    tabs: {
      found: 'What was found',
      reconstructed: 'What was reconstructed',
      reveals: 'What it reveals',
      sources: 'Locality & Sources',
    },
    fields: {
      repository: 'Repository',
      formation: 'Geological Formation',
      locality: 'Discovery Locality',
      ageRange: 'Stratigraphic Window',
      coordinates: 'Mapped Coordinates (Lon, Lat)',
      coordinatesUnavailable: 'No coordinates shown',
      sourceMapNote: 'The original notes below may describe a map point. It is withheld from the current map pending verification.',
      precision: 'Map status',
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
    placeholder: 'Name, place or fossil',
    clearLabel: 'Clear search',
    closeLabel: 'Close search',
    examples: 'Explore',
    allSpecies: 'All species ({count})',
    returnLabel: 'search results',
    resultCount: 'Results ({count})',
    noResults: 'No matches. Try a shorter name or a catalog number.',
    groups: {
      epochs: 'Geologic Epochs',
      regions: 'Ancient Regions',
      species: 'Dinosaur Species',
      specimens: 'Museum Specimens',
    },
  },
  about: {
    eyebrow: 'Scientific Provenance & Methodology',
    title: 'Sources, Licensing & Evidence Standards',
    intro:
      'Evofera separates legal media licensing from scientific reliability, grounds claims in peer-reviewed literature and museum catalogs, and discloses model uncertainty openly.',
    backToMap: 'Back to Ancient Earth',
    principlesHeading: 'Scientific Integrity & Provenance Guardrails',
    principles: [
      {
        title: 'Legal vs. Scientific Separation',
        body: 'Each species story pairs licensed paleoart with a provisional AI-generated adaptation set in an imagined habitat. Image licenses describe reuse rights, while evidence notes explain scientific reliability and uncertainty.',
      },
      {
        title: 'Exact Plate Slices Without Invented Interpolation',
        body: 'Ancient Earth pairs PALEOMAP PaleoDEMs and PaleoCoastlines at published slices (230 Ma, 150 Ma, 70 Ma), documenting stratigraphic offsets transparently instead of fabricating intermediate coastlines.',
      },
      {
        title: 'Locality Precision & Non-Invention',
        body: 'Map points indicate general areas only. We distinguish composite mounts from individual skeletons and identify debated interpretations.',
      },
    ],
    snapshotsHeading: 'PALEOMAP Reconstructions & Cartographic Datasets',
    mediaHeading: 'Visual Media Provenance & Concept Disclosures',
    specimensHeading: 'Repositories',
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
    enLabel: 'EN',
    esLabel: 'ES',
    enAria: 'Cambiar idioma a inglés',
    esAria: 'Cambiar idioma a español',
  },
  returnTo: 'Volver a {name}',
  nav: SHARED_NAV,
  diets: SHARED_DIETS,
  header: {
    primaryNavAria: 'Navegación principal',
    mobileNavAria: 'Navegación móvil',
    openMenu: 'Abrir menú de navegación',
    closeMenu: 'Cerrar menú de navegación',
    compactSources: 'Fuentes',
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
    world: 'Mundo',
    sources: 'Fuentes del mapa y fechas',
    fossilDates: 'Fósiles de hace ~{range} Ma',
    datesExplanation: 'Ma significa millones de años. El mapa muestra la Tierra hace {age} millones de años. Los fósiles de una colección pueden corresponder a un intervalo que no incluye la fecha del mapa.',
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
    fossilWindow: 'Intervalo fósil',
    animals: 'Dinosaurios de esta región',
    compare: 'Comparar dos dinosaurios',
    viewExhibition: 'Ver exhibición',
    invalidComparison: 'Esta comparación no está disponible.',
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
    chapterPrefix: 'Sección',
    chaptersCountSuffix: 'Secciones',
    chaptersAriaLabel: 'Secciones del perfil de la especie',
    evidenceButton: 'Evidencia y créditos de la sección',
    dossierEvidenceButton: 'Evidencia y créditos del expediente',
    backToRegion: 'Volver a la región',
    backToMap: 'Tierra Antigua',
    notFoundTitle: 'Especie no encontrada',
    notFoundBody: 'Ningún registro de especie coincide con esta ruta en el atlas actual.',
    returnHome: 'Volver a Tierra Antigua',
    fallbackNoticeTitle: 'Perfil completo por secciones próximamente',
    fallbackNoticeBody:
      'Las secciones detalladas de este taxón están siendo redactadas y verificadas para la próxima entrega. El resumen científico, el contexto fósil y la procedencia de medios siguen disponibles abajo.',
    noAdditionalNotes: 'No hay notas adicionales registradas.',
    pronunciationLabel: 'Pronunciación',
    nameMeaningLabel: 'Significado literal',
    drawer: {
      title: 'Evidencia y procedencia de medios',
      subtitle:
        'Las afirmaciones científicas y los derechos legales de los medios se documentan por separado.',
      scientificSectionTitle: 'Evaluación científica y citas',
      nameEtymologyHeading: 'Nombre y etimología',
      mediaSectionTitle: 'Derechos legales y procedencia de medios',
      claimsHeading: 'Afirmaciones de la sección',
      evidenceBasisLabel: 'Base de evidencia',
      citationsHeading: 'Citas primarias',
      noMediaAttached:
        'Esta sección presenta texto y evidencia estructurada sin un recurso visual adjunto.',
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
      whyWeKnowThis: '¿Cómo lo sabemos?',
      claimSingular: 'afirmación',
      claimPlural: 'afirmaciones',
      jumpToChapterAria: 'Ir a una sección de la historia',
      previousSection: 'Sección anterior',
      nextSection: 'Sección siguiente',
      previous: 'Anterior',
      overview: 'Resumen',
      jumpToFossils: 'Mapa fósil',
      bonusFactsHeading: 'Hallazgos rápidos',
      nextHeading: 'Qué explorar después',
      nextSubtitle: 'Sigue la evidencia entre especies y localidades de museo.',
      exploreFossilRecord: 'Explorar registro fósil',
      exploreFossilRecordDesc: 'Explora especímenes de museo y sus fuentes.',
    },
    widgets: {
      illustrativeComparison: 'Comparación ilustrativa',
      referenceLabel: 'Referencia',
      scaleUpperRangeLabel: 'estimación superior',
      studyMethodsToggle: 'Métodos de estudio y valores',
      detailedStageNotesToggle: 'Notas detalladas por etapa',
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
    title: 'Colección de fósiles',
    filterAll: 'Todos los animales',
    filterHeading: 'Filtrar por animal',
    chooseSpecimen: 'Elegir un espécimen',
    showDirectory: 'Ver colección',
    browseMap: 'Explorar ubicaciones',
    hideMap: 'Ocultar mapa',
    modernMap: 'Geografía actual',
    staleSpecimen: 'No encontramos ese espécimen. Elige otra ficha a continuación.',
    emptyDirectory: 'No hay especímenes en esta selección.',
    unavailablePoint: 'Consulta Localidad y fuentes para ver la localidad registrada y las pruebas disponibles.',
    imageCredits: 'Créditos de las ilustraciones',
    specimenCount: '{count} espécimen',
    specimensCount: '{count} especímenes',
    noLocations: 'Sin puntos en el mapa para estos especímenes. Consulta la localidad y las fuentes en cada ficha.',
    caveat:
      'Los puntos señalan áreas de referencia de condados o formaciones en un mapa moderno. No indican yacimientos exactos ni qué animales convivieron.',
    macrostratLabel: 'Geología Macrostrat',
    macrostratAttribution:
      'Mapa base © OpenFreeMap / OpenMapTiles / OpenStreetMap · Geología © Macrostrat, CC BY 4.0',
    directoryHeading: 'Especímenes',
    colocatedHeading: 'Área de referencia compartida',
    colocatedNotice:
      'Estas fichas comparten un punto en el mapa. Los lugares exactos de hallazgo pueden variar.',
    inspectSpecimenCta: 'Ver espécimen',
    readSpeciesStoryCta: 'Leer la historia de {name}',
    backToRegion: 'Volver a la región',
    backToMap: 'Tierra Antigua',
    zoomIn: 'Acercar mapa fósil',
    zoomOut: 'Alejar mapa fósil',
    resetView: 'Restablecer vista de especímenes',
    loadingMap: 'Cargando mapa de localidades fósiles...',
    directoryAriaLabel: 'Directorio de especímenes y filtros por especie',
    inspectorAriaLabel: 'Detalles del espécimen fósil seleccionado',
    mapCanvasAriaLabel: 'Mapa interactivo moderno de descubrimientos fósiles en las Américas',
    tabsAriaLabel: 'Detalles del espécimen',
    mapFallbackNotice:
      'Mapa base vectorial sin conexión o no disponible; el directorio de especímenes sigue activo.',
    tabs: {
      found: 'Qué se encontró',
      reconstructed: 'Qué se reconstruyó',
      reveals: 'Qué revela',
      sources: 'Localidad y fuentes',
    },
    fields: {
      repository: 'Repositorio',
      formation: 'Formación geológica',
      locality: 'Localidad de hallazgo',
      ageRange: 'Ventana estratigráfica',
      coordinates: 'Coordenadas mapeadas (Lon, Lat)',
      coordinatesUnavailable: 'No se muestran coordenadas',
      sourceMapNote: 'Las notas originales pueden mencionar un punto en el mapa. El mapa actual lo omite hasta que se verifique.',
      precision: 'Estado en el mapa',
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
    placeholder: 'Nombre, lugar o fósil',
    clearLabel: 'Limpiar búsqueda',
    closeLabel: 'Cerrar búsqueda',
    examples: 'Explorar',
    allSpecies: 'Todas las especies ({count})',
    returnLabel: 'los resultados de búsqueda',
    resultCount: 'Resultados ({count})',
    noResults: 'Sin resultados. Prueba un nombre más corto o un número de catálogo.',
    groups: {
      epochs: 'Épocas geológicas',
      regions: 'Regiones antiguas',
      species: 'Especies de dinosaurios',
      specimens: 'Especímenes de museo',
    },
  },
  about: {
    eyebrow: 'Procedencia científica y metodología',
    title: 'Fuentes, licencias y estándares de evidencia',
    intro:
      'Evofera separa las licencias legales de los medios de su confiabilidad científica, fundamenta cada afirmación en literatura revisada por pares y catálogos de museos, y expone abiertamente la incertidumbre de los modelos.',
    backToMap: 'Volver a Tierra Antigua',
    principlesHeading: 'Principios de integridad científica y procedencia',
    principles: [
      {
        title: 'Separación entre licencias legales y ciencia',
        body: 'Cada historia presenta paleoarte con licencia y una adaptación provisional generada con IA en un hábitat imaginado. Las licencias indican cómo se pueden reutilizar las imágenes y las notas de evidencia explican su confiabilidad e incertidumbre científica.',
      },
      {
        title: 'Cortes de placas exactos sin interpolación inventada',
        body: 'Tierra Antigua combina PaleoDEM y PaleoCoastlines de PALEOMAP en cortes publicados (230 Ma, 150 Ma, 70 Ma), documentando los desfases estratigráficos con transparencia en lugar de fabricar costas intermedias.',
      },
      {
        title: 'Precisión de localidad y rigor de evidencia',
        body: 'Los puntos del mapa indican áreas generales. Distinguimos los montajes compuestos de los esqueletos individuales y señalamos las interpretaciones debatidas.',
      },
    ],
    snapshotsHeading: 'Reconstrucciones PALEOMAP y conjuntos cartográficos',
    mediaHeading: 'Procedencia visual y avisos de ilustraciones conceptuales',
    specimensHeading: 'Repositorios',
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
