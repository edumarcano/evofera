# Evofera Architecture and Product Baseline

Evofera is an interactive prehistoric-Earth and dinosaur evolution web application built around [Evofera_Experience_Design_Blueprint_v1.md](evofera/Evofera_Experience_Design_Blueprint_v1.md). This document owns technical decisions, product rationale, scientific provenance rules, operating workflows, current status, known limitations, and phase authorization boundaries.

## 1. Product Vision, Naming, and Experience Rationale

Evofera makes paleontology and evolutionary science accessible to visitors with little prior background in roughly five minutes, while remaining rewarding for the project owner to explore. Dinosaurs are presented as real animals with behaviors, environments, adaptations, and ecological relationships rather than movie monsters.

An earlier prototype failed by reading like a dense scientific paper. Evofera inverts that flow: visitors encounter an inviting prehistoric world first, discover an animal, and open deeper scientific evidence only on demand, ensuring a short visit feels complete on its own.

The working name **Evofera** highlights evolution, works naturally in both English and Spanish, and leaves room for wider natural-history coverage later without complicating the dinosaurs-only initial scope. Visually, main exploration surfaces favor atmospheric prehistoric immersion while deep-reading views adopt natural-history atlas clarity (`#08181A` abyss, `#113536` forest teal, `#275653` moss, `#B58C4F` brass, `#F5F1E9` warm paper, `#182E2C` ink, `Cormorant Garamond`, and `Plus Jakarta Sans`). Desktop and mobile provide distinct device-native interactions (`>= 44 x 44 CSS px` targets, non-modal peek sheets, gesture alternatives, and `prefers-reduced-motion` support) because mobile usability determines whether the experience succeeds.

Mockups under [docs/evofera/assets/](evofera/assets/) are visual inspiration only and contain documented factual and cartographic errors (monolithic `Laurasia`/`Gondwana` labels at 68 Ma, `"Sakaktchewan"` typo, Miocene Harrison Formation and Campanian Judith River Formation listed on a *Tyrannosaurus rex* view, MOR 1125 paired with a full skull mount, and FMNH PR 2081 dated 1987 instead of 1990). Never copy mockup text, pins, or map shapes as factual data.

## 2. Architecture and Product Status Matrix

### Implemented Behavior (Phase 0A through Phase 4)

