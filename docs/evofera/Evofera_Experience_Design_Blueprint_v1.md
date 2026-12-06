# Evofera — Experience Design Blueprint

**Version:** 1.0  
**Date:** November 15, 2026  
**Purpose:** Human-readable and coding-agent-ready experience design reference.  
**Status:** Working design, not final production requirements.

> **Important:** Every image in `assets/` is an AI-generated design mockup. They are *not* verified paleogeographic maps, specimen records, or anatomically authoritative dinosaur reconstructions. Do not publish them as scientific evidence.

**Version:** 1.0 · **Status:** working design · **Date:** November 15, 2026

![Regional collection concept. Layout and atmosphere only; species art and geography are unverified.](assets/regional_collection_desktop.jpg)

> **The central promise** — Make dinosaurs feel like real, extraordinary animals — not movie monsters — through immersive exploration, compelling evolutionary stories, and clear links to actual evidence.

This blueprint captures agreed product behavior and provisional design choices. It deliberately avoids locking the full technology stack or automating scientific publishing before the experience is tested.

**01 / NORTH STAR**

# The product we are designing

Evofera is an interactive window into prehistoric Earth. A casual visitor should be able to open it, discover something remarkable in about five minutes, and choose to explore deeper without ever feeling assigned a textbook.

## Core design principles

| Principle | Practical interpretation |
|---|---|
| Wonder before information | Lead with ancient Earth, animal imagery, and one compelling question; reveal detail on demand. |
| Real animals, not monsters | Show dinosaur ecology, adaptations, life stages, and relationships rather than generic combat spectacle. |
| Evolution explains the extraordinary | Every species story answers what made the animal distinctive and how its traits fit its lineage and environment. |
| Evidence stays visible | Clearly separate observed fossils, scientific inference, and artistic interpretation. |
| Mobile is a first-class experience | Create touch-first map, collection, and story patterns — not a shrunk desktop layout. |
| Curiosity is the navigation | Let regions lead to animals, animals to connected species, and stories to genuine discoveries. |

## The audience and the visit

- Primary: people who are curious about dinosaurs but do not want to read dense reference articles.
- Secondary: enthusiastic visitors who want to go from engaging stories to specimens, studies, and uncertainty.
- Typical visit: about five minutes of effortless discovery; further reading must be optional, not required.

## What Evofera is not

Not a static encyclopedia index, a monster-fighting simulator, a collection of generic AI dinosaurs, or a map claiming to know an exact habitat from a single fossil locality.

> **Current scope** — Dinosaurs only. The name can support wider prehistoric-life coverage later, but this release should not expand into all extinct animals.

**02 / EXPERIENCE MODEL**

# The journey from Earth to evidence

## Primary visitor journey

| Step | Visitor sees | Visitor action |
|---|---|---|
| 01 · Discover | Immersive ancient Earth map with a time control | Choose 68 Ma or another curated moment. |
| 02 · Select region | Highlighted ancient land area and short region introduction | Open its dinosaur collection. |
| 03 · Meet animals | Large illustrated species cards with one-line hooks | Choose Tyrannosaurus rex. |
| 04 · Follow a story | Short, visually distinct chapters about growth, bite, and ecology | Explore one chapter or related Triceratops. |
| 05 · Check evidence | Modern fossil map with documented specimens and context | See what was found and how we know. |
| 06 · Continue | Return path to the same time/region context | Keep exploring, without restarting. |

## Four connected experiences

| Surface | Purpose | Entry / exit |
|---|---|---|
| Ancient Earth | Discover prehistoric geography and time | Home → region; return with location and time preserved. |
| Regional Collections | Meet species linked to a specific time-and-place context | Map → region → species story. |
| Species Stories | Learn what makes an animal extraordinary | Collection → chapters → related species or evidence. |
| Fossil Record | Inspect discoveries and separate observation from reconstruction | Story → evidence → story / map. |

> **Context rule** — The user should never lose their place. Returning from T. rex should restore the same 68 Ma timeline setting and western North America selection.

## Core navigation

Desktop: Explore, Ecosystems, Species, Fossil Record, About. Mobile: an unobtrusive header, search, and a compact menu. Exploration remains the primary route; navigation supports direct access without replacing it.

