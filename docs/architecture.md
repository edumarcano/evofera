# Evofera Architecture and Technical Baseline

Evofera is an interactive prehistoric-Earth and dinosaur evolution web application built around [Evofera_Experience_Design_Blueprint_v1.md](evofera/Evofera_Experience_Design_Blueprint_v1.md). This document owns technical decisions, scientific data provenance rules, current implementation status, known limitations, and phase boundaries.

## 1. Product Vision and Experience Requirements

Evofera follows a "wonder before information" model across four connected surfaces: **Ancient Earth** (2D paleomap), **Regional Collections** (time-and-place ecological gateways), **Species Stories** (evidence-backed narrative chapters), and **Fossil Record** (modern specimen discovery map). Casual visitors should be able to explore meaningfully in roughly five minutes while preserving map time/region context on return.

Visual direction pairs an atmospheric dark natural-history palette (`#08181A` abyss, `#113536` deep forest teal, `#275653` moss, `#B58C4F` restrained brass) with warm-paper (`#F5F1E9`, `#182E2C` ink) deep-dive surfaces, pairing `Cormorant Garamond` display typography with `Plus Jakarta Sans` UI/body copy. Mobile is a first-class touch mode (`>= 44 x 44 CSS px` targets, non-modal sheets keeping the map visible in peek states, gesture-free button alternatives, and `prefers-reduced-motion` support), not a shrunk desktop layout.

Mockups under [docs/evofera/assets/](evofera/assets/) are visual inspiration only and contain documented factual/cartographic errors (monolithic `Laurasia`/`Gondwana` labels at 68 Ma, `"Sakaktchewan"` typo, Miocene Harrison Formation and Campanian Judith River Formation listed on a *Tyrannosaurus rex* view, MOR 1125 paired with a full skull mount, and FMNH PR 2081 dated 1987 instead of 1990). Never copy mockup text, pins, or map shapes as factual data.

## 2. Architecture Status Matrix

### Implemented Behavior (Phase 0A)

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
| **Next.js App Router (`output: 'export'`) without backend** | Supports static CDN hosting, clean route metadata for future species/collection pages, and zero operational server/database overhead. |
| **OpenLayers + `proj4` (`EPSG:8857`) for Ancient Earth** | Renders pre-projected Equal Earth XYZ tiles and vector overlays at 60fps without Web Mercator high-latitude distortion or runtime raster reprojection. Blueprint excludes a 3D globe in v1. |
| **Single curated Late Cretaceous map (no 70/65 Ma toggle)** | Avoids mixing incompatible plate models/ages and avoids inventing interpolated 68 Ma shorelines. Inspection showed Cao et al. (2017) jumps `76 Ma -> 53 Ma`, and GPlates `time=68` rotates only modern coastlines without epicontinental seas. |
| **70 Ma PALEOMAP + 68–66 Ma distinguished fossil context** | `Scotese & Wright (2018) Map17` (plate model `70 Ma`, stratigraphic Maastrichtian `~69 Ma`) and `Kocsis & Scotese (2021) 70Ma_CS_v7` share one consistent `PALEOMAP` baseline (`CC BY 4.0`). All 60 sampled PBDB Maastrichtian *T. rex*, *Triceratops*, and *Edmontosaurus* occurrences (`pgm=scotese`) map onto `70Ma_CS_v7` land. |
| **Cinematic paleoart with dual metadata** | Retains museum-atlas visual immersion using licensed paleoart, reference-guided illustrations, and explicitly badged temporary concept illustrations while keeping `legalRights` strictly separate from `scientificEvaluation`. |
| **EN/ES structure without premature translation** | `LocalizedText` and centralized copy modules prevent hardcoded UI concatenation while deferring Spanish translation until Phase 4. |
| **Species-specific flexible story chapters** | Future species stories must adapt chapter structure to each animal's evidence rather than copying *T. rex*'s four chapters. |

### Provisional Proposals (Not Yet Implemented)

