# Evofera Repository Instructions

Follow established project requirements and verified repository facts. Keep implemented behavior, approved decisions, provisional proposals, and unresolved questions distinct. Never present an unverified claim, mockup asset, or unexecuted command as verified.

Before making changes, read `.remora/standards/engineering.md`, `.remora/standards/documentation.md`, `.remora/standards/testing.md`, and the applicable installed profiles under `.remora/profiles/` (`typescript.md`, `python.md`, `web.md`). Use only workflows present in `.agents/skills/` or supported by the active host environment.

## Canonical Document Ownership

| Topic | Canonical Owner | Rule |
| :--- | :--- | :--- |
| Product vision, surfaces, UX, and design system | [docs/evofera/Evofera_Experience_Design_Blueprint_v1.md](docs/evofera/Evofera_Experience_Design_Blueprint_v1.md) | Preserve intact; visual assets in `docs/evofera/assets/` are unverified concept inspiration only |
| Architecture decisions, product rationale, phases, limitations, and open questions | [docs/architecture.md](docs/architecture.md) | Update when architectural status, rationale, or phase scope changes |
| Repository quickstart | [README.md](README.md) | Keep minimal; link to canonical owners instead of duplicating details |
| Remora harness standards and installation manifest | `.remora/` and `.agents/skills/` | Managed by `.remora/helpers/install.py`; do not hand-edit managed files |

## Project Guardrails

