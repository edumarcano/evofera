# Evofera Repository Instructions

Follow established project requirements and verified repository facts. Keep implemented behavior, approved decisions, provisional proposals, and unresolved questions distinct. Never present an unverified claim, mockup asset, or unexecuted command as verified.

Before making changes, read `.remora/standards/engineering.md`, `.remora/standards/documentation.md`, `.remora/standards/testing.md`, and the applicable installed profiles under `.remora/profiles/` (`typescript.md`, `python.md`, `web.md`). Use only workflows present in `.agents/skills/` or supported by the active host environment.

## Canonical Document Ownership

| Topic | Canonical Owner | Rule |
| :--- | :--- | :--- |
| Product vision, surfaces, UX, and design system | [docs/evofera/Evofera_Experience_Design_Blueprint_v1.md](docs/evofera/Evofera_Experience_Design_Blueprint_v1.md) | Preserve intact; visual assets in `docs/evofera/assets/` are unverified concept inspiration only |
| Architecture decisions, product rationale, phases, limitations, and open questions | [docs/architecture.md](docs/architecture.md) | Update when architectural status, rationale, or phase scope changes |
| Product context, handoff notes, and proposed post-Phase 6 roadmap | [docs/roadmap.md](docs/roadmap.md) | Proposals only; confirm approved scope in [docs/architecture.md](docs/architecture.md) before starting a milestone |
| Repository quickstart | [README.md](README.md) | Keep minimal; link to canonical owners instead of duplicating details |
| Remora harness standards and installation manifest | `.remora/` and `.agents/skills/` | Managed by `.remora/helpers/install.py`; do not hand-edit managed files |

## Project Guardrails

- **Static-export web architecture:** Keep the Next.js App Router application compatible with `output: 'export'` and zero runtime backend services. OpenLayers + `proj4` (`EPSG:8857`) powers Ancient Earth, and MapLibre GL JS powers the modern Fossil Record explorer.
- **Scientific integrity and visual provenance:** Keep legal licensing (`legalRights`) and scientific reliability (`scientificEvaluation`) as separate metadata fields. Ground claims in verifiable sources rather than owner assumptions (the project owner is not a paleontologist). Avoid complex AI-generated anatomical SVGs, keep 3D models optional rather than mandatory, and never mix incompatible geological ages/plate models, invent localities, or publish mockup facts.
- **Content and UI separation:** Keep paleomap data, species content, and locale copy under `src/content/` and `public/data/`, independent of React/OpenLayers components under `src/components/`, so future research workflows can add or update species without changing UI code.
- **Flexible story structure and two-tier museum-folio standard:** Adapt story chapters and depth to each dinosaur's actual fossil record and adaptations rather than enforcing *Tyrannosaurus rex*'s template or sensationalizing ecological links. Keep Tier-1 reading surfaces calm and scannable on Warm Paper (`#F5F1E9`): concise plain-language prose, optional flattened `StoryWidgetSchema` visuals anchored to `src/content/reference-objects.ts`, and no nested card clutter or repeated inline badge spam. Preserve full Tier-2 rigor (`claims[]`, DOI `citations[]`, `scientificEvaluation`) inside `EvidenceDrawer`. After editing any `src/content/bundles/*.json`, recompute `localizedBundleDigest` by passing the full bundle object to `computeLocalizedBundleDigest(bundle)` (`scripts/research/integrate/promoter.ts`).
- **Localization readiness:** Route user-facing copy through `LocalizedText` structures and `uiCopyEn` / `uiCopyEs` dictionaries (`?locale=es` active, default `en`) without hardcoded prose concatenation. Remaining untranslated metadata strings (`evidenceBasis`, `rightsNotes`, `attributionText`, `DatasetLicenseRecord.title`) are deferred to a post-Phase 6 follow-up (`Q3`).
- **Desktop and mobile parity:** Treat mobile as an independent touch-first exploration mode (`>= 44 x 44 CSS px` controls, non-modal map-preserving drawers, keyboard and `prefers-reduced-motion` support).
- **Owner and agent division:** Delegate routine engineering and source-backed content preparation to agents; escalate major product, scientific uncertainty, licensing, and infrastructure decisions to the owner.
- **Validation vs. verification:** Automated schema/type/build checks verify structure and compilation, not professional scientific accuracy.

## Repository Layout