| Component | Implementation | Location |
| :--- | :--- | :--- |
| Static web shell | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 with `output: 'export'` and `images: { unoptimized: true }` | [next.config.ts](../next.config.ts), [src/app/](../src/app/) |
| Ancient Earth paleomap & timeline | OpenLayers + `proj4` configured for Equal Earth (`EPSG:8857`, 2:1 tile grid), chronological `TimelineBar` (`230 Ma`, `150 Ma`, `70 Ma`), registry-backed region overlays, URL query sync, and focus-trapped provenance dialog | [AncientEarthMap.tsx](../src/components/map/AncientEarthMap.tsx), [TimelineBar.tsx](../src/components/map/TimelineBar.tsx), [ProvenanceModal.tsx](../src/components/map/ProvenanceModal.tsx) |
| Regional Collections UI | Desktop slide-in gallery drawer, shared non-modal 3-state (`Peek`/`Half`/`Expanded`) `NonModalBottomSheet` with horizontal `pan-x` carousel, and static `/ecosystems/[slug]` exhibition routes | [src/components/collection/](../src/components/collection/), [NonModalBottomSheet.tsx](../src/components/ui/NonModalBottomSheet.tsx), [src/app/ecosystems/](../src/app/ecosystems/) |
| Warm Paper Species Story Engine | Static `/species/[slug]` routes rendering 7 curated species stories across 9 `StoryChapterSchema` variants, DOI-cited `EvidenceDrawer`, and dossier fallback mode | [src/components/story/](../src/components/story/), [src/content/stories/](../src/content/stories/), [src/app/species/](../src/app/species/) |
| Modern Fossil Record Explorer | Static `/fossil-record` route using MapLibre GL JS (self-hosted worker), OpenFreeMap Positron vector basemap with offline fallback, toggleable Macrostrat geology raster overlay, 11 verified museum specimens, co-located centroid switcher, and 4-tab `SpecimenDetailTabs` | [src/components/fossil/](../src/components/fossil/), [src/content/specimens/](../src/content/specimens/), [public/workers/](../public/workers/) |
| Client-side Search & Provenance Directory | Instant bilingual EN/ES `SearchDialog` (`atlas-search.ts`) across epochs, regions, species, and specimens, plus `/about` scientific provenance and licensing directory | [SearchDialog.tsx](../src/components/search/SearchDialog.tsx), [atlas-search.ts](../src/lib/search/atlas-search.ts), [AboutDirectoryView.tsx](../src/components/about/AboutDirectoryView.tsx) |
| Localization & Accessibility Hardening | Full EN/ES UI dictionaries (`uiCopyEn`, `uiCopyEs`, `getUiCopy`), `SiteHeader` `EN | ES` toggle syncing `?locale=es` and `<html lang>`, shared provenance badge localization, and modal focus-trap hook (`useDialogFocusTrap`) | [en.ts](../src/content/locales/en.ts), [SiteHeader.tsx](../src/components/layout/SiteHeader.tsx), [use-dialog-focus-trap.ts](../src/lib/ui/use-dialog-focus-trap.ts) |
| Paleomap build pipeline | Python scripts warping PALEOMAP 6-arcmin PaleoDEMs (`Map17`, `Map33`, `Map46`) and `PaleoCoastlines_v7` (`70Ma`, `150Ma`, `230Ma`) into 682 WebP tiles per epoch (`z=0..4`) and pre-projected `EPSG:8857` GeoJSON overlays, with deterministic NetCDF dataset closing | [build_paleomap.py](../scripts/paleomap/build_paleomap.py), [build_paleomap_0a.py](../scripts/paleomap/build_paleomap_0a.py), [public/data/paleomap/](../public/data/paleomap/) |
| Scientific contracts & content | Zod structural schemas, dual `legalRights` / `scientificEvaluation` primitives, URL state helpers, 3 paleomap snapshots, 3 regions, 7 species summaries, 7 stories, 11 specimens, and 10 media records | [science.ts](../src/lib/schemas/science.ts), [registry.ts](../src/content/registry.ts), [src/content/](../src/content/) |
| Automated verification & CI | Vitest unit/schema/UI tests, Playwright desktop (`1440x900`) and mobile touch (`390x844` / `360x740`) E2E suites against `out/` (`scripts/serve-out.mjs`), and GitHub Actions CI | [tests/unit/](../tests/unit/), [tests/e2e/](../tests/e2e/), [ci.yml](../.github/workflows/ci.yml) |
| Engineering harness | Remora pinned to commit `38d582e28bc537a1f0d2f9009cbe360b533a68a9` (`typescript`, `python`, `web`; targets `antigravity`, `codex`, `cursor`) | [.remora/installation.json](../.remora/installation.json) |

### Approved Decisions and Rationale

| Decision | Rationale |
| :--- | :--- |
| **Validate UX and mobile before heavy architecture** | Beautiful mockups do not prove an enjoyable interactive product; testing the paleomap and primary flow early avoids locking in premature schemas or automation. |
| **Next.js App Router (`output: 'export'`) without backend** | Supports static CDN hosting, clean route metadata for species and collection pages, and zero operational server or database overhead. |
| **Separate Ancient Earth (2D) from Fossil Record (modern)** | The two maps answer different questions: Ancient Earth groups animals into prehistoric regional ecosystems instead of pinpoint species markers (which imply false single-bed coexistence), while Fossil Record maps real discoveries on modern terrain. A 2D paleomap satisfies current exploration needs; a 3D globe remains deferred. |
| **OpenLayers + `proj4` (`EPSG:8857`) for Ancient Earth** | Renders pre-projected Equal Earth XYZ tiles and vector overlays smoothly without Web Mercator high-latitude distortion or runtime raster reprojection. |
| **Curated published PALEOMAP slices (`230 Ma`, `150 Ma`, `70 Ma`)** | Avoids mixing incompatible plate models and avoids inventing interpolated shorelines. Each slice pairs one `Scotese & Wright (2018)` PaleoDEM with its matching `Kocsis & Scotese (2021)` coastline geometry (`CC BY 4.0`) and discloses stratigraphic offsets openly. |
| **MapLibre GL JS + OpenFreeMap + Macrostrat for Fossil Record** | Renders modern specimen discovery coordinates and clusters alongside toggleable Macrostrat geological units (`CC BY 4.0`), using a self-hosted static worker (`/workers/maplibre-gl-worker.js`) and an offline vector style fallback. |
| **Custom `NonModalBottomSheet` over `vaul`** | Eliminates third-party gesture lock-in and focus-trapping conflicts on mobile so visitors can interact with the underlying map, header controls, and modal dialogs while a sheet is open in `Peek`, `Half`, or `Expanded` state. |
| **Mixed-media visual asset policy (approved general policy)** | No single medium satisfies every visual need. Evofera combines licensed paleoart, museum photographs, fossil scans, programmatic maps/diagrams, and AI-assisted media. AI imagery/video suits environments and atmosphere; AI-assisted animal reconstructions require reference images, scientific review, and disclosure. Complex AI-generated anatomical SVGs are avoided, 3D models remain optional, and `legalRights` stays separate from `scientificEvaluation`. |
| **Flexible species-specific stories and varying depth** | Different species highlight different science (such as *T. rex* ontogeny and bite mechanics, *Stegosaurus* plate posture, or *Eoraptor* early-dinosaur phylogeny). Species stories link across ecological or evolutionary relationships without inventing fights or promoting plausible adaptations as settled causes. |
| **Bilingual EN/ES architecture via URL query state** | Keeping `?locale=es` (omitting `locale` for default `en`) preserves static-export URL parity, deep-linking, and clean `<html lang>` synchronization without multiplying static route directories. |

