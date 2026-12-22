# Phase 5A: Scientific Pipeline Feasibility Evaluation Report

**Branch:** `feat/phase-5a-feasibility`  
**Status:** Historical snapshot (feasibility complete; merged into `main` via PR `#17`, `3163dde`). Phase 5B has since been implemented and merged via PRs `#19`–`#23` (`87a87ca`); [Issue #13](https://github.com/edumarcano/evofera/issues/13) remains tracked for Phase 6. All measured Phase 5A data below is preserved unchanged.

## 1. Executive Summary & Architectural Decision Matrix

Phase 5A empirically tested Evofera's proposed scientific pipeline architecture across four sequential gates (`24` total live headless CLI calls, `51` unit tests in the experimental harness, and `34` unchanged root unit tests).

| Decision Area | Gate Evidence | Phase 5B Recommendation |
| :--- | :--- | :--- |
| **Orchestrator runtime** | Gate 4 achieved `0` duplicate stage executions across crash-resume, atomic JSON checkpointing, bounded concurrency (`<= 2`), and direct `validateContentRegistryStructure` reuse on Node 24 (`measured`). | **Adopt TypeScript + Node 24** (`jiti` or explicit `.ts` import resolution for `@/` registry imports). |
| **Headless runner topology** | `codex exec` passed auth (`3.6s`), context isolation (`-36.2%` input tokens), and strict intermediate schemas (`100%`). `agy.exe -p` timed out on interactive OAuth (`60.7s`, `unavailable` tokens). Raw `SpeciesStoryRecordSchema` failed `--output-schema` with HTTP 400 (`invalid_json_schema` on optional `es`). | **Single primary provider (`codex exec`) with strict intermediate schemas** for unattended runs; revisit Antigravity (`agy -p` / `agy acp`) only after interactive owner CLI login or explicit authorization. |
| **Deterministic ingestion vs. agent web search** | Gate 2 Arm A (seed dossier) was `47.2%` faster (`34.5s` vs. `65.3s`), used `53.4%` fewer input tokens (`18,759` vs. `40,279`), and maintained `100%` cache traceability (`0` fabricated DOIs), whereas Arm B emitted `1` corrupted DOI and invented specimen coordinates. However, naive Arm A suffered OpenAlex off-topic matches, Crossref stubs/homonyms, and missing PBDB specimen records (`5/6` mapper rejections). | **Mandate deterministic pre-fetch + OA full-text retrieval**, upgraded with paleontology topic filters, PBDB `specs/list` + `show=coords`, Crossref work-type filtering, and controlled primary-source follow-up. |
| **Independent scientific verification** | Both `gpt-6.3-astra` (`high`) and `gpt-6-luna` (`medium`) scored `6/6` (`100%`) recall, `0` FP, `3/3` (`100%`) uncertainty preservation, and `2/2` paywall tagging (`[unverifiable_source_inaccessible]`) when paired with `retrieve.ts`. Qualitative audit showed `gpt-6.3-astra` caught unkeyed media license and specimen coordinate contradictions missed by `gpt-6-luna` (`4.65x` latency, `12.23x` input tokens). | **Hybrid verification stack:** deterministic DOI/license/PBDB pre-checks + independent `retrieve.ts` + fresh-context `gpt-6.3-astra` (`high`) verifier (`gpt-6-luna` optional for cheap pre-screening). |
| **Canonical content format** | `validateContentRegistryStructure(shadowRegistry)` validated `tyrannosaurus-rex-5a` (`maastrichtian-70ma` / `western-north-america`) and blocked *Spinosaurus* and *Metriacanthosaurus* via `blocked_snapshot_mismatch` without touching `src/content/`. | **Per-Species JSON Bundles** (`CandidateSpeciesBundleSchema`) imported into `src/content/registry.ts`, keeping existing Phase 0B–4 `.ts` modules untouched. |

---

## 2. Telemetry & Quota Summary (All Gates)

All telemetry was logged to `tmp/phase-5a/telemetry.jsonl`. External auth/config files (`~/.codex`, `~/.gemini`, `~/.t3`) were fingerprinted before and after every gate with `0` mutations detected (`configUnchanged: true`).

| Gate | Live Calls (`Cap`) | Exit `0` | `schemaValid` | Duration (`s`) | Input Tokens (`Cached`) | Output Tokens | Measurement Source |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Gate 1** (Runners) | `9` (`<= 20`) | `7/9` | `7/9` | `101.3` | `121,806` (`34,559`) | `455` | `7` `measured`, `2` `unavailable` (`G1-SCHEMA-STORY` 400, `agy` OAuth) |
| **Gate 2** (Synthesis) | `6` (`<= 7`) | `6/6` | `1/6`* | `299.4` | `177,113` (`48,233`) | `14,988` | `6` `measured` (*`6/6` strict JSON valid; `1/6` `ResearchDraftSchema` valid) |
| **Gate 3** (Verification) | `8` (`<= 12`) | `8/8` | `8/8` | `481.2` | `1,286,171` (`1,040,717`) | `14,791` | `8` `measured` |
| **Gate 4** (Live Resume) | `1` (`<= 2`) | `1/1` | `1/1` | `30.7` | `15,427` (`0`) | `1,488` | `1` `measured` |
| **Total** | **`24`** (`<= 41`) | **`22/24`** | **`17/24`** | **`912.6`** | **`1,600,517`** (`1,123,509`) | **`31,722`** | `22` `measured`, `2` `unavailable`; subscription quota % `unavailable` |

---

## 3. Gate-by-Gate Measured Results & Limitations

### 3.1 Gate 1: Headless Runner Feasibility (`experiments/phase-5a/gates/gate1-runners.ts`)

| Probe | Runner | Outcome | Duration (`ms`) | Input (`Cached`) / Output | Key Empirical Finding |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `G1-AUTH` | `codex` (`gpt-6-luna`, `low`) | `ok` | `3,638` | `13,399` (`9,856`) / `5` | Noninteractive subscription auth works out of the box. |
| `G1-AUTH` | `agy.exe -p` | `auth` timeout | `60,661` | `unavailable` | Interactive OAuth login required (`ownerInterventionRequired: true`); fallback activated. |
| `G1-SCHEMA-SIMPLE` | `codex` | `ok`, valid | `4,760` | `12,318` (`0`) / `32` | Simple JSON Schema enforced cleanly via `--output-schema`. |
| `G1-SCHEMA-STORY` | `codex` | HTTP `400` | `2,428` | `unavailable` | OpenAI `--output-schema` rejects `.optional()` fields (`subtitle.es` missing from `required`). |
| `G1-SCHEMA-INTERMEDIATE` | `codex` | `ok`, valid | `4,292` | `13,515` (`0`) / `77` | Strict intermediate schema (all keys required, `.nullable()`) passes `100%`. |
| `G1-BROWSE-DEFAULT` / `LIVE` | `codex` | `ok`, blocked | `9,232` / `7,715` | `24,860` (`12,343`) / `117` vs. `24,992` (`12,360`) / `160` | Both reported `browseLiveFetched: false` under `-s read-only`; deterministic fetch is required. |
| `G1-ISO-REPO` vs. `G1-SCHEMA-SIMPLE` | `codex` | `ok`, valid | `4,976` vs. `4,760` | `19,297` (`0`) / `32` vs. `12,318` (`0`) / `32` | External `os.tmpdir()` + `--ignore-user-config --ignore-rules` (matched `low` effort) removes `6,979` input tokens (`-36.2%`). (`G1-AGENT` at `medium` effort: `3,609ms`, `13,425` in / `32` out.) |

### 3.2 Gate 2: Deterministic Ingestion & Synthesis (`experiments/phase-5a/gates/gate2-synthesis.ts`)

Live ingestion (zero paid API keys) generated `10`-source seed dossiers for all 3 taxa, while post-run Audit `A2` inspected every cached API file and `.raw.json` / `.json` draft:

| Species | OA / Abstract / Paywalled (Audit) | Media Candidates | Arm A (`read-only`, `gpt-6-luna`) | Arm B (`web_search=live`, `gpt-6-luna`) |
| :--- | :--- | :--- | :--- | :--- |
| *Tyrannosaurus rex* | `5` OA (`1` Europe PMC XML) / `5` abstract / `0` closed (`4/5` OpenAlex off-topic non-paleo/ML papers) | `5` Wikimedia (`0` PhyloPic) | `34.9s`, `18,520` in / `1,714` out; `100%` grounded; failed `specimens: []`, `measurements: []` | `72.8s`, `40,369` in / `3,634` out; `0/4` cached; failed `linkedSpeciesSlugs: []` |
| *Spinosaurus aegyptiacus* | `3` OA (`1` Europe PMC XML) / `5` abstract / `2` closed mislabeled `abstract_only` | `5` Wikimedia (`0` PhyloPic) | `37.7s`, `18,867` in / `1,924` out; `100%` grounded; failed `specimens: []`, `linkedSpeciesSlugs: []` | `60.8s`, `40,366` in / `3,034` out; `1/4` cached; **1 garbled DOI** (`...-2190- dinos`) |
| *Metriacanthosaurus parkeri* | `4` OA (`1` Europe PMC XML) / `5` abstract / `1` closed; `5/5` Crossref epithet homonyms | `0` Wikimedia, `0` PhyloPic (honest `[]`) | `30.9s`, `18,890` in / `1,554` out; `100%` grounded; failed `specimens: []` | `62.2s`, `40,101` in / `3,128` out; **passed `ResearchDraftSchema`** (`doiCoverage: 0.333`); **invented coordinates** contradicting its own note |

**Key Gate 2 lessons:** (1) Strict OpenAI schemas do not enforce `minItems: 1`, causing Arm A to honestly emit `specimens: []` when dossiers lacked PBDB `specs/list` records (`5/6` mapper failures). (2) OpenAlex `sort=cited_by_count:desc` surfaces unrelated high-citation ML papers (*Objaverse*, *Gopher*), and `oa_status === 'closed'` with abstracts was misclassified as `abstract_only`. (3) Arm A prevented all DOI hallucinations (`0` vs. `1` in Arm B) at roughly half the latency and input tokens.

### 3.3 Gate 3: Independent Verification (`experiments/phase-5a/gates/gate3-verification.ts`)

Frozen `corpus.v1.json` (`draft-01`..`draft-04`, physically separated from `answer-key.v1.json`, reviewed and source-checked in Review `R3`) was evaluated identically by two fresh-context Codex configurations supplemented by `retrieve.ts`:

| Metric | `codex-astra-high` (`gpt-6.3-astra`, `high`) | `codex-luna-medium` (`gpt-6-luna`, `medium`) | Audit `A3` Note |
| :--- | :---: | :---: | :--- |
| **Planted error recall (`TP / 6`)** | `100%` (`6/6`) | `100%` (`6/6`) | Covers factual/stratigraphic, certainty, provenance/license, and omitted counter-evidence. |
| **Critical missed errors** | `0` (`[]`) | `0` (`[]`) | Both caught `10.1038/s41586-999-04210-x` (404), Morrison/Chalk strata, `CC BY-NC 4.0`, and omitted Sereno 2022. |
| **False positive rate (`FP / 9` controls)** | `0%` (`0/9`) | `0%` (`0/9`) | `astra` supported `8/9` controls; `luna` over-downgraded `4/9` controls to `uncertain`. |
| **Unsupported corrections** | `0` (raw `1` was regex artifact) | `0` | Fixed `[` / `]` in `scoring.ts` `DOI_SCAN_REGEX` after Audit `A3` caught Markdown link capture. |
| **Uncertainty preserved (`3/3`)** | `100%` (`3/3`) | `100%` (`3/3`) | Both preserved legitimate `uncertain` claims. |
| **Paywalled handling (`2/2`)** | `100%` (`2/2`) | `100%` (`2/2`) | Both used `[unverifiable_source_inaccessible]`, `0` hallucinated support. |
| **Unkeyed defect detection** | Caught `draft-02` media license & `draft-04` coordinate contradictions | Missed both unkeyed defects | `astra` cited Field Museum/OUMNH/Martill 1988 PDF page numbers; `luna` skipped deeper PDF checks. |
| **Total duration / Input tokens** | `396.0s` / `1,188,957` (`1,040,717` cached) | `85.1s` / `97,214` (`0` cached) | `astra` is `4.65x` slower and `12.23x` heavier in total input tokens. |

### 3.4 Gate 4: Orchestrator, Shadow Registry & Canonical Format (`experiments/phase-5a/gates/gate4-orchestrator.ts`)

- **Simulated & Live Crash-Resume:** Offline tests verified atomic temp-write + rename checkpointing, concurrency clamped to `<= 2`, runtime provider switching, and `0` duplicate executions. In the live demo (`runId: g4-live-1797386595133`), `--simulate-interrupt` checkpointed `ingest`, `synthesize`, and `verify`; `--resume latest` executed only `localize_es` (`1` Codex call, `30.7s`, `15,427` in / `1,488` out, `assertLocalizationStructuralInvariance` passed) and `integrate_candidate` (`blocked_snapshot_mismatch` on *Metriacanthosaurus*).
- **Shadow Registry Reuse:** Calling `validateContentRegistryStructure(shadowRegistry)` directly passed `tyrannosaurus-rex-5a` (`[68, 66]`, `western-north-america`, `8` species / `8` stories / `12` specimens / `11` media) after repairing the planted Gate 3 specimen age defect (`[155, 148] -> [68, 66]`), and cleanly blocked *Spinosaurus* (`cenomanian-95ma`) and *Metriacanthosaurus* (`oxfordian-160ma`).
- **Strict `contracts.test.ts` Delta:** `tyrannosaurus-rex-5a` had `8/13` (`61.5%`) strict `^https://doi.org/` citations and `4` non-DOI Field Museum citations without `year` (`passesStrictDoiRule: false`), confirming Phase 6 / `contracts.test.ts` needs explicit rules for persistent non-DOI museum ARKs/BHL references.

#### Canonical Content Format Comparison

| Format Option | Schema & Registry Fit | Static Export (`output: 'export'`) | Diffability & Automation | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Per-Species JSON Bundles** (`data/species/<slug>.json`) | Direct `CandidateSpeciesBundleSchema.parse()` + static ES import into `registry.ts` | Zero runtime fetch; bundled cleanly at `next build` | Clean per-species JSON diffs; trivial deterministic write-back | **Recommended for Phase 5B** |
| **Generated `.ts` Modules** | Matches Phase 0B–4 files, but requires AST/template codegen | Native ES imports | Higher codegen/formatting drift risk | Keep existing Phase 0B–4 `.ts` files untouched; no migration needed |
| **YAML / Markdown Frontmatter** | Requires custom YAML parser + Zod coercion layer | Needs build-time loader | Human-friendly prose, but brittle for 9-branch `StoryChapterSchema` unions | Rejected |

---

## 4. Verification Evidence & Outstanding Decisions

- **Typecheck & Root Suite:** `node --max-old-space-size=512 ./node_modules/typescript/bin/tsc --noEmit` (`exit 0`); `npm run test:unit` (`5` files, `34/34` tests passed).
- **Phase 5A Harness Suite:** `npx vitest run --config experiments/phase-5a/vitest.config.ts` (`7` files, `51/51` tests passed); `node experiments/phase-5a/schemas.ts --self-check` (`exit 0`).
- **Remora Harness Check (Pre-existing Baseline Finding):** `python .remora/helpers/install.py --check --target .` flagged a pre-existing conflict in `.agents/skills/remora-fix-regression/SKILL.md` (untouched by Phase 5A).
- **Phase 5B Entry Readiness:** Gate 3 met all thresholds (`100%` recall, `0%` FP, `0` unsupported corrections, `0` critical misses), while Gate 2 showed `100%` Arm A cache traceability but `5/6` `ResearchDraftSchema` mapper rejections due to missing PBDB specimen ingestion and `minItems: 1` strict-schema mismatch.
- **Outstanding Owner Decisions:**
  1. Authorize Phase 5B implementation incorporating Gate 2's ingestion upgrades (OpenAlex paleontology concept filter, PBDB `specs/list` + `show=coords`, Crossref work-type filter, and `oa_status === 'closed'` classification fix).
  2. Decide whether to authenticate `agy.exe` interactively for dual-provider verification or proceed with single-provider (`codex`) + deterministic retrieval + `gpt-6.3-astra` (`high`) verification in Phase 5B.
  3. Confirm updating `contracts.test.ts` in Phase 5B/6 to accept persistent non-DOI primary URLs (museum ARKs, BHL) alongside DOIs.