**03 / SURFACE ONE**

# Ancient Earth: the home experience

The opening screen is predominantly a scientifically reconstructed 2D paleomap, styled like a cinematic natural-history atlas. The map is the product — not a background behind a large hero headline.

## Behavior contract

- Show a world overview for the selected geological snapshot; allow pan and zoom.
- Show a restrained number of region/collection markers at world scale, not one marker per species.
- When a region is selected, visually highlight it and reveal a collection preview.
- Time navigation updates geography and eligible region collections together; use curated dated snapshots rather than promise exact frame-by-frame Earth history.
- Provide a clear way to reset the map, change time, or search for a species.

## Desktop / mobile

| Desktop | Mobile |
|---|---|
| Wide map; right or bottom overlay for region/species preview. Timeline anchored along the bottom. | Fullscreen touch map; compact date control; region opens a draggable sheet (peek → half → expanded). |
| Mouse/trackpad pan and zoom; keyboard accessible controls. | Pinch to zoom; one-handed access to primary controls; keep map visible until deep dive. |

![Ancient Earth mobile mood reference. Map shapes, labels, and organism imagery are not verified.](assets/ancient_earth_mobile.jpg)

**04 / SURFACE TWO**

# Regional Collections: a world with inhabitants

Selecting an ancient region reveals a visually rich collection of dinosaurs associated with that region and time slice. This is not a pinpoint fossil map. It is a gateway into ecosystems and interesting animals.

![Desktop collection composition: map context + large illustrated species cards. Concept only.](assets/regional_collection_desktop.jpg)

## Collection presentation

- Lead with the region name, geological date, and a short ecological hook; avoid an academic regional essay.
- Give each species a clear illustration, name, and intriguing distinguishing feature — not a generic fact list.
- Use a spacious responsive gallery: multiple cards on desktop, horizontally swipeable or vertically stacked options on mobile.
- Allow quick return to the map, retaining the selected time and region.

> **Scientific placement rule** — A broad ancient region is not evidence that every species in its collection coexisted. Collection membership must require compatible age ranges and defensible geographic association; narrower formation/ecosystem collections may be more precise.

**05 / SURFACE THREE**

# Species Stories: curiosity becomes understanding

The species landing view is an immersive story, not a long article. The quick experience should stand on its own; deeper scientific detail is available through expandable sections and fossil evidence links.

![T. rex desktop story concept. Art, bite-force numbers, specimen details, and depiction of encounters must be verified.](assets/species_story_desktop.jpg)

## Suggested T. rex chapter sequence

| Chapter | Visitor takeaway | Potential interaction |
|---|---|---|
| Growth | An animal whose proportions and capabilities changed across life stages. | Age-stage comparison with documented uncertainty. |
| Bite | Powerful jaws, teeth, and skull adaptations for feeding. | Annotated skull / tooth comparison using verified references. |
| Ecosystem | A predator sharing habitats with formidable herbivores. | Linked Triceratops profile and evidence-based ecology. |
| How we know | Fossils support some claims; others remain inferred. | See specimen scans, source-backed claims, and modern fossil map. |

> **Storytelling boundary** — Do not claim that armor evolution definitively caused T. rex bite strength, or that T. rex vs Triceratops was a 50/50 fight. Show compelling hypotheses without promoting them as settled fact.

**06 / SURFACE FOUR**

# Fossil Record: the evidence behind the story

The fossil experience uses a modern map rather than the paleomap. Its job is to show where documented discoveries were made and exactly what the physical evidence supports.

![Desktop fossil-record concept. Map pins, specimen text, geological units, and photos are illustrative, not verified.](assets/fossil_record_desktop.jpg)

## Specimen interaction

- Begin with documented fossil sites or verified specimen records; cluster markers until zoomed in.
- Selecting a marker reveals specimen ID, repository, locality precision, formation, estimated age, material found, and a source link — only when verified.
- Offer a “What was found / What was reconstructed / What it reveals” structure; uncertainty is part of the experience.
- Return to the matching species story or the relevant ancient ecosystem without implying present coordinates are ancient habitats.

> **Location accuracy** — Do not invent exact fossil coordinates or show restricted sites at misleading precision. Support generalized regional placement when precise locality data are not public or reliable.