### Approved Phase 5B Scientific Pipeline Direction (Implementation Not Started)

Phase 5A ([phase-5a-feasibility-report.md](evaluations/phase-5a-feasibility-report.md)) empirically evaluated headless runners (`codex` vs. `agy.exe -p`), deterministic API + OA ingestion, fresh-context verification, and shadow-registry integration. Distinguishing **measured Phase 5A findings** from **approved Phase 5B architectural decisions** and **remaining limitations**:

| Area | Approved Phase 5B Direction | Phase 5A Evidence & Remaining Limitations |
| :--- | :--- | :--- |
| **Orchestration & format** | Repository-owned TypeScript + Node 24 orchestration producing per-species canonical JSON bundles (`CandidateSpeciesBundleSchema`), validated via `validateContentRegistryStructure` and static-export (`output: 'export'`) integration checks. | Gate 4 measured `0` duplicate stage executions on crash-resume and clean `validateContentRegistryStructure` pass on `tyrannosaurus-rex-5a` (`blocked_snapshot_mismatch` on incompatible epochs). Existing Phase 0B–4 `.ts` modules remain untouched. |
| **Runner & cost boundary** | Support `codex` as the sole production scientific runner initially while retaining an extensible `HeadlessRunner` interface; zero paid model APIs and no mandatory cross-provider verification. | Gate 1 measured `100%` Codex auth + strict intermediate schema reliability (`-36.2%` input tokens in external `os.tmpdir()`), whereas `agy.exe -p` timed out on interactive OAuth (`ownerInterventionRequired: true`). Cross-provider verification remains optional/deferred. |
| **Ingestion & citations** | Deterministic scientific data ingestion (`PBDB`, `OpenAlex`, `Crossref`, `Wikimedia Commons`, `PhyloPic`) + independent supplementary evidence retrieval (`retrieve.ts`); accept persistent non-DOI primary-source citations (museum ARKs, BHL) alongside DOIs. | Gate 1 showed Codex `-s read-only` had `browseLiveFetched: false`. Gate 2 Arm A was `47.2%` faster and `100%` cache-grounded (`0` fabricated DOIs vs. `1` in Arm B), but naive ingestion hit off-topic OpenAlex hits, Crossref stubs/homonyms, missing PBDB specimen records (`5/6` mapper failures), and `contracts.test.ts` still enforces `^https://doi.org/` in live suites. |
| **Schemas & localization** | Strict intermediate model output schemas (all keys required, `.nullable()` instead of `.optional()`) with local Zod validation, plus separate post-verification Spanish (`es`) localization. | Gate 1 measured HTTP `400` on raw `SpeciesStoryRecordSchema` (`subtitle.es` optional) vs. `100%` pass on strict intermediate schemas; Gate 4 confirmed byte-identical scientific fields after `es` translation. |
| **Initial model defaults** | Configurable defaults: **Luna High** (research), **Astra Medium** (independent verification), and **Luna Medium** (localization). | **Provisional defaults**, not empirically validated optimal configurations (Gate 2 tested `gpt-6-luna` Medium; Gate 3 tested `gpt-6.3-astra` High vs. `gpt-6-luna` Medium, where Astra caught unkeyed media/coordinate defects missed by Luna Medium at `4.65x` latency). |

### Provisional Proposals (Not Yet Authorized or Implemented)

