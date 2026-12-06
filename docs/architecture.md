# Evofera Architecture and Product Baseline

Evofera is an interactive prehistoric-Earth and dinosaur evolution web application built around [Evofera_Experience_Design_Blueprint_v1.md](evofera/Evofera_Experience_Design_Blueprint_v1.md). This document owns technical decisions, product rationale, scientific provenance rules, operating workflows, current status, known limitations, and phase authorization boundaries.

## 1. Product Vision, Naming, and Experience Rationale

Evofera exists to make paleontology and evolutionary science accessible to visitors with little prior background in roughly five minutes, while remaining rewarding for the project owner to explore. Dinosaurs are presented as real animals with behaviors, environments, adaptations, and ecological relationships rather than movie monsters.

An earlier prototype failed by reading like a dense scientific paper. Evofera inverts that flow: visitors encounter an inviting prehistoric world first, discover an animal, and open deeper scientific evidence only on demand, ensuring a short visit feels complete on its own.

The working name **Evofera** highlights evolution, works naturally in both English and Spanish, and leaves room for wider natural-history coverage later without complicating the dinosaurs-only initial scope. Visually, main exploration surfaces favor atmospheric prehistoric immersion while deep-reading views adopt natural-history atlas clarity (`#08181A` abyss, `#113536` forest teal, `#275653` moss, `#B58C4F` brass, `#F5F1E9` warm paper, `#182E2C` ink, `Cormorant Garamond`, and `Plus Jakarta Sans`). Desktop and mobile require distinct device-native interactions (`>= 44 x 44 CSS px` targets, non-modal peek sheets, gesture alternatives, and `prefers-reduced-motion` support) because mobile usability determines whether the experience succeeds.

Mockups under [docs/evofera/assets/](evofera/assets/) are visual inspiration only and contain documented factual and cartographic errors (monolithic `Laurasia`/`Gondwana` labels at 68 Ma, `"Sakaktchewan"` typo, Miocene Harrison Formation and Campanian Judith River Formation listed on a *Tyrannosaurus rex* view, MOR 1125 paired with a full skull mount, and FMNH PR 2081 dated 1987 instead of 1990). Never copy mockup text, pins, or map shapes as factual data.

## 2. Architecture and Product Status Matrix

### Implemented Behavior (Phase 0A through Phase 1 Stack 1, pending merge)

| Component | Implementation | Location |
| :--- | :--- | :--- |
| Static web shell | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 with `output: 'export'` and `images: { unoptimized: true }` | [next.config.ts](../next.config.ts), [src/app/](../src/app/) |
| 2D paleomap renderer | OpenLayers + `proj4` configured for Equal Earth (`EPSG:8857`, 2:1 tile grid), registry-backed region overlays, URL query sync, and provenance dialog | [AncientEarthMap.tsx](../src/components/map/AncientEarthMap.tsx), [ProvenanceModal.tsx](../src/components/map/ProvenanceModal.tsx) |
| Regional Collections UI | Desktop slide-in gallery drawer, non-modal `Vaul` 3-state (`Peek`/`Half`/`Expanded`) mobile sheet with horizontal `pan-x` carousel, and static `/ecosystems/[slug]` exhibition page | [src/components/collection/](../src/components/collection/), [src/app/ecosystems/](../src/app/ecosystems/) |
| Paleomap build pipeline | Python script warping `Map17` (6-arcmin PaleoDEM) and `70Ma_CS_v7`/`70Ma_CM_v7` into 682 WebP tiles (`z=0..4`, 1,524,726 bytes) and pre-projected `EPSG:8857` GeoJSON overlays (265,279 bytes) | [build_paleomap_0a.py](../scripts/paleomap/build_paleomap_0a.py), [public/data/paleomap/](../public/data/paleomap/) |
| Scientific contracts & content | Zod structural schemas, dual `legalRights` / `scientificEvaluation` primitives, URL state helpers, EN/ES-ready locale dictionaries, and Western North America (`~68–66 Ma`) species & media records | [science.ts](../src/lib/schemas/science.ts), [registry.ts](../src/content/registry.ts), [wna-summaries.ts](../src/content/species/wna-summaries.ts), [wna-media.ts](../src/content/media/wna-media.ts) |
| Automated verification & CI | Vitest unit/schema/UI tests, Playwright desktop + mobile E2E suite against `out/` (`scripts/serve-out.mjs`), and GitHub Actions CI | [tests/unit/](../tests/unit/), [tests/e2e/](../tests/e2e/), [ci.yml](../.github/workflows/ci.yml) |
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
| Flexible species stories (*T. rex* & linked discoveries) | Phase 2 | Not yet authorized (Stack 2) | Uses `StoryChapterSchema` (`narrative`, `comparison`, `evidence_breakdown`, `timeline_sequence`, and specialized variants). |
| MapLibre GL JS + OpenFreeMap/Protomaps + Macrostrat MVT tiles | Phase 3 | Not yet authorized (Stack 2) | Provisionally approved for the modern Fossil Record map only; intentionally absent prior to Phase 3. |
| Multi-epoch expansion (`~150 Ma`, `~225 Ma`) & `es` translations | Phase 4 | Not yet authorized (Stack 2) | Deferred until Stack 1 (Late Cretaceous + Western North America) passes owner UX review and merges. |
| Repeatable species onboarding & verification workflows | Post-prototype | Not yet authorized | Planned as agent-independent repository skills/procedures without modifying UI logic. |