**07 / RESPONSIVE EXPERIENCE**

# Mobile is a distinct exploration mode

Mobile is not a cramped desktop screen. Prioritize immersive map space, thumb-friendly controls, readable text, and progressive disclosure. The same underlying content can have a different presentation.

Mobile references: [Ancient Earth](assets/ancient_earth_mobile.jpg), [Species Stories](assets/species_story_mobile.jpg), [Fossil Record](assets/fossil_record_mobile.jpg).

## Mobile interaction states

| State | Map remains visible? | Purpose |
|---|---|---|
| Peek | Yes, almost entirely | A species name, visual cue, and one discovery hook. |
| Half sheet | Yes, partially | Short synopsis, image, related discoveries, open story action. |
| Full story | No; focused reading | Immersive vertical chapters and deeper evidence links. |

## Mobile guardrails

- Minimum comfortable touch targets: aim for 44 × 44 CSS px, with sufficient space between controls.
- Avoid small text placed directly on busy paleoart; use solid or strongly subdued backgrounds behind copy.
- Do not trap map scroll or pinch gestures inside horizontal species carousels.
- Honor reduced-motion preferences and provide non-gesture alternatives for key actions.

**08 / DESIGN SYSTEM · PROVISIONAL**

# Visual identity and interaction language

The current creative direction is a hybrid: prehistoric-world atmosphere for exploration, and refined natural-history-atlas clarity for deep dives. These are starting tokens to test in a prototype, not final brand guidelines.

## Working palette

| Token | Example | Use |
|---|---|---|
| Forest / deep teal | #113536 | Navigation, panels, atmospheric dark surfaces. |
| Moss / teal | #275653 | Secondary panels and map support. |
| Warm paper | #F5F1E9 | Long-form reading and atlas-style deep dives. |
| Amber / brass | #B58C4F | Selected markers, focus accents, calls to action — restrained. |
| Body ink | #182E2C | Readable body copy on light backgrounds. |

## Typography and density

- Pair an expressive serif display face with a highly readable sans-serif for navigation, labels, and body text.
- Keep everyday body text around 16–18 CSS px on mobile, with generous line spacing; treat values as prototypes to test.
- Use large immersive images but give supporting copy breathing room. A five-minute experience is not a page with four dense cards.
- Make one call to action primary in each state. Avoid repeated gold outlines and competing controls.

## Motion and transitions

| Moment | Preferred treatment |
|---|---|
| Time changes | Brief transition between curated paleogeographic snapshots; never imply scientific precision the data lacks. |
| Select region | Smooth zoom/highlight and a collection preview; preserve map bearings. |
| Open species | Cinematic but fast transition into story, with a reliable back path. |
| Open specimen | Map marker selection plus accessible detail sheet; no forced motion. |
| Ambient effects | Very subtle ocean, lighting, or parallax; respect battery/performance and reduced motion. |

> **Do less, better** — The generated mockups lean heavily on gold borders, elaborate backgrounds, and dense cards. The actual UI should simplify this: the Earth and animals remain the focus.

**09 / CONTENT PRESENTATION RULES**

# Scientific and visual integrity

Scientific credibility is part of the product experience, not a hidden backend requirement. Visitors must be able to tell where the evidence ends and interpretation begins.

## Every informative visual needs a status

| Asset type | Best source / method | Required treatment |
|---|---|---|
| Paleomap | Published / licensed paleogeographic reconstruction | Display chosen time, model attribution, and approximation caveat. |
| Fossil photo / scan | Museum repository or authorized collection | Use documented specimen ID, permissions, and accurate captions. |
| Skeletal diagram | Scientifically reviewed reconstruction | Distinguish recovered from restored parts when supported. |
| Living dinosaur paleoart | Licensed expert art or carefully reviewed AI-assisted image | Label as reconstruction; review anatomy and uncertainty. |
| Ancient landscape | Licensed illustration or AI-assisted atmospheric art | Avoid implying a precise vegetation / landscape reconstruction. |
| AI video / motion | Short atmospheric or instructional sequences | Never portray speculative behavior as captured historical fact. |
| SVG and UI graphics | Code-generated shapes and simple vector icons | Use for interface and schematic diagrams, not detailed anatomy by default. |