| Proposal | Target Phase | Authorization Status | Notes |
| :--- | :--- | :--- | :--- |
| Production scientific research & verification pipeline | Phase 5B | Direction approved; implementation not started | Will implement the approved Phase 5B architecture cleanly under production workflows without merging into UI logic. |
| Scientific pipeline validation & [Issue #13](https://github.com/edumarcano/evofera/issues/13) audit | Phase 6 | Not yet authorized | Validates the Phase 5B pipeline against the initial 7 showcase species and resolves Issue `#13`. |
| Dedicated research monitoring UI or 3D globe mode | Post-Phase 6 | Not yet authorized | Deferred pending owner evaluation of Phase 4 experience and licensed media sourcing. |

### Open Questions and Pending Validations

1. **Physical Mobile Validation:** Emulated mobile touch (`390x844`), narrow viewport (`360x740`), and tablet (`768x1024`) Playwright checks pass, while physical iOS/Android hardware testing remains open.
2. **Post-Phase 4 Scientific Audit ([Issue #13](https://github.com/edumarcano/evofera/issues/13)):** Reconciling late-2025 *Nanotyrannus* consensus framing, factual/stratigraphic details across the initial 7 showcase species, Spanish metadata string localization (`evidenceBasis`, `rightsNotes`, `attributionText`, dataset titles), and licensed paleoart upgrades is tracked in Issue `#13` and deferred to scientific pipeline validation.
3. **Replacement of Provisional Concept Paleoart:** All 7 species hero plates (`/media/species/*.webp`, tagged `isConceptIllustration: true`, `verificationState: 'provisional'`) are provisional reference-guided illustrations alongside 3 verified CC0 PhyloPic silhouettes (`/media/silhouettes/*.svg`); licensed museum paleoart may replace concept plates later without UI changes.
4. **Modern Basemap Self-Hosting:** The Fossil Record map currently uses public `OpenFreeMap` and `Macrostrat` tile endpoints with an offline fallback background; migrating to self-hosted `Protomaps PMTiles` remains an optional future infrastructure step.
5. **Phase 5B & Phase 6 Boundaries:** Phase 5A feasibility is complete ([phase-5a-feasibility-report.md](evaluations/phase-5a-feasibility-report.md)); Phase 5B production pipeline implementation and Phase 6 ([Issue #13](https://github.com/edumarcano/evofera/issues/13)) validation remain unauthorized/unstarted.

## 3. Scientific Integrity, Evidence Depth, and Visual Provenance

1. **Legal vs. scientific separation:** Every dataset and visual asset tracks legal rights (`license`, `licenseUrl`, `attributionRequired`, `derivativesPermitted`) separately from scientific status (`observed`, `inferred`, `uncertain`, `model_reconstruction`) and verification state (`verified`, `provisional`, `placeholder`).
2. **Evidence labels and uncertainty:** Claims distinguish `Observed` (documented specimen/measurement), `Inferred` (supported biomechanical/ecological model), and `Uncertain` (contested science such as juvenile *T. rex* vs. *Nanotyrannus* ontogeny or *Eoraptor* theropod vs. sauropodomorph placement). Scientific disagreements are explained clearly to casual visitors with DOI citations.
3. **Incomplete records and reconstructions:** Profiles do not pad uniform depth when fossils are scarce; limited evidence is itself educational. Complete artistic reconstructions are acceptable for incomplete taxa when reasonably supported and when recovered vs. inferred anatomy is clearly distinguished.
4. **Precision guardrails:** Regional collections carry coexistence caveats (age compatibility windows rather than single-bed coexistence). Modern fossil localities respect repository precision (`county` or `formation` centroid when exact quarry coordinates are restricted).

## 4. Operating Model and Content Maintenance Rationale

Evofera is built for agent-assisted development and maintenance while keeping the codebase reviewable:

- **Owner and agent responsibilities:** Because the project owner is not a paleontologist, scientific accuracy cannot rely on owner intuition. The owner directs product priorities, evaluates visitor experience, protects codebase maintainability, and decides major product, scientific, licensing, and infrastructure questions. Agents handle routine engineering and primary-source scientific grounding.
- **Harness boundary:** Remora owns general engineering standards and development workflows under `.remora/` and `.agents/skills/`. Evofera owns product requirements, scientific rules, and future research/verification procedures without duplicating Remora's guidance.
- **Separation of research and verification:** Adding species (individually or in batches) works through data files under `src/content/` without editing UI code. When built, research agents (source gathering and drafting) and verification agents (cross-checking claims against primary sources, flagging overstated certainty, and auditing asset plausibility/licenses) must remain separate responsibilities implemented as provider-independent repository workflows. Automated checks increase confidence but never equate to professional scientific peer review.
- **Literature update workflow (target model):** Any interchangeable external research monitor may surface a relevant paper without needing GitHub or IDE access; the owner forwards the link or summary to a coding agent, which investigates the claim independently and prepares a PR with supporting sources and rationale if an update is warranted. A dedicated "recent discoveries" UI section remains a future option, not a current requirement.

## 5. Known Limitations

- **Physical mobile gap:** Emulated mobile touch (`390x844`, `360x740`, `768x1024`) passes automated Playwright verification, but physical mobile device testing has not yet been executed.
- **Provisional paleoart plates:** The 7 species hero plates (`/media/species/*.webp`) are provisional reference-guided concept illustrations grounded in cited skeletal/life restorations and explicitly marked `Concept Illustration`, `Inferred`, and `Provisional`; the 3 silhouettes (`/media/silhouettes/*.svg`) use verified CC0 1.0 PhyloPic vectors.
- **Temporal offsets across slices:** Each PALEOMAP slice (`70 Ma`, `150 Ma`, `230 Ma`) pairs a fixed plate frame with its fossil window (`68–66 Ma` Western North America, `155–148 Ma` Morrison Basin, and `231.4–225.9 Ma` Ischigualasto Basin mapped to the `230 Ma` Carnian frame rather than a non-existent `225 Ma` slice).
- **Coastline model basis:** `PaleoCoastlines_v7` depicts Kocsis & Scotese (2021) maximum transgressive surfaces; `build_paleomap.py` prioritizes coastline polygons over raw PaleoDEM elevation at sea-level transitions so flooded interior seaways render as water.
- **Abyssal seafloor smoothing:** Ocean depths greater than `2,100 m` are lightly Gaussian-smoothed in `build_paleomap.py` and `build_paleomap_0a.py` to soften synthetic Pacific plate-stitching seams while keeping terrestrial terrain unmodified.
- **Generalized region geometry:** Regional corridor polygons (`western-north-america`, `morrison-basin`, `ischigualasto-basin`) represent broad depositional/paleogeographic zones, not local habitat maps.
- **Third-party Fossil Record tile dependencies:** Modern basemap tiles (`OpenFreeMap`) and geology tiles (`Macrostrat`) require internet access; offline runs fall back to a flat dark-teal background while keeping the specimen directory and detail inspector active.
- **Host build constraint:** On Windows hosts with tight virtual commit, `tsc` and `next build` require bounded V8 heap (`--max-old-space-size=512`) and `RAYON_NUM_THREADS=1`.

## 6. Development Phases

| Phase | Scope | Status |
| :--- | :--- | :--- |
| **Phase 0A** | Equal Earth (`EPSG:8857`) paleomap feasibility prototype (`70 Ma` PALEOMAP + `70Ma_CS_v7`) | Approved & implemented |
| **Phase 0B** | Design tokens, EN/ES localization plumbing, Zod structural schemas, test runner & CI setup | Merged (Stack 1: PR `#2`–`#3`) |
| **Phase 1** | Ancient Earth URL state, *Western North America* data & Regional Collections (Desktop + Mobile) | Merged (Stack 1: PR `#4`–`#6`) |
| **Phase 2** | Flexible Warm Paper story engine, `EvidenceDrawer`, and curated species narratives | Merged (Stack 2: PR `#7`, with `#8` folded into `#9`) |
| **Phase 3** | Fossil Record modern map (MapLibre + Macrostrat) with 11 verified specimens & `SpecimenDetailTabs` | Merged (Stack 2: PR `#9`–`#10`) |
| **Phase 4** | Multi-epoch expansion (`230 Ma`, `150 Ma`, `70 Ma`), `TimelineBar`, search, `/about` directory, `NonModalBottomSheet`, modal focus traps, and full EN/ES localization | Merged (Stack 2: PR `#11`–`#12`) |
| **Phase 5A** | Scientific pipeline feasibility harness (`experiments/phase-5a/`) and sanitized evaluation report ([phase-5a-feasibility-report.md](evaluations/phase-5a-feasibility-report.md)) | Complete (PR pending review) |
| **Phase 5B** | Production scientific research, verification, localization & bundle integration pipeline | Architectural direction approved; implementation not started |
| **Phase 6** | Pipeline validation across initial 7 showcase species and [Issue #13](https://github.com/edumarcano/evofera/issues/13) audit | Pending Phase 5B |
