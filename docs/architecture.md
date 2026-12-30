# Evofera Architecture and Product Baseline

Evofera is an interactive prehistoric-Earth and dinosaur evolution web application built around [Evofera_Experience_Design_Blueprint_v1.md](evofera/Evofera_Experience_Design_Blueprint_v1.md). This document owns technical decisions, product rationale, scientific provenance rules, operating workflows, current status, known limitations, and phase authorization boundaries.

## 1. Product Vision, Naming, and Experience Rationale

Evofera makes paleontology and evolutionary science accessible to visitors with little prior background in roughly five minutes, while remaining rewarding for the project owner to explore. Dinosaurs are presented as real animals with behaviors, environments, adaptations, and ecological relationships rather than movie monsters.

An earlier prototype failed by reading like a dense scientific paper. Evofera inverts that flow: visitors encounter an inviting prehistoric world first, discover an animal, and open deeper scientific evidence only on demand, ensuring a short visit feels complete on its own.

The working name **Evofera** highlights evolution, works naturally in both English and Spanish, and leaves room for wider natural-history coverage later without complicating the dinosaurs-only initial scope. Visually, main exploration surfaces favor atmospheric prehistoric immersion while deep-reading views adopt natural-history atlas clarity (`#08181A` abyss, `#113536` forest teal, `#275653` moss, `#B58C4F` brass, `#F5F1E9` warm paper, `#182E2C` ink, `Cormorant Garamond`, and `Plus Jakarta Sans`). Desktop and mobile provide distinct device-native interactions (`>= 44 x 44 CSS px` targets, non-modal peek sheets, gesture alternatives, and `prefers-reduced-motion` support) because mobile usability determines whether the experience succeeds.

For new screens and visual reviews, use the [atlas design guidelines](evofera/atlas-design-guidelines.md) alongside the original blueprint.

Mockups under [docs/evofera/assets/](evofera/assets/) are visual inspiration only and contain documented factual and cartographic errors (monolithic `Laurasia`/`Gondwana` labels at 68 Ma, `"Sakaktchewan"` typo, Miocene Harrison Formation and Campanian Judith River Formation listed on a *Tyrannosaurus rex* view, MOR 1125 paired with a full skull mount, and FMNH PR 2081 dated 1987 instead of 1990). Never copy mockup text, pins, or map shapes as factual data.

## 2. Architecture and Product Status Matrix

### Implemented behavior (Phase 7 in progress)