## Three evidence labels

| Level | Meaning | Example phrasing |
|---|---|---|
| Observed | Directly documented specimen or measured feature. | “This specimen preserves…” |
| Inferred | Supported interpretation, comparison, or reconstruction. | “Researchers infer…” |
| Uncertain | Contested, poorly preserved, or unknown. | “One hypothesis is…” / “Not known.” |

## Publication-quality checks

- Cite source records and dates for claims; distinguish research conclusions from summaries and illustrations.
- Avoid presenting AI-generated fossil images, invented specimen codes, or unsupported location pins as data.
- Require assets to have recorded license, creator, attribution requirements, and permitted derivative uses.
- When evidence conflicts, disclose uncertainty instead of forcing one confident narrative.

**10 / SCOPE AND ACCEPTANCE**

# The first functional prototype

Prototype only one polished end-to-end journey, with honest sample data and a small number of scientifically curated records. Prioritize interactions, mobile quality, and visual readability over expanding the species catalog.

## Build now / defer

| Build for prototype | Do not build yet |
|---|---|
| A 2D map at one curated ~68 Ma paleogeographic snapshot. | Interactive global 3D globe or continuous geological simulation. |
| One selectable western North America regional collection. | Hundreds of regions or automated mass species publishing. |
| T. rex teaser and story; Triceratops as a linked discovery. | Full encyclopedic article for every species. |
| Mobile bottom sheet, responsive card gallery, working back navigation. | Fully custom cinematic video for every scene. |
| Modern map with a few validated fossil records and source links. | Precise global fossil database without curation. |
| Temporary, visibly labeled concept imagery where real assets are unavailable. | Production launch with unverified AI reconstructions. |

## Definition of a successful prototype

- A first-time visitor understands that the map can be explored without an instruction overlay.
- Desktop: map, preview, and timeline coexist without clutter; mobile: each has a clear accessible state.
- A visitor can finish Ancient Earth → region → T. rex → fossil evidence → back to map without getting lost.
- The first T. rex story is engaging to skim in five minutes; deeper reading is optional.
- All interactive controls function by touch, mouse, and keyboard; essential content is screen-reader navigable.
- No scientific placeholders are mistaken for factual specimen or location records.
- Layout remains readable on narrow phones and common desktop widths without clipping.

> **Success is qualitative first** — Test with real browsing, not only screenshot comparisons. A less ornate but easier-to-explore prototype is a better outcome than a pixel-perfect recreation of concept art.

**11 / IMPLEMENTATION GUIDANCE**

# Agent handoff and unresolved decisions

## Instructions for the coding agent

- Treat this blueprint as product guidance and the included images as mood references, not pixel-perfect or scientific sources.
- Implement layout and interaction states with clean, reusable components, especially map shell, collection cards, story chapters, and specimen sheets.
- Keep region/species/fossil presentation data separate from UI components so scientific content can be replaced independently.
- Put real source-backed data in the prototype where feasible. Mark all remaining placeholders visibly and keep them out of production pathways.
- Favor predictable performance and accessibility over animation density, 3D effects, and decorative complexity.
- Do not invent scientific content, map coordinates, sources, citations, or licensed asset permissions.

## Decisions already made

| Committed direction | Open for prototyping |
|---|---|
| Name: Evofera (working name). | Final logo/icon and final font pairing. |
| 2D interactive ancient map first; 3D later maybe. | Map rendering library and paleomap source/license. |
| Ancient region collections; modern fossil sites separately. | Exact time snapshots and regional boundaries. |
| Immersive stories with evidence drill-down. | Chapter pacing and visual interactions. |
| Desktop and mobile deserve independent design effort. | Microinteractions, exact spacing, and motion timing. |

## Prototype feedback prompts

After the first working build, evaluate five things: Is the map inviting? Is regional discovery clear? Are T. rex stories readable and memorable? Is fossil evidence clearly different from creative reconstruction? Does the mobile version feel equally complete?

> **Future architecture** — Research agents, verification skills, recurring literature monitoring, batch species creation, and automated pull requests are planned separately. Their eventual data contracts should support this experience, not determine its visual design.

---
**Document status:** Design blueprint v1.0. Decisions and aesthetics remain iterative until an interactive prototype is tested.