- **Static-export web architecture:** Keep the Next.js App Router application compatible with `output: 'export'` and zero runtime backend services. OpenLayers + `proj4` (`EPSG:8857`) powers Ancient Earth, and MapLibre GL JS powers the modern Fossil Record explorer.
- **Scientific integrity and visual provenance:** Keep legal licensing (`legalRights`) and scientific reliability (`scientificEvaluation`) as separate metadata fields. Ground claims in verifiable sources rather than owner assumptions (the project owner is not a paleontologist). Avoid complex AI-generated anatomical SVGs, keep 3D models optional rather than mandatory, and never mix incompatible geological ages/plate models, invent localities, or publish mockup facts.
- **Content and UI separation:** Keep paleomap data, species content, and locale copy under `src/content/` and `public/data/`, independent of React/OpenLayers components under `src/components/`, so future research workflows can add or update species without changing UI code.
- **Flexible story structure:** Adapt story chapters and depth to each dinosaur's actual fossil record and adaptations rather than enforcing *Tyrannosaurus rex*'s template or sensationalizing ecological links.
- **Localization readiness:** Route user-facing copy through `LocalizedText` structures and `uiCopyEn` / `uiCopyEs` dictionaries (`?locale=es` active, default `en`) without hardcoded prose concatenation. Remaining untranslated metadata strings are tracked in [Issue #13](https://github.com/edumarcano/evofera/issues/13).
- **Desktop and mobile parity:** Treat mobile as an independent touch-first exploration mode (`>= 44 x 44 CSS px` controls, non-modal map-preserving drawers, keyboard and `prefers-reduced-motion` support).
- **Owner and agent division:** Delegate routine engineering and source-backed content preparation to agents; escalate major product, scientific uncertainty, licensing, and infrastructure decisions to the owner.
- **Validation vs. verification:** Automated schema/type/build checks verify structure and compilation, not professional scientific accuracy.

## Repository Layout

| Path | Ownership & Purpose |
| :--- | :--- |
| `src/app/` | Next.js App Router static routes (`/`, `/about`, `/ecosystems/[slug]`, `/species/[slug]`, `/fossil-record`), layout, fonts, and design tokens |
| `src/components/` | Feature UI modules (`map/`, `collection/`, `story/`, `fossil/`, `search/`, `about/`, `layout/`, `ui/`) |
| `src/content/` | Curated datasets and copy (`paleomap/`, `locales/`, `species/`, `stories/`, `specimens/`, `media/`, `registry.ts`) |
| `src/lib/` | Zod schemas (`schemas/`), client search (`search/`), URL state (`state/`), and dialog/motion helpers (`ui/`) |
| `scripts/paleomap/` | Python pipeline generating `EPSG:8857` WebP tiles and GeoJSON overlays (`build_paleomap.py`, wrapper `build_paleomap_0a.py`) |
| `public/` | Pre-built static paleomap `tiles/`, vector `data/paleomap/`, species `media/`, and self-hosted MapLibre `workers/` |
| `tests/` | Vitest unit/schema/UI suites (`unit/`) and Playwright desktop/mobile E2E suites (`e2e/`) |
| `docs/evofera/` | Original design blueprint and unverified concept mockups |

## Engineering and Verification Commands

Commands verified on this repository (`out/` is the static export output):

| Check | Command | Notes |
| :--- | :--- | :--- |
| TypeScript check | `npm run typecheck` | Runs `next typegen && tsc --noEmit`. On memory-constrained Windows hosts: `node --max-old-space-size=512 ./node_modules/typescript/bin/tsc --noEmit` |
| Unit tests | `npm run test:unit` | Runs Vitest suites covering contracts/schemas, UI primitives, story engine, fossil record, and search/about |
| Static production build | `npm run build` | Uses `output: 'export'`; on memory-constrained Windows hosts set `NODE_OPTIONS="--max-old-space-size=512"` and `RAYON_NUM_THREADS="1"` |
| Browser E2E tests | `npm run test:e2e` | Runs Playwright across `desktop-chrome` (`1440x900`) and `mobile-touch` (`390x844`, `360x740`, `768x1024`) against `out/` (`scripts/serve-out.mjs`) |
| Local dev / static preview | `npm run dev` or `python -m http.server 3000 -d out` | Serves Next.js dev server or static `out/` export locally (`npm start` uses `npx serve out`) |
| Paleomap asset generation | `python scripts/paleomap/build_paleomap.py --snapshot all` | Downloads/caches CC BY 4.0 datasets into `.cache/paleomap/` (gitignored); supports `--snapshot {maastrichtian-70ma,late-jurassic-150ma,late-triassic-230ma}` and `--overlays-only`; set `OPENBLAS_NUM_THREADS=1` if needed |
| Remora harness integrity | `python .remora/helpers/install.py --check --target .` | Supply `--source "<remora-checkout>"` to verify against a pinned external checkout |
| Phase 5A harness tests | `npx vitest run --config experiments/phase-5a/vitest.config.ts` | Offline unit/contract tests for the preserved Phase 5A feasibility harness |

Physical mobile device testing remains outstanding across phases.

## Current Scope Boundaries

- **Completed and merged (`main`):** Phases 0A through 4 (Stack 1: PRs `#2`–`#6`; Stack 2: PRs `#7`, `#9`–`#12`, with `#8` folded into `#9`), delivering Ancient Earth multi-epoch exploration (`230 Ma`, `150 Ma`, `70 Ma`), Regional Collections, Warm Paper Species Stories, the MapLibre + Macrostrat Fossil Record explorer, search, `/about`, and full EN/ES UI localization.
- **Completed feasibility milestone (Phase 5A, pending PR merge):** Experimental feasibility harness (`experiments/phase-5a/`) and sanitized report ([docs/evaluations/phase-5a-feasibility-report.md](docs/evaluations/phase-5a-feasibility-report.md)), preserved as reproducible engineering evidence.
- **Approved architectural direction for Phase 5B (implementation not started):**
  - Repository-owned TypeScript + Node 24 orchestration with an extensible runner interface (`codex` as the sole supported production scientific runner initially; no paid model APIs or mandatory cross-provider verification).
  - Deterministic scientific data ingestion + supplementary independent evidence retrieval, strict intermediate model output schemas with local Zod validation, persistent non-DOI primary-source citations alongside DOIs, separate post-verification Spanish localization, and per-species canonical JSON bundles subject to static-export integration validation.
  - Configurable provisional model defaults: Luna High for research, Astra Medium for independent verification, and Luna Medium for localization (provisional defaults, not empirically validated optimal configurations).
- **Approved policy:** General mixed-media visual asset policy (prioritizing open-licensed paleoart alongside explicitly disclosed provisional reference-guided concept plates).
- **Deferred validation & Issue #13 (Phase 6):** [Issue #13](https://github.com/edumarcano/evofera/issues/13) tracks the post-Phase 4 scientific audit and literature reconciliation (late-2025 *Nanotyrannus* framing, factual/stratigraphic review across the initial 7 showcase species, concept-art provenance upgrades, and remaining untranslated schema metadata strings) and will be addressed during Phase 6 pipeline validation after Phase 5B.
- **Not yet authorized:** Phase 5B production pipeline implementation, automated species expansion, dedicated research monitoring UI, self-hosted PMTiles basemaps, and 3D globe mode.