| Path | Ownership & Purpose |
| :--- | :--- |
| `src/app/` | Next.js App Router static routes (`/`, `/about`, `/ecosystems/[slug]`, `/species/[slug]`, `/fossil-record`), layout, fonts, and design tokens |
| `src/components/` | Feature UI modules (`map/`, `collection/`, `story/`, `fossil/`, `search/`, `about/`, `layout/`, `ui/`) |
| `src/content/` | Canonical content and copy (`bundles/` with 8 `SpeciesBundle` JSON files + `index.ts`, `paleomap/`, `locales/`, `registry.ts`) |
| `src/lib/` | Zod schemas (`schemas/`), client search (`search/`), URL state (`state/`), and dialog/motion helpers (`ui/`) |
| `scripts/paleomap/` | Python pipeline generating `EPSG:8857` WebP tiles and GeoJSON overlays (`build_paleomap.py`, wrapper `build_paleomap_0a.py`) |
| `scripts/research/` | Node 24 + TypeScript scientific research, verification, localization, and lock-safe bundle promotion pipeline (`npm run research`) |
| `experiments/phase-5a/` | Preserved Phase 5A feasibility harness and offline test suite |
| `public/` | Pre-built static paleomap `tiles/`, vector `data/paleomap/`, species `media/`, and self-hosted MapLibre `workers/` |
| `tests/` | Vitest unit/schema/UI/pipeline suites (`unit/`, `unit/research/`) and Playwright desktop/mobile E2E suites (`e2e/`) |
| `research/` | Committed read-only audit reports (`audits/`) and sanitized per-species verification evidence (`evidence/`) |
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
| Phase 5B pipeline tests | `npx vitest run tests/unit/research` | Offline unit/workflow/promoter tests for `scripts/research/` (no live LLM calls) |
| Research CLI health | `npm run research -- health --json` | Requires Node `>= 24`; checks `codex`, strict schemas, `unpdf`, and `CONTENT_REGISTRY` |

Physical mobile device testing remains outstanding across phases.

## Current Scope Boundaries

- **Completed and merged (`main`):**
  - Phases 0A through 4 (Stack 1: PRs `#2`–`#6`; Stack 2: PRs `#7`, `#9`–`#12`, with `#8` folded into `#9`), delivering Ancient Earth multi-epoch exploration (`230 Ma`, `150 Ma`, `70 Ma`), Regional Collections, Warm Paper Species Stories, the MapLibre + Macrostrat Fossil Record explorer, search, `/about`, and full EN/ES UI localization.
  - Phase 5A (PR `#17`, `3163dde`): preserved experimental feasibility harness (`experiments/phase-5a/`) and sanitized report ([docs/evaluations/phase-5a-feasibility-report.md](docs/evaluations/phase-5a-feasibility-report.md)).
  - Phase 5B (Stack PRs `#19`–`#23`, `87a87ca`): repository-owned Node 24 + TypeScript scientific research, verification, localization, and lock-safe bundle promotion pipeline (`scripts/research/`, `npm run research`) and coding-agent skills under `.agents/skills/evofera-*`.
  - Phase 6 (PRs `#24`, `#25`, `#27`–`#33`, `f826f4a`, closeout report [docs/evaluations/phase-6-scientific-audit-report.md](docs/evaluations/phase-6-scientific-audit-report.md)): audited all 7 initial showcase species, reconciled *Nanotyrannus* framing, promoted *Ankylosaurus magniventris* (`CC BY-SA 3.0`), migrated all 8 species (`14` specimens, `12` media assets) to unified `src/content/bundles/*.json`, retired all 8 legacy `.ts` content modules, and updated `scripts/research/config/defaults.ts` (`gpt-6.3-astra` medium research, `gpt-6.3-astra` medium verify, `gpt-6-luna` medium localize, `maxCalls: 24`, `maxTokens: 1_500_000`, `codex` runner).
  - Phase 7 (partial): neutral-voice [docs/roadmap.md](docs/roadmap.md) (PR `#35`, `71cb82e`), zero-LLM Phase 7A.1 caveat reconciliation across *Eoraptor*, *Stegosaurus*, *Allosaurus*, and *Triceratops* (PR `#36`, `cd4fdce`), *Tyrannosaurus rex* calm museum-folio visual-first pilot with `StoryWidgetSchema`, `reference-objects.ts`, `'half'` mobile sheet default, and stretched-link species cards (PR `#37`, `df0e837`), Packet 4 pipeline sync for widgets/editorial voice (PR `#38`, `d765687`), 8/8 calm museum-folio bundle rollout (PR `#39`, `48f5246`), collection-card declutter / single-row ES `SiteHeader` / `range_meter.unit` localization / `completeness_matrix` `'missing'` status (PR `#41`, `19e7518`), Issue `#34` metadata localization (`Q3`) across all bundles and paleomap snapshots (PR `#40`, `b2efd2d`), 2-species "living animal first" editorial pilot for *T. rex* and *Triceratops* with 2-paragraph chapter pacing, animal-first `wowFact`s, zero em-dashes, and updated *Nanotyrannus* framing (PR `#42`, `8b1be2a`), and `scripts/research/` rule sync locking those editorial, clean-prose, and paleobiology-discovery rules into the pipeline (PR `#43`, `aad0fe6`).
- **Approved policy:** General mixed-media visual asset policy (prioritizing open-licensed paleoart alongside explicitly disclosed provisional reference-guided concept plates).
- **Deferred follow-ups:** Opportunistic replacement of remaining provisional concept plates (starting with `stegosaurus-stenops.webp`) and physical iOS/Android device testing (`Q6`).
- **Not yet authorized:** Automated species expansion beyond Phase 6, dedicated research monitoring UI, self-hosted PMTiles basemaps, and 3D globe mode.