### Open Questions and Pending Validations

1. **Physical Mobile Validation:** Emulated mobile touch (`390x844`) and narrow viewport (`360px`) checks pass, while physical iOS/Android hardware testing remains open.
2. **Replacement of Provisional Concept Paleoart:** Phase 1 uses provisional reference-guided concept paleoart (`/media/species/*.webp`, tagged `isConceptIllustration: true`, `verificationState: 'provisional'`) alongside verified CC0 PhyloPic silhouettes; licensed museum paleoart may replace concept plates later without UI changes.
3. **Phase 3 Modern Basemap Hosting:** Public `OpenFreeMap` endpoints vs. self-hosted `Protomaps PMTiles` (resolved before Stack 2 Phase 3 implementation).
4. **Post-Phase 4 Pipeline Design:** Timing and schema contracts for the standalone scientific research and verification pipeline.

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

## 5. Known Limitations (Phase 1 Stack 1 Checkpoint)

- **Physical mobile gap:** Emulated mobile touch (`390x844`, `360x740`, `768x1024`) passes automated Playwright verification, but physical mobile device testing has not yet been executed.
- **Provisional paleoart plates:** The three regional hero plates (`/media/species/*.webp`) are provisional reference-guided concept illustrations grounded in cited skeletal/life restorations and explicitly marked `Concept Illustration` + `Inferred` + `Provisional`; silhouettes (`/media/silhouettes/*.svg`) use verified CC0 1.0 PhyloPic vectors.
- **Temporal offset:** The map uses the `70 Ma` (`~69 Ma` Maastrichtian) PALEOMAP slice while Western North America target collections span `~68–66 Ma`, when the Western Interior Seaway continued retreating.
- **Coastline model basis:** `70Ma_CS_v7` depicts Kocsis & Scotese (2021) maximum transgressive surfaces; `build_paleomap_0a.py` prioritizes `70Ma_CS_v7` over raw `Map17` elevation at sea-level transitions so flooded interior seaways render as water.
- **Abyssal seafloor smoothing:** Ocean depths greater than `2,100 m` are lightly Gaussian-smoothed in `build_paleomap_0a.py` to soften synthetic Pacific plate-stitching seams while keeping terrestrial terrain unmodified.
- **Generalized region geometry:** The *Western North America (Laramidia)* polygon is a broad coastal corridor, not a local habitat map.
- **Host build constraint:** On Windows hosts with tight virtual commit, `tsc` and `next build` require bounded V8 heap (`--max-old-space-size=512`) and `RAYON_NUM_THREADS=1`.

## 6. Development Phases

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 0A** | Equal Earth (`EPSG:8857`) paleomap feasibility prototype (`70 Ma` PALEOMAP + `70Ma_CS_v7`) | Approved as technical foundation |
| **Phase 0B** | Design tokens, EN/ES localization plumbing, Zod structural schemas, test runner & CI setup | Implemented in Stack 1 PRs 1–2 (pending owner review & merge) |
| **Phase 1** | Ancient Earth URL state, *Western North America* data & Regional Collections (Desktop + Mobile) | Implemented in Stack 1 PRs 3–5 (at owner UX review & merge gate) |
| **Phase 2** | Flexible species story engine + *T. rex*, *Triceratops*, and *Edmontosaurus* stories | Not yet authorized (deferred to Stack 2) |
| **Phase 3** | Fossil Record modern map (MapLibre + Macrostrat) with verified specimens | Not yet authorized (deferred to Stack 2) |
| **Phase 4** | Additional epochs (`~150 Ma`, `~225 Ma` + showcase collections), Spanish (`es`) localization, search, hardening | Not yet authorized (deferred to Stack 2) |
