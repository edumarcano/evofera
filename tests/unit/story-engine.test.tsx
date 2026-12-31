// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FossilSpecimenSchema,
  StoryChapterSchema,
  SpeciesStoryRecordSchema,
  type StoryChapter,
} from '@/lib/schemas/science';
import {
  CONTENT_REGISTRY,
  getSpeciesBySlug,
  getSpecimenById,
  getSpecimensForSpecies,
  getStoryForSpecies,
  type ContentRegistry,
} from '@/content/registry';
import { StoryChapterRenderer } from '@/components/story/StoryChapterRenderer';
import { SpeciesStoryView } from '@/components/story/SpeciesStoryView';
import { StoryWidgetRenderer } from '@/components/story/widgets/StoryWidgetRenderer';
import { StoryWidgetSchema } from '@/lib/schemas/science';

let topic = '';
vi.mock('next/navigation', () => ({
  usePathname: () => '/species/tyrannosaurus-rex',
  useSearchParams: () => new URLSearchParams('fromMa=70&fromRegion=western-north-america' + topic),
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
  }),
}));

afterEach(() => { cleanup(); topic = ''; });

const ALL_NINE_CHAPTERS: StoryChapter[] = [
  StoryChapterSchema.parse({
    kind: 'narrative',
    id: 'ch-narrative',
    title: { en: 'Late Maastrichtian Floodplains' },
    summary: { en: 'Narrative overview of habitat and preservation.' },
    body: { en: 'Mature individuals ranged across coastal delta plains.' },
    mediaId: 'tyrannosaurus-rex-paleoart',
    claims: [
      {
        text: { en: 'Occurrences span multiple Lancian formations.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Fowler 2017', url: 'https://doi.org/10.1371/journal.pone.0188426', year: 2017 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'comparison',
    id: 'ch-comparison',
    title: { en: 'Juvenile vs. Adult Skull Form' },
    summary: { en: 'Cranial proportions shift substantially during growth.' },
    items: [
      {
        label: { en: 'Juvenile Morph' },
        metric: { en: 'Narrow snout, blade-like teeth' },
        detail: { en: 'Suited for agile pursuit of smaller prey.' },
        evidenceLevel: 'inferred',
      },
      {
        label: { en: 'Mature Adult' },
        metric: { en: 'Deep fused nasals, incrassate teeth' },
        detail: { en: 'Adapted for high-stress bone crushing.' },
        evidenceLevel: 'observed',
      },
    ],
    claims: [
      {
        text: { en: 'Growth series demonstrates dramatic cranial deepening.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Carr 2020', year: 2020 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'evidence_breakdown',
    id: 'ch-evidence-breakdown',
    title: { en: 'What the Record Preserves' },
    summary: { en: 'Separating direct skeletal evidence from modeled behavior.' },
    preservedElements: { en: 'Multiple nearly complete skulls and postcranial skeletons.' },
    inferredElements: { en: 'Peak muscular bite forces estimated from 3D models.' },
    uncertainQuestions: { en: 'Exact extent of feathered vs. scaly integument in adults.' },
    claims: [
      {
        text: { en: 'Integument distribution remains actively debated.' },
        evidenceLevel: 'uncertain',
        verificationState: 'provisional',
        citations: [{ label: 'Comparative squamation literature', year: 2017 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'timeline_sequence',
    id: 'ch-timeline',
    title: { en: 'Stratigraphic Range' },
    summary: { en: 'Progression through latest Cretaceous units.' },
    stages: [
      {
        label: { en: 'Lower Hell Creek (~68–67 Ma)' },
        detail: { en: 'Co-occurs with Triceratops horridus in lower strata.' },
        evidenceLevel: 'observed',
      },
      {
        label: { en: 'Upper Hell Creek (~66.5–66 Ma)' },
        detail: { en: 'Persists up to the K-Pg boundary interval.' },
        evidenceLevel: 'observed',
      },
    ],
    claims: [
      {
        text: { en: 'Stratigraphic position is constrained by radiometric ash beds.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Fowler 2017', year: 2017 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'ontogeny',
    id: 'ch-ontogeny',
    title: { en: 'Ontogenetic Growth Curve' },
    summary: { en: 'Rapid adolescent growth phase inferred from bone histology.' },
    stages: [
      {
        stageName: { en: 'Yearling / Small Juvenile' },
        estimatedSize: { en: '~2–3 m length' },
        notes: { en: 'Gracile hindlimbs and slender jaws.' },
        evidenceLevel: 'inferred',
      },
      {
        stageName: { en: 'Somatic Adult' },
        estimatedSize: { en: '~12 m length' },
        notes: { en: 'Heavy osteological fusion and deep skull.' },
        evidenceLevel: 'observed',
      },
    ],
    claims: [
      {
        text: { en: 'Histological lines of arrested growth record rapid teenager mass gain.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Carr 2020', year: 2020 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'biomechanics',
    id: 'ch-biomechanics',
    title: { en: 'Bite Force Modeling' },
    summary: { en: 'Multi-body dynamics and tooth pressure estimates.' },
    measurements: [
      {
        label: { en: 'Modeled Adult Peak Bite Force' },
        value: { en: '34.5–57 kN' },
        method: { en: 'Multi-body dynamics and tooth-pressure indentation scaling' },
        evidenceLevel: 'inferred',
      },
    ],
    claims: [
      {
        text: { en: 'Sustained high bite force enabled osteophagy.' },
        evidenceLevel: 'inferred',
        verificationState: 'verified',
        citations: [{ label: 'Gignac & Erickson 2017', year: 2017 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'ecology',
    id: 'ch-ecology',
    title: { en: 'Coexisting Herbivores' },
    summary: { en: 'Shared Maastrichtian floodplains with large ornithischians.' },
    coexistingTaxaNote: { en: 'Hell Creek and Lance beds preserve Triceratops and Edmontosaurus alongside T. rex.' },
    linkedSpeciesSlugs: ['triceratops-horridus', 'edmontosaurus-annectens'],
    claims: [
      {
        text: { en: 'Bite marks on herbivore bones confirm trophic interaction.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Lyson & Longrich 2011', year: 2011 }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'fossil_evidence',
    id: 'ch-fossil-evidence',
    title: { en: 'Key Specimens' },
    summary: { en: 'Contrasting recovered bone with mounted reconstructions.' },
    recoveredSummary: { en: 'Articulated skull elements, vertebrae, and limb bones.' },
    reconstructedSummary: { en: 'Missing phalanges and tail tips cast from companion specimens.' },
    specimenIds: ['usnm-555000', 'unregistered-future-specimen'],
    claims: [
      {
        text: { en: 'Multiple museum skeletons anchor anatomical proportions.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Smithsonian NMNH Catalog' }],
      },
    ],
  }),
  StoryChapterSchema.parse({
    kind: 'adaptive_trait',
    id: 'ch-adaptive-trait',
    title: { en: 'Incrassate Dentition' },
    summary: { en: 'Thickened tooth crowns resisted torsional failure.' },
    traitName: { en: 'D-shaped and oval incrassate teeth' },
    evolutionaryContext: { en: 'Derived among large tyrannosaurids relative to blade-toothed theropods.' },
    claims: [
      {
        text: { en: 'Tooth crown cross-sections resisted bone impact stresses.' },
        evidenceLevel: 'observed',
        verificationState: 'verified',
        citations: [{ label: 'Gignac & Erickson 2017', year: 2017 }],
      },
    ],
  }),
];

describe('Registry helpers for species stories and specimens', () => {
  it('resolves species summaries, curated stories, and the original T. rex specimens', () => {
    expect(getSpeciesBySlug('tyrannosaurus-rex')?.binomialName).toBe('Tyrannosaurus rex');
    expect(getSpeciesBySlug('nonexistent-species')).toBeUndefined();
    expect(getStoryForSpecies('tyrannosaurus-rex')?.chapters.length).toBeGreaterThanOrEqual(4);
    expect(getStoryForSpecies('triceratops-horridus')?.chapters.length).toBeGreaterThanOrEqual(4);
    expect(getStoryForSpecies('edmontosaurus-annectens')?.chapters.length).toBeGreaterThanOrEqual(4);
    expect(getSpecimenById('usnm-555000')?.catalogNumber).toBe('USNM PAL 555000');
    expect(getSpecimensForSpecies('tyrannosaurus-rex').map((s) => s.id)).toEqual([
      'usnm-555000',
      'fmnh-pr-2081',
      'mor-1125',
    ]);
  });
});

describe('StoryChapterRenderer & EvidenceDrawer', () => {
  const specimenRegistry: ContentRegistry = {
    ...CONTENT_REGISTRY,
    specimens: [
      FossilSpecimenSchema.parse({
        id: 'usnm-555000',
        catalogNumber: 'USNM 555000',
        nickname: "Nation's T. rex",
        speciesSlug: 'tyrannosaurus-rex',
        repository: 'Smithsonian National Museum of Natural History',
        localityLabel: { en: 'McCone County, Montana, USA' },
        formation: 'Hell Creek Formation',
        ageRangeMa: [68, 66],
        localityPrecision: 'verified_site',
        coordinatesLonLat: [-106.2, 47.7],
        preservedMaterial: { en: 'Partial skull and postcrania' },
        reconstructedNote: { en: 'Select missing elements cast for mount' },
        revealsNote: { en: 'Skeletal proportions and bite pathology' },
        scientificEvaluation: {
          status: 'observed',
          verificationState: 'verified',
          evidenceBasis: { en: 'Museum specimen record' },
          citations: [{ label: 'Smithsonian NMNH', url: 'https://www.si.edu/' }],
        },
      }),
    ],
  };

  it('renders all 9 StoryChapterSchema variants cleanly with Warm Paper styling', () => {
    render(
      <div>
        {ALL_NINE_CHAPTERS.map((chapter, idx) => (
          <StoryChapterRenderer
            key={chapter.id}
            chapter={chapter}
            chapterIndex={idx}
            originRegion="western-north-america"
            registry={specimenRegistry}
          />
        ))}
      </div>
    );

    for (const chapter of ALL_NINE_CHAPTERS) {
      const card = screen.getByTestId(`story-chapter-${chapter.id}`);
      expect(card.getAttribute('data-chapter-kind')).toBe(chapter.kind);
      expect(card.className).toContain('bg-[#F5F1E9]');
      expect(card.className).toContain('text-[#182E2C]');
      expect(screen.getByTestId(`chapter-evidence-btn-${chapter.id}`)).toBeTruthy();
    }

    // Verify ecology cross-links preserve origin URL params
    const triceratopsLink = screen.getByTestId('ecology-link-triceratops-horridus');
    expect(triceratopsLink.getAttribute('href')).toBe(
      '/species/triceratops-horridus?fromMa=70&fromRegion=western-north-america'
    );

    // Verify fossil_evidence renders both registered specimen metadata and unregistered ID pill gracefully
    expect(screen.getByTestId('specimen-card-usnm-555000')).toBeTruthy();
    expect(screen.getByText(/USNM 555000/)).toBeTruthy();
    expect(screen.getByTestId('specimen-pill-unregistered-future-specimen')).toBeTruthy();
  });

  it('opens EvidenceDrawer with separated scientific and media provenance and closes on Escape', () => {
    render(
      <StoryChapterRenderer
        chapter={ALL_NINE_CHAPTERS[0]}
        chapterIndex={0}
        originRegion="western-north-america"
      />
    );

    expect(screen.queryByTestId('evidence-drawer')).toBeNull();

    fireEvent.click(screen.getByTestId('chapter-evidence-btn-ch-narrative'));
    const drawer = screen.getByTestId('evidence-drawer');
    expect(drawer).toBeTruthy();
    expect(drawer.getAttribute('role')).toBe('dialog');
    expect(drawer.getAttribute('aria-modal')).toBe('true');

    const sciSection = within(drawer).getByTestId('evidence-drawer-scientific');
    expect(within(sciSection).getByText('Observed')).toBeTruthy();
    expect(within(sciSection).getByText('Verified Record')).toBeTruthy();
    expect(within(sciSection).getByText('Fowler 2017')).toBeTruthy();

    expect(within(drawer).getByText('AI-generated adaptation')).toBeTruthy();
    const legalSection = within(drawer).getByTestId('evidence-drawer-media-legal');
    expect(within(legalSection).getByText(/License: CC BY-SA 4.0/)).toBeTruthy();

    const mediaSciSection = within(drawer).getByTestId('evidence-drawer-media-science');
    expect(within(mediaSciSection).getByText('Concept Illustration')).toBeTruthy();
    expect(within(mediaSciSection).getByText('Provisional')).toBeTruthy();

    // Closes cleanly on Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('evidence-drawer')).toBeNull();
  });
});

describe('SpeciesStoryView', () => {
  it('renders graceful fallback dossier mode when no story chapters exist for a registry', () => {
    const emptyStoriesRegistry: ContentRegistry = {
      ...CONTENT_REGISTRY,
      speciesStories: [],
    };
    render(<SpeciesStoryView slug="tyrannosaurus-rex" registry={emptyStoriesRegistry} />);

    expect(screen.getByTestId('story-warm-paper-surface')).toBeTruthy();
    expect(within(screen.getByTestId('story-warm-paper-surface')).getByText('AI-generated adaptation')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Tyrannosaurus rex' })).toBeTruthy();
    expect(screen.getByTestId('story-fallback-notice')).toBeTruthy();

    // Preserves origin context on back links
    expect(screen.getByTestId('back-to-region-link').getAttribute('href')).toBe(
      '/ecosystems/western-north-america?fromMa=70&fromRegion=western-north-america'
    );
    expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
      '/?ma=70&region=western-north-america'
    );

    // Dossier evidence drawer works in fallback mode, surfaces silhouette provenance, and manages focus
    const dossierBtn = screen.getByTestId('species-evidence-btn');
    dossierBtn.focus();
    fireEvent.click(dossierBtn);
    const drawer = screen.getByTestId('evidence-drawer');
    expect(drawer).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByTestId('close-evidence-drawer-btn'));
    expect(within(drawer).getByTestId('evidence-drawer-silhouette')).toBeTruthy();
    expect(within(drawer).getByText(/Jack Mayer Wood via PhyloPic/)).toBeTruthy();
    const etymology = within(drawer).getByTestId('evidence-drawer-etymology');
    expect(within(etymology).getByText(/Osborn, 1905/)).toBeTruthy();
    expect(within(etymology).getByText(/tih-RAN-oh-SAWR-us reks/)).toBeTruthy();
    expect(screen.getByTestId('story-name-details').textContent).toContain('tih-RAN-oh-SAWR-us reks');
    expect(screen.getByTestId('story-name-details').textContent).toContain('Tyrant lizard king');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('evidence-drawer')).toBeNull();
    expect(document.activeElement).toBe(dossierBtn);
  });

  it('renders Spanish phonetic respelling and etymology on the story page without altering the binomial heading', () => {
    topic = '&locale=es';
    render(<SpeciesStoryView slug="tyrannosaurus-rex" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tyrannosaurus rex' })).toBeTruthy();
    const nameLine = screen.getByTestId('story-name-details').textContent ?? '';
    expect(nameLine).toContain('ti-ra-no-SAU-rus reks');
    expect(nameLine).toContain('Rey lagarto tirano');
    expect(nameLine).not.toMatch(/tiranosaurio/i);
  });

  it('renders full populated story chapters when provided', () => {
    const sampleStory = SpeciesStoryRecordSchema.parse({
      speciesSlug: 'tyrannosaurus-rex',
      subtitle: { en: 'Apex Predator of Late Maastrichtian Laramidia' },
      overview: { en: 'From agile juvenile to bone-crushing adult across Lancian floodplains.' },
      chapters: ALL_NINE_CHAPTERS,
    });

    const reader = () => <SpeciesStoryView slug="tyrannosaurus-rex" story={sampleStory} />;
    const { rerender } = render(reader());

    expect(screen.queryByTestId('story-fallback-notice')).toBeNull();
    for (const chapter of ALL_NINE_CHAPTERS) {
      topic = '&section=' + chapter.id;
      rerender(reader());
      expect(screen.getAllByTestId(/^story-chapter-ch-/)).toHaveLength(1);
      expect(screen.getByTestId(`story-chapter-${chapter.id}`)).toBeTruthy();
    }

    topic = '&section=ch-biomechanics';
    rerender(reader());
    fireEvent.click(screen.getByTestId('chapter-evidence-btn-ch-biomechanics'));
    const drawer = screen.getByTestId('evidence-drawer');
    expect(within(drawer).getByText('Bite Force Modeling')).toBeTruthy();
    expect(within(drawer).getByText('Gignac & Erickson 2017')).toBeTruthy();
  });

  it('renders all 6 StoryWidget variants, toggles reveal_card and growth_arc stages, and shows compact claim footer', () => {
    const widgets = [
      StoryWidgetSchema.parse({
        id: 'w-scale',
        kind: 'scale_comparison',
        title: { en: 'Body mass comparison' },
        metric: 'mass_kg',
        subjectMin: 6000,
        subjectMax: 8500,
        unit: 'kg',
        referenceObjectKey: 'compact_car',
        analogyText: { en: 'Roughly 4 to 6 compact cars.' },
        evidenceLevel: 'inferred',
      }),
      StoryWidgetSchema.parse({
        id: 'w-meter',
        kind: 'range_meter',
        title: { en: 'Bite force models' },
        unit: { en: 'plates', es: 'placas' },
        entries: [
          {
            label: { en: 'Dynamic jaw model' },
            min: 35,
            max: 57,
            evidenceLevel: 'model_reconstruction',
            highlight: true,
          },
        ],
      }),
      StoryWidgetSchema.parse({
        id: 'w-arc',
        kind: 'growth_arc',
        title: { en: 'Growth arc' },
        unitLabel: { en: 'Relative scale' },
        stages: [
          {
            label: { en: 'Hatchling' },
            sizeLabel: { en: '~2.5 kg' },
            relativeScale: 0.1,
            detail: { en: 'Early hatchling estimate.' },
            evidenceLevel: 'inferred',
          },
          {
            label: { en: 'Disputed juvenile' },
            sizeLabel: { en: 'Debated' },
            relativeScale: 0.45,
            uncertainZone: true,
            detail: { en: 'Nanotyrannus debate note.' },
            evidenceLevel: 'uncertain',
          },
        ],
      }),
      StoryWidgetSchema.parse({
        id: 'w-matrix',
        kind: 'completeness_matrix',
        title: { en: 'Skeleton coverage' },
        zones: [
          { zone: 'skull', status: 'recovered' },
          { zone: 'forelimbs', status: 'partial' },
          { zone: 'tail', status: 'missing' },
          { zone: 'armor_integument', status: 'unknown' },
        ],
      }),
      StoryWidgetSchema.parse({
        id: 'w-reveal',
        kind: 'reveal_card',
        mode: 'fun_fact',
        prompt: { en: 'Hidden clue inside leg bone' },
        reveal: { en: 'Medullary bone suggests egg production.' },
        evidenceLevel: 'inferred',
      }),
      StoryWidgetSchema.parse({
        id: 'w-stat',
        kind: 'stat_callout',
        headline: { en: '718–2,974 MPa' },
        subtext: { en: 'Estimated tooth-tip pressure on bone.' },
        evidenceLevel: 'model_reconstruction',
      }),
    ];

    render(
      <div>
        {widgets.map((widget) => (
          <StoryWidgetRenderer key={widget.id} widget={widget} locale="en" />
        ))}
      </div>
    );

    expect(screen.getByTestId('widget-scale-comparison-w-scale')).toBeTruthy();
    expect(screen.getByTestId('widget-range-meter-w-meter').textContent).toContain('plates');
    expect(screen.getByTestId('widget-completeness-matrix-w-matrix').textContent).toContain('Missing');
    expect(screen.getByTestId('widget-stat-callout-w-stat')).toBeTruthy();

    // Growth arc switches selected stage detail interactively
    fireEvent.click(screen.getByTestId('growth-arc-stage-w-arc-1'));
    expect(screen.getByText('Nanotyrannus debate note.')).toBeTruthy();

    // Reveal card toggles aria-expanded cleanly
    const toggle = screen.getByTestId('reveal-toggle-w-reveal');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Medullary bone suggests egg production.')).toBeTruthy();

    cleanup();

    // Verify Spanish localization of range_meter.unit and completeness_matrix missing status
    render(
      <div>
        <StoryWidgetRenderer widget={widgets[1]} locale="es" />
        <StoryWidgetRenderer widget={widgets[3]} locale="es" />
      </div>
    );
    expect(screen.getByTestId('widget-range-meter-w-meter').textContent).toContain('placas');
    expect(screen.getByTestId('widget-completeness-matrix-w-matrix').textContent).toContain('Ausente');

    cleanup();

    // Compact footer avoids repeating claim prose inline while EvidenceDrawer exposes full claims
    render(
      <StoryChapterRenderer
        chapter={ALL_NINE_CHAPTERS[0]}
        chapterIndex={0}
        originRegion="western-north-america"
      />
    );
    expect(screen.queryByText('Occurrences span multiple Lancian formations.')).toBeNull();
    expect(screen.getByText('AI-generated adaptation').closest('figcaption')).toBeTruthy();
    fireEvent.click(screen.getByTestId('chapter-evidence-btn-ch-narrative'));
    expect(screen.getByText('Occurrences span multiple Lancian formations.')).toBeTruthy();
  });
});

it('resolves Eoraptor independently of a Cretaceous origin', () => {
  render(<SpeciesStoryView slug="eoraptor-lunensis" />);
  const species = getSpeciesBySlug('eoraptor-lunensis')!;
  expect(screen.getByText(species.ageRangeMa.join('\u2013') + ' Ma', { exact: false })).toBeTruthy();
  expect(screen.getByText(/Target Collection Window: .*Ischigualasto Formation/)).toBeTruthy();
  expect(screen.getByText(/Paleomap Slice: ~230 Ma PALEOMAP/)).toBeTruthy();
  expect(screen.getByText(/Paleomap Slice: .*Late Triassic/)).toBeTruthy();
  fireEvent.click(screen.getByTestId('open-provenance-btn'));
  expect(screen.getByTestId('provenance-dialog').textContent).toContain('230 Ma');
  expect(screen.getByTestId('back-to-map-link').getAttribute('href')).toBe(
    '/?ma=230&region=ischigualasto-basin'
  );
});
