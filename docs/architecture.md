# Evofera Architecture and Product Baseline

Evofera is an interactive prehistoric-Earth and dinosaur evolution web application built around [Evofera_Experience_Design_Blueprint_v1.md](evofera/Evofera_Experience_Design_Blueprint_v1.md). This document owns technical decisions, product rationale, scientific provenance rules, operating workflows, current status, known limitations, and phase authorization boundaries.

## 1. Product Vision, Naming, and Experience Rationale

Evofera exists to make paleontology and evolutionary science accessible to visitors with little prior background in roughly five minutes, while remaining rewarding for the project owner to explore. Dinosaurs are presented as real animals with behaviors, environments, adaptations, and ecological relationships rather than movie monsters.

An earlier prototype failed by reading like a dense scientific paper. Evofera inverts that flow: visitors encounter an inviting prehistoric world first, discover an animal, and open deeper scientific evidence only on demand, ensuring a short visit feels complete on its own.

The working name **Evofera** highlights evolution, works naturally in both English and Spanish, and leaves room for wider natural-history coverage later without complicating the dinosaurs-only initial scope. Visually, main exploration surfaces favor atmospheric prehistoric immersion while deep-reading views adopt natural-history atlas clarity (`#08181A` abyss, `#113536` forest teal, `#275653` moss, `#B58C4F` brass, `#F5F1E9` warm paper, `#182E2C` ink, `Cormorant Garamond`, and `Plus Jakarta Sans`). Desktop and mobile require distinct device-native interactions (`>= 44 x 44 CSS px` targets, non-modal peek sheets, gesture alternatives, and `prefers-reduced-motion` support) because mobile usability determines whether the experience succeeds.

Mockups under [docs/evofera/assets/](evofera/assets/) are visual inspiration only and contain documented factual and cartographic errors (monolithic `Laurasia`/`Gondwana` labels at 68 Ma, `"Sakaktchewan"` typo, Miocene Harrison Formation and Campanian Judith River Formation listed on a *Tyrannosaurus rex* view, MOR 1125 paired with a full skull mount, and FMNH PR 2081 dated 1987 instead of 1990). Never copy mockup text, pins, or map shapes as factual data.

## 2. Architecture and Product Status Matrix

### Implemented Behavior (Phase 0A Technical Foundation)

| Component | Implementation | Location |
| :--- | :--- | :--- |
| Static web shell | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 with `output: 'export'` and `images: { unoptimized: true }` | [next.config.ts](../next.config.ts), [src/app/](../src/app/) |
| 2D paleomap renderer | OpenLayers + `proj4` configured for Equal Earth (`EPSG:8857`, 2:1 tile grid) with React Portal overlay marker and decluttered canvas labels | [PaleomapFeasibilityView.tsx](../src/components/map/PaleomapFeasibilityView.tsx) |
| Paleomap build pipeline | Python script warping `Map17` (6-arcmin PaleoDEM) and `70Ma_CS_v7`/`70Ma_CM_v7` into 682 WebP tiles (`z=0..4`, 1,524,726 bytes) and pre-projected `EPSG:8857` GeoJSON overlays (265,279 bytes) | [build_paleomap_0a.py](../scripts/paleomap/build_paleomap_0a.py), [public/data/paleomap/](../public/data/paleomap/) |
| Provenance & i18n-ready content | Typed snapshot/region/dataset modules separating `legalRights` from `scientificEvaluation`, plus `LocalizedText` (`en` active, optional `es`) | [maastrichtian.ts](../src/content/paleomap/maastrichtian.ts), [en.ts](../src/content/locales/en.ts) |
| Engineering harness | Remora pinned to commit `38d582e28bc537a1f0d2f9009cbe360b533a68a9` (`typescript`, `python`, `web`; targets `antigravity`, `codex`, `cursor`) | [.remora/installation.json](../.remora/installation.json) |

### Approved Decisions and Rationale