| Proposal | Target Phase | Notes |
| :--- | :--- | :--- |
| MapLibre GL JS + OpenFreeMap/Protomaps + Macrostrat MVT tiles | Phase 3 | Provisionally approved for the modern Fossil Record map only; intentionally absent prior to Phase 3. |
| Zod validation schemas (`src/lib/schemas/`) | Phase 0B | Structural validation only; does not substitute for scientific review or citation verification. |
| Non-modal multi-snap mobile drawer (`Vaul modal={false}`) | Phase 1 | Keeps paleomap pan/zoom active in `Peek`/`Half` states alongside keyboard/button snap controls. |
| Multi-epoch expansion (`~150 Ma`, `~225 Ma`) & `es` translations | Phase 4 | Deferred until the primary Late Cretaceous route is validated end-to-end. |
| Automated research & verification agent pipeline | Post-prototype | Planned separately; data schemas must stay friendly to automated content PRs without designing that pipeline now. |

### Unresolved Questions

1. **Phase 0A Sign-Off:** Visual and technical approval of the rendered Phase 0A paleomap before starting Phase 0B/Phase 1.
2. **Phase 1 Paleoart Sourcing:** Exact balance of licensed `CC BY` paleoart vs. commissioned/reference-guided illustrations for *T. rex*, *Triceratops*, and *Edmontosaurus*.
3. **Phase 1 Route & State Shape:** URL design for preserving `ma` and `region` across Ancient Earth, Regional Collections, and Species Stories.
4. **Phase 3 Modern Basemap Hosting:** Public `OpenFreeMap` endpoints vs. self-hosted `Protomaps PMTiles`.
5. **Automated Test Tooling:** Exact choice of unit and E2E test dependencies (`Vitest`, `Playwright`) when added to `package.json` in Phase 0B.

## 3. Scientific Integrity and Provenance Rules

1. **Legal vs. scientific separation:** Every dataset and visual asset tracks legal rights (`license`, `licenseUrl`, `attributionRequired`, `derivativesPermitted`) separately from scientific status (`observed`, `inferred`, `uncertain`, `model_reconstruction`) and verification state.
2. **Evidence labels:** User-facing claims distinguish `Observed` (documented specimen/measurement), `Inferred` (supported biomechanical/ecological model), and `Uncertain` (contested science such as juvenile *T. rex* vs. *Nanotyrannus* ontogeny or exact 68 Ma shoreline position).
3. **Precision guardrails:** Regional collections carry coexistence caveats (`68–66 Ma` age compatibility, not single-bed coexistence). Modern fossil localities must respect repository precision (`county` or `formation` centroid when exact quarry coordinates are restricted).

## 4. Known Limitations (Phase 0A)

- **Temporal offset:** The map uses the `70 Ma` (`~69 Ma` Maastrichtian) PALEOMAP slice while Western North America target collections span `~68–66 Ma`, when the Western Interior Seaway continued retreating.
- **Coastline model basis:** `70Ma_CS_v7` depicts Kocsis & Scotese (2021) maximum transgressive surfaces; `build_paleomap_0a.py` prioritizes `70Ma_CS_v7` over raw `Map17` elevation at sea-level transitions so flooded interior seaways render as water.
- **Abyssal seafloor smoothing:** Ocean depths greater than `2,100 m` are lightly Gaussian-smoothed in `build_paleomap_0a.py` to soften synthetic Pacific plate-stitching seams while keeping terrestrial terrain unmodified.
- **Generalized region geometry:** The *Western North America (Laramidia)* polygon is a broad coastal corridor, not a local habitat map.
- **Host build constraint:** On Windows hosts with tight virtual commit, `tsc` and `next build` require bounded V8 heap (`--max-old-space-size=256`/`320`) and `RAYON_NUM_THREADS=1`.

## 5. Development Phases

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 0A** | Equal Earth (`EPSG:8857`) paleomap feasibility prototype (`70 Ma` PALEOMAP + `70Ma_CS_v7`) | Implemented; awaiting review |
| **Phase 0B** | Design tokens, EN/ES localization plumbing, Zod structural schemas, test runner setup | Planned |
| **Phase 1** | Ancient Earth + *Western North America* Regional Collection (*T. rex*, *Triceratops*, *Edmontosaurus*), desktop & mobile parity | Planned (priority) |
| **Phase 2** | *T. rex* species story + linked *Triceratops* discovery | Planned |
| **Phase 3** | Fossil Record modern map (MapLibre + Macrostrat) with verified specimens | Planned |
| **Phase 4** | Additional epochs, Spanish (`es`) localization, global search, pre-production hardening | Planned |
