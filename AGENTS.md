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

- **Static-export web architecture:** Keep the Next.js App Router application compatible with `output: 'export'` and zero runtime backend services. Do not introduce MapLibre GL JS before Phase 3.
- **Scientific integrity and visual provenance:** Keep legal licensing (`legalRights`) and scientific reliability (`scientificEvaluation`) as separate metadata fields. Ground claims in verifiable sources rather than owner assumptions (the project owner is not a paleontologist). Avoid complex AI-generated anatomical SVGs, keep 3D models optional rather than mandatory, and never mix incompatible geological ages/plate models, invent localities, or publish mockup facts.
- **Content and UI separation:** Keep paleomap data, species content, and locale copy under `src/content/` and `public/data/`, independent of React/OpenLayers components under `src/components/`, so future research workflows can add or update species without changing UI code.
- **Flexible story structure:** Adapt story chapters and depth to each dinosaur's actual fossil record and adaptations rather than enforcing *Tyrannosaurus rex*'s template or sensationalizing ecological links.
- **Localization readiness:** Route user-facing copy through `LocalizedText` structures (`en` active, optional `es` prepared) without hardcoded prose concatenation.
- **Desktop and mobile parity:** Treat mobile as an independent touch-first exploration mode (`>= 44 x 44 CSS px` controls, non-modal map-preserving drawers, keyboard and `prefers-reduced-motion` support).
- **Owner and agent division:** Delegate routine engineering and source-backed content preparation to agents; escalate major product, scientific uncertainty, licensing, and infrastructure decisions to the owner.
- **Validation vs. verification:** Automated schema/type/build checks verify structure and compilation, not professional scientific accuracy.

## Repository Layout

| Path | Ownership & Purpose |
| :--- | :--- |
| `src/app/` | Next.js App Router entrypoints, layout, fonts, and design tokens |
| `src/components/map/` | OpenLayers + `proj4` Equal Earth (`EPSG:8857`) map components |
| `src/content/` | Curated paleomap metadata (`paleomap/`) and UI copy (`locales/`) |
| `scripts/paleomap/` | Python pipeline generating `EPSG:8857` WebP tiles and GeoJSON overlays |
| `public/tiles/` and `public/data/paleomap/` | Pre-built static paleomap raster tiles and projected vector overlays |
| `docs/evofera/` | Original design blueprint and unverified concept mockups |

## Engineering and Verification Commands

Commands verified on this repository (`out/` is the static export output):

| Check | Command | Notes |
| :--- | :--- | :--- |
| TypeScript check | `npm run typecheck` | On memory-constrained Windows hosts: `node --max-old-space-size=512 ./node_modules/typescript/bin/tsc --noEmit` |
| Unit tests | `npm run test:unit` | Runs Vitest schema, URL state, and UI primitive checks |
| Static production build | `npm run build` | Uses `output: 'export'`; on memory-constrained Windows hosts set `NODE_OPTIONS="--max-old-space-size=512"` and `RAYON_NUM_THREADS="1"` |
| Browser E2E tests | `npm run test:e2e` | Runs Playwright desktop (`1440x900`) and mobile touch (`390x844`) tests against `out/` |
| Local dev / static preview | `npm run dev` or `python -m http.server 3000 -d out` | Serves app or static `out/` export locally |
| Paleomap asset generation | `python scripts/paleomap/build_paleomap_0a.py` | Downloads/caches CC BY 4.0 datasets into `.cache/paleomap/` (gitignored); set `OPENBLAS_NUM_THREADS=1` if needed |
| Remora harness integrity | `python .remora/helpers/install.py --check --target .` | Supply `--source "<remora-checkout>"` to verify against a pinned external checkout |

Physical mobile device testing remains outstanding across phases.

## Current Scope Boundaries

- **Approved technical foundation:** Phase 0A Equal Earth paleomap feasibility prototype (visual refinements carry into Phase 1; physical mobile testing remains open).
- **Authorized active stack (Stack 1):** Phase 0B foundation and Phase 1 Ancient Earth + Regional Collections (pausing at Phase 1 owner UX review and merge checkpoint).
- **Approved policy:** General mixed-media visual asset policy (prioritizing open-licensed paleoart and verified/disclosed reference-guided illustrations).
- **Not yet authorized:** Phase 2 Species Stories, Phase 3 Fossil Record (MapLibre), Phase 4 expansion, and the scientific research/verification pipeline.