| Decision | Rationale |
| :--- | :--- |
| **Validate UX and mobile before heavy architecture** | Beautiful mockups do not prove an enjoyable interactive product; testing the paleomap and primary flow early avoids locking in premature schemas or automation. |
| **Next.js App Router (`output: 'export'`) without backend** | Supports static CDN hosting, clean route metadata for future species/collection pages, and zero operational server/database overhead. |
| **Separate Ancient Earth (2D) from Fossil Record (modern)** | The two maps answer different questions: Ancient Earth groups animals into prehistoric regional ecosystems instead of pinpoint species markers (which imply false single-bed coexistence), while Fossil Record maps real discoveries on modern terrain. A 2D paleomap is sufficient to validate the experience; a 3D globe is deferred. |
| **OpenLayers + `proj4` (`EPSG:8857`) for Ancient Earth** | Renders pre-projected Equal Earth XYZ tiles and vector overlays at 60fps without Web Mercator high-latitude distortion or runtime raster reprojection. |
| **Single curated Late Cretaceous map (no 70/65 Ma toggle)** | Avoids mixing incompatible plate models/ages and avoids inventing interpolated 68 Ma shorelines. Inspection showed Cao et al. (2017) jumps `76 Ma -> 53 Ma`, and GPlates `time=68` rotates only modern coastlines without epicontinental seas. |
| **70 Ma PALEOMAP + 68–66 Ma distinguished fossil context** | `Scotese & Wright (2018) Map17` (plate model `70 Ma`, stratigraphic Maastrichtian `~69 Ma`) and `Kocsis & Scotese (2021) 70Ma_CS_v7` share one consistent `PALEOMAP` baseline (`CC BY 4.0`). All 60 sampled PBDB Maastrichtian *T. rex*, *Triceratops*, and *Edmontosaurus* occurrences (`pgm=scotese`) map onto `70Ma_CS_v7` land. |
| **Mixed-media visual asset policy (approved general policy)** | No single medium satisfies every visual need. Evofera combines licensed paleoart, museum photographs, fossil scans, programmatic maps/diagrams, and AI-assisted media. AI imagery/video suits environments and atmosphere; AI-assisted animal reconstructions require reference images, scientific review, and disclosure. Complex AI-generated anatomical SVGs are avoided, 3D models remain optional (an inaccurate 3D model is worse than a good illustration), and `legalRights` stays separate from `scientificEvaluation`. |
| **Flexible species-specific stories and varying depth** | Different species highlight different science (e.g., *T. rex* ontogeny/bite/ecology vs. a fragmentary dinosaur explaining how limited fossils inform inference). Species stories link across ecological or evolutionary relationships without inventing fights or promoting plausible adaptations as settled causes. |
| **EN/ES structure without premature translation** | `LocalizedText` and centralized copy modules prevent hardcoded UI concatenation while deferring Spanish translation until Phase 4. |

### Provisional Proposals (Not Yet Authorized or Implemented)

| Proposal | Target Phase | Authorization Status | Notes |
| :--- | :--- | :--- | :--- |
| Zod validation schemas (`src/lib/schemas/`) | Phase 0B | Not yet authorized | Structural validation only; does not substitute for scientific review or citation verification. |
| Non-modal multi-snap mobile drawer (`Vaul modal={false}`) | Phase 1 | Not yet authorized | Keeps paleomap pan/zoom active in `Peek`/`Half` states alongside keyboard/button snap controls. |
| MapLibre GL JS + OpenFreeMap/Protomaps + Macrostrat MVT tiles | Phase 3 | Not yet authorized | Provisionally approved for the modern Fossil Record map only; intentionally absent prior to Phase 3. |
| Multi-epoch expansion (`~150 Ma`, `~225 Ma`) & `es` translations | Phase 4 | Not yet authorized | Deferred until the primary Late Cretaceous route is validated end-to-end. |
| Repeatable species onboarding & verification workflows | Post-prototype | Not yet authorized | Planned as agent-independent repository skills/procedures without modifying UI logic. |

### Unresolved Questions

1. **Physical Mobile Validation:** Phase 0A passed emulated mobile Chrome checks, but physical mobile device testing remains outstanding.
2. **Phase 1 Visual Refinements & Asset Sourcing:** Visual polish on the paleomap carries into Phase 1, and individual sourcing for *Tyrannosaurus rex*, *Triceratops*, and *Edmontosaurus* illustrations (licensed paleoart vs. reference-guided illustrations) remains undecided.
3. **Phase 1 Route & State Shape:** Final URL structure for preserving `ma` and `region` across Ancient Earth, Regional Collections, and Species Stories.
4. **Phase 3 Modern Basemap Hosting:** Public `OpenFreeMap` endpoints vs. self-hosted `Protomaps PMTiles`.
5. **Automated Test Tooling:** Exact choice of unit and E2E test dependencies (`Vitest`, `Playwright`) when added to `package.json` in Phase 0B.
6. **Phase Authorization & Pipeline Design:** Timing for authorizing Phase 0B/Phase 1 and designing the research/verification pipeline contracts.

## 3. Scientific Integrity, Evidence Depth, and Visual Provenance