The matrix includes the open [navigation and presentation stack #48](https://github.com/edumarcano/evofera/stack/48) through `6d3c6e4` (PRs #46, #47 and #49 through #55). These changes await merge. Section 6 records the merged baseline.

| Component | Implementation | Location |
| :--- | :--- | :--- |
| Static web shell | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4 with `output: 'export'` and `images: { unoptimized: true }` | [next.config.ts](../next.config.ts), [src/app/](../src/app/) |
| Ancient Earth paleomap & timeline | OpenLayers + `proj4` configured for Equal Earth (`EPSG:8857`, 2:1 tile grid), chronological `TimelineBar` (`230 Ma`, `150 Ma`, `70 Ma`), registry-backed region overlays, URL query sync, and focus-trapped provenance dialog | [AncientEarthMap.tsx](../src/components/map/AncientEarthMap.tsx), [TimelineBar.tsx](../src/components/map/TimelineBar.tsx), [ProvenanceModal.tsx](../src/components/map/ProvenanceModal.tsx) |
| Regional Collections UI | Ancient Earth keeps the timeline available alongside a regional list in a side panel or non-modal mobile sheet. Visitors can drag the sheet or use a button to cycle through Peek, Half and Expanded. Warm Paper exhibitions offer a gallery and two-animal comparison. | [src/components/collection/](../src/components/collection/), [NonModalBottomSheet.tsx](../src/components/ui/NonModalBottomSheet.tsx), [src/app/ecosystems/](../src/app/ecosystems/) |
| Warm Paper Species Story Engine | Eight stories present one section at a time with previous, next and direct topic navigation. Inline widgets use reference objects. The evidence drawer exposes claims, citations and scientific assessments alongside links to supporting specimens. | [src/components/story/](../src/components/story/), [reference-objects.ts](../src/content/reference-objects.ts), [src/content/bundles/](../src/content/bundles/), [src/app/species/](../src/app/species/) |
| Modern Fossil Record Explorer | The collection opens with 14 records. Tabs separate finds, reconstructions, interpretation and locality sources. Records link to supporting story sections. Optional geography uses MapLibre GL JS, a self-hosted worker, OpenFreeMap Positron and a Macrostrat geology toggle. | [src/components/fossil/](../src/components/fossil/), [src/content/bundles/](../src/content/bundles/), [public/workers/](../public/workers/) |
| Client-side Search & Provenance Directory | Ranked bilingual search covers epochs, regions, species and specimens. Returning to search restores the query and result focus. `/about` introduces the atlas and opens bilingual sources and credits directly. | [SearchDialog.tsx](../src/components/search/SearchDialog.tsx), [atlas-search.ts](../src/lib/search/atlas-search.ts), [AboutDirectoryView.tsx](../src/components/about/AboutDirectoryView.tsx) |
| Global navigation | The header links to Ancient Earth, Regions, Species, Fossils and About. The static [regions](../src/app/regions/page.tsx) and [species](../src/app/species/page.tsx) directories use teal map cards and illustrated animal links. Detail pages place contextual navigation above their content. A direct story or exhibition link keeps its existing path. | [SiteHeader.tsx](../src/components/layout/SiteHeader.tsx), [PaperFrame.tsx](../src/components/layout/PaperFrame.tsx) |
| Localization and accessibility | The language control names the target language and syncs `?locale=es` and `<html lang>`. Dialogs use a focus trap. Escape closes the compact menu and returns focus to its button. | [en.ts](../src/content/locales/en.ts), [use-dialog-focus-trap.ts](../src/lib/ui/use-dialog-focus-trap.ts) |
| Paleomap build pipeline | Python scripts warping PALEOMAP 6-arcmin PaleoDEMs (`Map17`, `Map33`, `Map46`) and `PaleoCoastlines_v7` (`70Ma`, `150Ma`, `230Ma`) into 682 WebP tiles per epoch (`z=0..4`) and pre-projected `EPSG:8857` GeoJSON overlays, with deterministic NetCDF dataset closing | [build_paleomap.py](../scripts/paleomap/build_paleomap.py), [build_paleomap_0a.py](../scripts/paleomap/build_paleomap_0a.py), [public/data/paleomap/](../public/data/paleomap/) |
| Scientific contracts & content | Zod structural schemas, dual `legalRights` / `scientificEvaluation` primitives, URL state helpers, 3 paleomap snapshots, 3 regions, and a unified `PUBLISHED_SPECIES_BUNDLES` registry loading 8 species summaries, 8 stories, 14 specimens, and 12 media records | [science.ts](../src/lib/schemas/science.ts), [registry.ts](../src/content/registry.ts), [index.ts](../src/content/bundles/index.ts), [src/content/bundles/](../src/content/bundles/) |
| Scientific research & verification pipeline (Phase 5B) | Repository-owned Node 24 + TypeScript pipeline (`npm run research`) with deterministic PBDB/literature/open-media ingestion, strict JSON Schema Codex runner, independent retrieval & provenance gate, conservative media classification, citation author/year normalization, per-revision checkpoints with follow-up reuse, local budget vs. rate-limit classification, bounded revision loop, EN-to-ES localization with semantic hedge parity fallback, lock-safe promoter, and offline regression suite | [cli.ts](../scripts/research/cli.ts), [runner.ts](../scripts/research/workflows/runner.ts), [promoter.ts](../scripts/research/integrate/promoter.ts), [scripts/research/](../scripts/research/) |
| Automated verification & CI | Vitest unit/schema/UI suites, offline Phase 5B pipeline suites, Playwright Chromium desktop (`1440x900`) and mobile touch (`390x844`, with explicit resizes) E2E suites against `out/` (`scripts/serve-out.mjs`), and GitHub Actions CI (Node 24, runs on `main`, `stack/**`, and `feat/**`) | [tests/unit/](../tests/unit/), [tests/e2e/](../tests/e2e/), [ci.yml](../.github/workflows/ci.yml) |
| Engineering harness | Remora pinned to commit `ca5d38508e65dfb4547925ba0b17f7aa8a2e8227` (`typescript`, `python`, `web`; targets `antigravity`, `codex`, `cursor`) | [.remora/installation.json](../.remora/installation.json) |

### Approved Decisions and Rationale

| Decision | Rationale |
| :--- | :--- |
| **Validate UX and mobile before heavy architecture** | Beautiful mockups do not prove an enjoyable interactive product; testing the paleomap and primary flow early avoids locking in premature schemas or automation. |
| **Next.js App Router (`output: 'export'`) without backend** | Supports static CDN hosting, clean route metadata for species and collection pages, and zero operational server or database overhead. |
| **Separate Ancient Earth (2D) from Fossil Record (modern)** | The two maps answer different questions: Ancient Earth groups animals into prehistoric regional ecosystems instead of pinpoint species markers (which imply false single-bed coexistence), while Fossil Record maps real discoveries on modern terrain. A 2D paleomap satisfies current exploration needs; a 3D globe remains deferred. |
| **OpenLayers + `proj4` (`EPSG:8857`) for Ancient Earth** | Renders pre-projected Equal Earth XYZ tiles and vector overlays smoothly without Web Mercator high-latitude distortion or runtime raster reprojection. |
| **Curated published PALEOMAP slices (`230 Ma`, `150 Ma`, `70 Ma`)** | Avoids mixing incompatible plate models and avoids inventing interpolated shorelines. Each slice pairs one `Scotese & Wright (2018)` PaleoDEM with its matching `Kocsis & Scotese (2021)` coastline geometry (`CC BY 4.0`) and discloses stratigraphic offsets openly. |
| **MapLibre GL JS + OpenFreeMap + Macrostrat for Fossil Record** | Shows reviewed reference areas alongside toggleable Macrostrat geological units (`CC BY 4.0`), using a self-hosted static worker (`/workers/maplibre-gl-worker.js`) and a fallback background. |
| **Custom `NonModalBottomSheet` over `vaul`** | Eliminates third-party gesture lock-in and focus-trapping conflicts on mobile so visitors can interact with the underlying map, header controls, and modal dialogs while a sheet is open in `Peek`, `Half`, or `Expanded` state. |
| **Mixed-media visual asset policy (approved general policy)** | No single medium satisfies every visual need. Evofera combines licensed paleoart, museum photographs, fossil scans, programmatic maps/diagrams, and AI-assisted media. AI imagery/video suits environments and atmosphere; AI-assisted animal reconstructions require reference images, scientific review, and disclosure. Complex AI-generated anatomical SVGs are avoided, 3D models remain optional, and `legalRights` stays separate from `scientificEvaluation`. |
| **Flexible species-specific stories and varying depth** | Different species highlight different science (such as *T. rex* ontogeny and bite mechanics, *Stegosaurus* plate posture, or *Eoraptor* early-dinosaur phylogeny). Species stories link across ecological or evolutionary relationships without inventing fights or promoting plausible adaptations as settled causes. |
| **Two-tier museum-folio reading layout ("Story First, Dossier One Tap Away")** | Tier 1 presents concise, plain-language prose, section navigation, and flattened data-driven `StoryWidgetSchema` visuals directly on Warm Paper (`#F5F1E9`) without nested card boxes or repeated inline badge clutter. Tier 2 preserves full `claims[]`, DOI `citations[]`, and `scientificEvaluation` inside `EvidenceDrawer` and collapsed detail toggles. |
| **Deterministic typed story widgets (`StoryWidgetSchema`)** | Scale comparisons, range meters, growth arcs, completeness matrices, tap-to-reveal cards, and pull-stats render through React/SVG components anchored to everyday `REFERENCE_OBJECTS` instead of LLM-drawn anatomical SVGs. Optional fields (`wowFact`, `quickStats`, `shortTitle`, `heroWidgets`, `chapter.widgets`) let bundles adopt widgets progressively without breaking sparser records. |
| **Bilingual EN/ES architecture via URL query state** | Keeping `?locale=es` (omitting `locale` for default `en`) preserves static-export URL parity, deep-linking, and clean `<html lang>` synchronization without multiplying static route directories. |

### Phase 7 navigation and presentation (approved scope)

[URL parsing](../src/lib/state/explore-url.ts) and [registry lookup](../src/lib/state/destinations.ts) determine the destination. Spanish uses `locale=es`. English omits it. Legacy `fromMa` and `fromRegion` hints remain readable. A species takes its map date from an associated region, even when opened from a different period.

| Route | Public state |
| :--- | :--- |
| `/` | `ma` selects 230, 150 or 70 Ma. A valid `region` alone implies its snapshot. An unsupported age resets to 70 Ma without a selection. A conflicting region drops out. |
| `/regions`, `/species` | All dated exhibitions and the alphabetical species directory remain available across periods. Grid and list share the same URLs. |
| `/ecosystems/[slug]` | `compare` holds two distinct regional species slugs in order, separated by a comma. Invalid pairs show the gallery. |
| `/species/[slug]` | A valid `section` ID takes precedence over a legacy `#chapter-<id>` fragment. If neither resolves, the story opens at the first section. |
| `/fossil-record` | `species` filters the directory. A valid `specimen` overrides a conflicting filter. A stale record leaves the directory open with a notice. |

[Visit state](../src/lib/state/journey.ts) keeps the caller separate from shared links. History holds a visit ID. In-memory snapshots restore focus, scroll, search, map framing, sheet position, fossil tab and geology selection on return. A fresh link works without the caller. Closing the regional picker restores the previous framing. World resets the map view.

The Species directory remembers only the layout choice (`grid` or `list`) in local storage under `evofera.species.view`. Unavailable storage leaves switching usable. Unknown preferences default to the grid. This preference is independent of language, the shared URL and the caller.

### Phase 5B Scientific Research, Verification, and Integration Pipeline (Implemented)

Phase 5B implements the production scientific pipeline under [scripts/research/](../scripts/research/). In Phase 6, all 8 live species were migrated to `src/content/bundles/*.json` and legacy `.ts` content modules were retired. Phase 5A and Phase 6 evaluations are preserved in [phase-5a-feasibility-report.md](evaluations/phase-5a-feasibility-report.md) and [phase-6-scientific-audit-report.md](evaluations/phase-6-scientific-audit-report.md).

| Subsystem | Implemented Behavior | Location |
| :--- | :--- | :--- |
| **Orchestration & crash-resume** | `OrchestratorEngine` executes `add_species`, `batch_add` (`concurrency <= 2`), `audit_existing`, and `investigate_paper` workflows with atomic `state.json` checkpoints, budget caps (`BudgetTracker`), and dual-digest (`verifiedSourceDigest`, `localizedBundleDigest`) invalidation on revision. | [engine.ts](../scripts/research/orchestrator/engine.ts), [runner.ts](../scripts/research/workflows/runner.ts) |
| **Runner & strict schemas** | `CodexRunner` executes `codex exec --json --ephemeral --output-schema` in isolated `os.tmpdir()` directories with `auth_error` / `rate_limit` / `transient_transport` / `schema_error` classification and `toStrictOpenAiJsonSchema` validation. | [codex-runner.ts](../scripts/research/runners/codex-runner.ts), [strict.ts](../scripts/research/schemas/strict.ts) |
| **Deterministic ingestion & geo gate** | Queries `PBDB`, `OpenAlex`, `Crossref`, `Europe PMC`, `Wikimedia Commons`, and `PhyloPic` into `.cache/research/`, extracts open PDFs via `unpdf` with SSRF guards, and blocks snapshot/region mismatches before synthesis. | [dossier.ts](../scripts/research/ingest/dossier.ts), [geo-compat.ts](../scripts/research/ingest/geo-compat.ts) |
| **Independent verification & caveats** | Re-fetches DOIs, primary URLs, PBDB occurrences, and counter-evidence into an isolated verification cache; enforces `runProvenanceGate`, up to 1 bounded follow-up round (`<= 3` requests), and 4 `pass_with_caveats` eligibility rules. | [retrieve.ts](../scripts/research/verify/retrieve.ts), [verifier.ts](../scripts/research/verify/verifier.ts) |
| **Synthesis, revision & ES localization** | Produces English-first `ResearchDraft` records, executes bounded revision loops (`maxRevisions = 2`), translates post-verification prose into Spanish with deterministic structural invariance and semantic parity gates, and emits `SpeciesBundle` payloads. | [synthesizer.ts](../scripts/research/synthesis/synthesizer.ts), [es-localizer.ts](../scripts/research/localize/es-localizer.ts) |
| **Lock-safe bundle promoter & CLI** | Supports `stage_only` and `live` promotion via advisory `.integrate.lock`, `SpeciesBundleSchema` + digest checks, `buildContentRegistry` shadow validation, rollback snapshots, sanitized `research/evidence/<slug>/` writes, and the `npm run research` CLI (`health`, `add`, `batch`, `audit`, `investigate`, `status`, `resume`, `integrate`). | [promoter.ts](../scripts/research/integrate/promoter.ts), [cli.ts](../scripts/research/cli.ts) |

### Provisional Proposals (Not Yet Authorized or Implemented)

| Proposal | Target Phase | Authorization Status | Notes |
| :--- | :--- | :--- | :--- |
| Automated species expansion, dedicated research monitoring UI, self-hosted PMTiles, or 3D globe mode | Post-Phase 6 | Not yet authorized | Deferred pending evaluation of Phase 6 telemetry, `defaults.ts` calibration, and licensed media sourcing. See [roadmap.md](roadmap.md) for proposed post-Phase 6 sequencing (non-authoritative until approved here). |

### Open Questions and Pending Validations

1. **Device and accessibility checks.** Physical iOS Safari, Android Chrome and assistive technology walkthroughs remain open. Chromium touch emulation covers only simulated devices.
2. **Hosted verification.** The local static export displayed real OpenFreeMap geography and Macrostrat geology for AMNH 5895. Hosted routes, refreshes and map layers remain unverified for this stack.
3. **Illustration review.** All eight painted scenes remain provisional. Review anatomy against the source and fossil evidence separately from the plausibility of each habitat. The unusual *Triceratops* tail profile is also present in the reference. The four CC0 PhyloPic silhouettes are unchanged.
4. **Modern Basemap Self-Hosting:** The Fossil Record map currently uses public `OpenFreeMap` and `Macrostrat` tile endpoints with an offline fallback background; migrating to self-hosted `Protomaps PMTiles` remains an optional future infrastructure step.
5. **Pipeline Defaults Calibration (`defaults.ts`):** Following the Phase 6 4-way *Ankylosaurus* comparison and Waves C/D telemetry (`10.83M` total tokens across `63` calls; `79.8%` cached input), `DEFAULT_MODEL_CONFIGS.research` is set to `gpt-6.3-astra` (`medium`) and `DEFAULT_BUDGET_CAPS.maxTokens` is set to `1_500_000` (with `verify`: `gpt-6.3-astra` `medium`, `localize`: `gpt-6-luna` `medium`, `maxCalls`: `24`). See [phase-6-scientific-audit-report.md](evaluations/phase-6-scientific-audit-report.md).

## 3. Scientific Integrity, Evidence Depth, and Visual Provenance

1. **Legal vs. scientific separation:** Every dataset and visual asset tracks legal rights (`license`, `licenseUrl`, `attributionRequired`, `derivativesPermitted`) separately from scientific status (`observed`, `inferred`, `uncertain`, `model_reconstruction`) and verification state (`verified`, `provisional`, `placeholder`).
2. **Evidence labels and uncertainty:** Claims distinguish `Observed` (documented specimen/measurement), `Inferred` (supported biomechanical/ecological model), and `Uncertain` (contested science such as juvenile *T. rex* vs. *Nanotyrannus* ontogeny or *Eoraptor* theropod vs. sauropodomorph placement). Scientific disagreements are explained clearly to casual visitors with DOI citations.
3. **Incomplete records and reconstructions:** Profiles do not pad uniform depth when fossils are scarce; limited evidence is itself educational. Complete artistic reconstructions are acceptable for incomplete taxa when reasonably supported and when recovered vs. inferred anatomy is clearly distinguished.
4. **Precision guardrails.** Regional membership alone cannot establish coexistence. Only [reviewed references](../src/content/specimen-presentation.ts) matching the published specimen, bundle digest, precision and coordinates can place a marker or move the camera. Withheld and unmapped specimens retain their evidence and bilingual locality and repository qualifiers.

## 4. Operating Model and Content Maintenance Rationale

Evofera is built for agent-assisted development and maintenance while keeping the codebase reviewable:

- **Owner and agent responsibilities:** Because the project owner is not a paleontologist, scientific accuracy cannot rely on owner intuition. The owner directs product priorities, evaluates visitor experience, protects codebase maintainability, and decides major product, scientific, licensing, and infrastructure questions. Agents handle routine engineering and primary-source scientific grounding.
- **Harness boundary:** Remora owns general engineering standards and development workflows under `.remora/` and `.agents/skills/`. Evofera owns product requirements, scientific rules, and future research/verification procedures without duplicating Remora's guidance.
- **Separation of research and verification:** Adding species (individually or in batches) works through data files under `src/content/` without editing UI code. Research (source gathering and drafting) and verification (cross-checking claims against primary sources, flagging overstated certainty, and auditing asset plausibility/licenses) run as separate fresh-context stages inside the repository-owned `scripts/research/` pipeline (`codex` runner initially). Automated checks increase confidence but never equate to professional scientific peer review.
- **Literature update workflow:** Any interchangeable external research monitor may surface a relevant paper without needing GitHub or IDE access; the owner forwards the link, DOI, or summary to an agent running `npm run research -- investigate`, which assesses impact independently and prepares a staged bundle/PR only when an update is warranted. A dedicated "recent discoveries" UI section remains a future option, not a current requirement.

## 5. Known Limitations

- **Map coverage.** A missing or outdated locality review withholds the point until a new review supports it. A mapped area gives geographic context without identifying an exact dig site.
- **Species illustrations.** Eight AI-generated habitat scenes replace the seven earlier concept plates and the standalone *Ankylosaurus* reconstruction. Stories pair each `/media/species/{slug}.webp` with the source paleoart at `/media/originals/{slug}.webp` so readers can compare the interpretation with the artist’s work. See the [illustration workflow](illustrations.md) and [credits](../THIRD_PARTY_NOTICES.md#species-illustrations).
- **Silhouettes and artwork review.** Each current species has a credited lateral profile. The story and same-region comparison use [reviewed horizontal spans](../src/content/species-scale.ts) and a 1.7 m person. New profiles can remain unscaled. Research stages candidates for [supervised selection](../.agents/skills/evofera-prepare-illustrations/SKILL.md). Live research updates protect published local artwork, and CI checks the source pairing, bilingual disclosures and SVG calibration hashes.
- **Temporal offsets across slices:** Each PALEOMAP slice (`70 Ma`, `150 Ma`, `230 Ma`) pairs a fixed plate frame with its fossil window (`68–66 Ma` Western North America, `155–148 Ma` Morrison Basin, and `231.4–225.9 Ma` Ischigualasto Basin mapped to the `230 Ma` Carnian frame rather than a non-existent `225 Ma` slice).
- **Coastline model basis:** `PaleoCoastlines_v7` depicts Kocsis & Scotese (2021) maximum transgressive surfaces; `build_paleomap.py` prioritizes coastline polygons over raw PaleoDEM elevation at sea-level transitions so flooded interior seaways render as water.
- **Abyssal seafloor smoothing:** Ocean depths greater than `2,100 m` are lightly Gaussian-smoothed in `build_paleomap.py` and `build_paleomap_0a.py` to soften synthetic Pacific plate-stitching seams while keeping terrestrial terrain unmodified.
- **Generalized region geometry:** Regional corridor polygons (`western-north-america`, `morrison-basin`, `ischigualasto-basin`) represent broad depositional/paleogeographic zones, not local habitat maps.
- **Third-party map layers.** OpenFreeMap and Macrostrat require network access. Layer failures leave the fossil directory, records and sources available.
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
| **Phase 5A** | Scientific pipeline feasibility harness (`experiments/phase-5a/`) and sanitized evaluation report ([phase-5a-feasibility-report.md](evaluations/phase-5a-feasibility-report.md)) | Merged (PR `#17`, `3163dde`) |
| **Phase 5B** | Production scientific research, verification, localization & bundle integration pipeline (`scripts/research/`) | Merged (PRs `#19`–`#23`, `87a87ca`) |
| **Phase 6** | Scientific audit ([Issue #13](https://github.com/edumarcano/evofera/issues/13)), 4-way model comparison, *Ankylosaurus* promotion, unified `SpeciesBundle` migration, and legacy `.ts` retirement ([phase-6-scientific-audit-report.md](evaluations/phase-6-scientific-audit-report.md)) | Merged (PRs `#24`, `#25`, `#27`–`#33`, `f826f4a`) |
| **Phase 7 (ongoing)** | [Roadmap](roadmap.md), scientific caveats, museum-folio layout and widgets, mobile sheet and collection improvements, metadata localization (Q3), living-animal-first editorial refresh across all eight species and corresponding research pipeline rules | PRs #35 through #44 merged (`172d2dd`, Issue #34 closed). Navigation and presentation work is underway. |