1. **Legal vs. scientific separation:** Every dataset and visual asset tracks legal rights (`license`, `licenseUrl`, `attributionRequired`, `derivativesPermitted`) separately from scientific status (`observed`, `inferred`, `uncertain`, `model_reconstruction`) and verification state.
2. **Evidence labels and uncertainty:** Claims distinguish `Observed` (documented specimen/measurement), `Inferred` (supported biomechanical/ecological model), and `Uncertain` (contested science such as juvenile *T. rex* vs. *Nanotyrannus* ontogeny or exact 68 Ma shoreline position). Scientific disagreements are explained clearly to casual visitors with optional citations.
3. **Incomplete records and reconstructions:** Profiles must not pad uniform depth when fossils are scarce; limited evidence is itself educational. Complete artistic reconstructions are acceptable for incomplete taxa when reasonably supported and when recovered vs. inferred anatomy is clearly distinguished.
4. **Precision guardrails:** Regional collections carry coexistence caveats (`68–66 Ma` age compatibility, not single-bed coexistence). Modern fossil localities must respect repository precision (`county` or `formation` centroid when exact quarry coordinates are restricted).

## 4. Operating Model and Content Maintenance Rationale

Evofera is built for agent-assisted development and maintenance while keeping the codebase reviewable:

- **Owner and agent responsibilities:** Because the project owner is not a paleontologist, scientific accuracy cannot rely on owner intuition. The owner directs product priorities, evaluates visitor experience, protects codebase maintainability, and decides major product, scientific, licensing, and infrastructure questions. Agents handle routine engineering and primary-source scientific grounding.
- **Harness boundary:** Remora owns general engineering standards and development workflows under `.remora/` and `.agents/skills/`. Evofera owns product requirements, scientific rules, and future research/verification procedures without duplicating Remora's guidance.
- **Separation of research and verification:** Adding species (individually or in batches) must work through data files without editing UI code. When built, research agents (source gathering and drafting) and verification agents (cross-checking claims against primary sources, flagging overstated certainty, and auditing asset plausibility/licenses) must remain separate responsibilities implemented as provider-independent repository workflows. Automated checks increase confidence but never equate to professional scientific peer review.
- **Literature update workflow (target model):** Any interchangeable external research monitor may surface a relevant paper without needing GitHub or IDE access; the owner forwards the link or summary to a coding agent, which investigates the claim independently and prepares a PR with supporting sources and rationale if an update is warranted. A dedicated "recent discoveries" UI section remains a future option, not a current requirement.

## 5. Known Limitations (Phase 0A)

- **Physical mobile gap:** Emulated mobile touch verification (`390x844`) passed, but physical mobile device testing has not yet been executed.
- **Visual polish carry-over:** Phase 0A is approved as a technical foundation; further visual refinements belong to Phase 1.
- **Temporal offset:** The map uses the `70 Ma` (`~69 Ma` Maastrichtian) PALEOMAP slice while Western North America target collections span `~68–66 Ma`, when the Western Interior Seaway continued retreating.
- **Coastline model basis:** `70Ma_CS_v7` depicts Kocsis & Scotese (2021) maximum transgressive surfaces; `build_paleomap_0a.py` prioritizes `70Ma_CS_v7` over raw `Map17` elevation at sea-level transitions so flooded interior seaways render as water.
- **Abyssal seafloor smoothing:** Ocean depths greater than `2,100 m` are lightly Gaussian-smoothed in `build_paleomap_0a.py` to soften synthetic Pacific plate-stitching seams while keeping terrestrial terrain unmodified.
- **Generalized region geometry:** The *Western North America (Laramidia)* polygon is a broad coastal corridor, not a local habitat map.
- **Host build constraint:** On Windows hosts with tight virtual commit, `tsc` and `next build` require bounded V8 heap (`--max-old-space-size=256`/`320`) and `RAYON_NUM_THREADS=1`.

## 6. Development Phases

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 0A** | Equal Earth (`EPSG:8857`) paleomap feasibility prototype (`70 Ma` PALEOMAP + `70Ma_CS_v7`) | Approved as technical foundation (Phase 1 visual polish & physical mobile test pending) |
| **Phase 0B** | Design tokens, EN/ES localization plumbing, Zod structural schemas, test runner setup | Not yet authorized |
| **Phase 1** | Ancient Earth visual polish + *Western North America* Regional Collection (*T. rex*, *Triceratops*, *Edmontosaurus*), desktop & mobile parity | Not yet authorized (initial feature priority) |
| **Phase 2** | *T. rex* species story + linked *Triceratops* discovery | Not yet authorized |
| **Phase 3** | Fossil Record modern map (MapLibre + Macrostrat) with verified specimens | Not yet authorized |
| **Phase 4** | Additional epochs, Spanish (`es`) localization, global search, pre-production hardening | Not yet authorized |
