# Phase 6: Scientific Audit, Model Comparison, and Bundle Migration Report

**Branch:** `docs/phase-6-closeout`  
**Base:** `main` at `39f2201` (PRs `#24`, `#25`, `#27` through `#32` merged; [Issue #13](https://github.com/edumarcano/evofera/issues/13) closed via closeout)  
**Scope:** Records Phase 6 live Codex telemetry, the four-way *Ankylosaurus* researcher comparison, species/specimen audit dispositions, *Nanotyrannus* framing reconciliation, `Q4` visual provenance review, bundle parity checks, operational lessons, and the owner-approved `scripts/research/config/defaults.ts` updates applied in PR `#33`.

> **Validation vs. peer review:** Automated schema, build, parity, and LLM verification checks confirm structural integrity, citation grounding, and internal consistency. They do **not** constitute professional paleontological peer review.

---

## 1. Executive Outcome and Locked Decisions (`Q1` through `Q6`)

Phase 6 delivered a single canonical `SpeciesBundle` JSON content architecture under `src/content/bundles/` (`8` species, `14` specimens, `12` media assets), retired all `8` legacy TypeScript content modules under `src/content/{species,stories,specimens,media}/`, promoted *Ankylosaurus magniventris* (`CC BY-SA 3.0`), and audited all `7` initial showcase species.

| ID | Owner Decision | Phase 6 Outcome |
| :--- | :--- | :--- |
| `Q1` | Controlled Option B (unified canonical bundles) | Completed across PRs `#25`, `#30`, `#31`, `#32`. `src/content/registry.ts` loads 100% of species, stories, specimens, and media from `PUBLISHED_SPECIES_BUNDLES`. All `8` legacy `wna-*.ts` and `multi-epoch-*.ts` modules are deleted. |
| `Q2` | Option B (*Ankylosaurus* cleanup before publish) | Completed in PR `#29` (`82be268`). Mirrored `ankylosaurus-magniventris.webp` (`CC BY-SA 3.0`) and `ankylosaurus-magniventris.svg` (`CC0 1.0`), added ShareAlike attribution in `THIRD_PARTY_NOTICES.md`, and replaced hardcoded search counts with runtime registry counts. |
| `Q3` | Option A (defer metadata i18n) | Deferred to a dedicated follow-up issue split out of Issue `#13` (`evidenceBasis`, `rightsNotes`, `attributionText`, `DatasetLicenseRecord.title`). |
| `Q4` | Option A (opportunistic visual review) | Reviewed all `7` provisional AI concept plates. All `7` remain `model_reconstruction` / `provisional`; `stegosaurus-stenops.webp` keeps its upward-tilted tail-spike disclosure and is flagged as the primary candidate for a future open-licensed swap. |
| `Q5` | Wave-gated ceilings + controlled comparison | Enforced per-wave owner approval pauses during Waves A–D and executed the 4-way *Ankylosaurus* comparison with fixed `gpt-6.3-astra` (`medium`) verifier and `gpt-6-luna` (`medium`) localizer. Following owner review, PR `#33` updated `defaults.ts` to `gpt-6.3-astra` (`medium`) research and `maxTokens: 1_500_000`. |
| `Q6` | Standalone docs PR + manual physical mobile | Docs reconciliation landed first in PR `#24` (`51d9e90`). Physical iOS/Android hardware testing remains a separate manual release check outside automated CI exit criteria. |

### Merged Phase 6 Pull Requests

| PR | Merge Commit | Packet | Summary |
| :--- | :--- | :--- | :--- |
| `#24` | `51d9e90` | Packet 1 | Reconciled post-Phase 5B status docs and stale UI copy |
| `#25` | `5146edc` | Packet 2 | Added media/metadata preservation, `--seed-dossier`, audited packager, and parity script |
| `#27` | `78f1fa8` | Packet 3 | Canary remediation: APA citations, redirect cap (`5` to `8`), verify timeout (`240s` to `420s`), slice-pairing rule, `gazetteer_centroid` provenance |
| `#28` | `a4b0082` | Packet 4 | Fixed heuristic `BINOMIAL_SUFFIX_REGEX` to skip English `-ed`/`-ing` verbs |
| `#29` | `82be268` | Packet 6 | Promoted `ankylosaurus-magniventris.json` (`CC BY-SA 3.0`), local assets, `THIRD_PARTY_NOTICES.md`, dynamic counts |
| `#30` | `42c4758` | Packet 7 | Migrated `triceratops-horridus.json` pilot; fixed apostrophe/APA citation matching, ES non-epithets, shadow validation |
| `#31` | `b690057` | Packet 8 (Wave C) | Migrated *T. rex*, *Edmontosaurus*, *Allosaurus*; deleted `wna-*.ts` |
| `#32` | `39f2201` | Packet 8 (Wave D) | Migrated *Stegosaurus*, *Herrerasaurus*, *Eoraptor*; deleted `multi-epoch-*.ts`; unified `registry.ts` |

---

## 2. Live Codex Telemetry Summary (Packets 3 through 8)

All totals below were computed directly from `tmp/pipeline-runs/*/telemetry.jsonl` (`codex-cli 0.180.0`, Node `24.15.0`). Packet 4 Arm D and Packet 6 share run directory `f9d1e2` and are broken out cleanly by stage below.

| Packet / Wave | Run ID(s) | Calls (Ceiling) | Input Tokens (Cached) | Output Tokens | Total Tokens (Ceiling) | Duration (s) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Packet 3 (*T. rex* canary) | `audit-tyrannosaurus-rex-...38a746` | `3` (`6`) | `317,381` (`187,531`) | `14,303` | `331,684` (`1,000,000`) | `547.3` |
| Packet 4 Arm A (`Luna High`) | `add-ankylosaurus-...4638f5` | `4` (`7`) | `484,110` (`335,850`) | `16,704` | `500,814` (`1,200,000`) | `367.1` |
| Packet 4 Arm B (`Terra Med`) | `add-ankylosaurus-...68c932` | `4` (`7`) | `507,698` (`356,272`) | `13,215` | `520,913` (`1,200,000`) | `251.1` |
| Packet 4 Arm C (`Terra High`) | `add-ankylosaurus-...0044b6` | `4` (`-`*) | `350,831` (`211,790`) | `14,136` | `364,967` (`-`*) | `242.0` |
| Packet 4 Arm D (`Astra Med`) | `add-ankylosaurus-...f9d1e2` (first 3 calls) | `3` (`-`*) | `608,558` (`515,925`) | `13,243` | `621,801` (`-`*) | `320.3` |
| Packet 5A (Audit Wave A) | `triceratops` `6f01f3`, `edmontosaurus` `f90e05`, `allosaurus` `0d1fd9` | `6` (`9`) | `2,274,367` (`1,978,528`) | `32,625` | `2,306,992` (`2,400,000`) | `924.1` |
| Packet 5B (Audit Wave B) | `stegosaurus` `04bb99`, `herrerasaurus` `e01214`, `eoraptor` `970edb` | `6` (`9`) | `1,129,014` (`946,990`) | `20,702` | `1,149,716` (`2,400,000`) | `586.2` |
| Packet 6 (*Ankylosaurus* finalize) | `add-ankylosaurus-...f9d1e2` (last 2 calls) | `2` (`3`) | `30,202` (`0`) | `2,871` | `33,073` (`400,000`) | `57.3` |
| Packet 7 (*Triceratops* pilot) | `migrate-triceratops-horridus-2026-12-26T16-20-41-246Z` | `6` (`7`†) | `1,598,118` (`1,334,847`) | `31,295` | `1,629,413` (`2,200,000`†) | `752.5` |
| Packet 8 Wave C (3 species) | `tyrannosaurus-rex`, `edmontosaurus-annectens`, `allosaurus-fragilis` | `13` (`18`) | `2,328,024` (`1,889,115`) | `44,576` | `2,372,600` (`3,000,000`) | `1,063.4` |
| Packet 8 Wave D (3 species) | `stegosaurus-stenops`, `herrerasaurus-ischigualastensis`, `eoraptor-lunensis` | `12` (`18`) | `968,913` (`697,102`) | `33,201` | `1,002,114` (`3,000,000`) | `767.9` |
| **Total Phase 6 (Packets 3 to 8)** | **16 run directories** | **`63`** | **`10,597,216` (`8,453,950`)** | **`236,871`** | **`10,834,087`** | **`5,879.4`** |

- `*` Arms C and D were separately owner-authorized follow-up evaluations after Arms A and B completed.
- `†` Packet 7 started at `6` calls / `1,000,000` tokens. Because `BudgetTracker` checks ceilings pre-call, a `verify` follow-up reached `1,102,406`; the owner extended the ceiling to `7` calls / `2,200,000` tokens before localization resumed.
- **Packet 3 note:** `audit-tyrannosaurus-rex-...38a746` completed `3` `verify` calls before failing to write a populated report payload (empty `reports` array committed under `research/audits/` for transparency). *T. rex* was subsequently audited and migrated end-to-end in Packet 8 Wave C (`tyrannosaurus-rex.json`, `24` claim checks, `0` blocking issues).
- **Caching note:** `79.8%` of Phase 6 input tokens (`8,453,950 / 10,597,216`) were cached hits, though `cachedTokens` was reported as `0` on individual calls such as `migrate-eoraptor-lunensis-2026-12-26T18-16-28-143Z`.

---

## 3. Packet 4: Four-Way Researcher Comparison (*Ankylosaurus magniventris*)

All four arms ran against the frozen *Ankylosaurus magniventris* dossier with identical verifier (`gpt-6.3-astra`, `medium`) and localizer (`gpt-6-luna`, `medium`) settings.

| Arm (Researcher) | Run ID | Stages Run | Verdict | Claim Checks | Blocking Issues | Draft Depth (Chapters / Specimens / Bio Metrics) | Total Tokens (Cached) | Duration (s) |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **A: `gpt-6-luna` (`high`)** | `4638f5` | `synth`, `revise`, `verify` x2 | `needs_revision` | `13/14` supported (`1` unsupported) | `3` | `4 / 1 / 0` | `500,814` (`335,850`) | `367.1` |
| **B: `gpt-6.1-terra` (`medium`)** | `68c932` | `synth`, `revise`, `verify` x2 | `needs_revision` | `9/10` supported (`1` understated) | `1` | `4 / 1 / 0` | `520,913` (`356,272`) | `251.1` |
| **C: `gpt-6.1-terra` (`high`)** | `0044b6` | `synth`, `revise`, `verify`, `localize` | `pass_with_caveats` | `11/11` supported | `0` | `3 / 2 / 0` | `364,967` (`211,790`) | `242.0` |
| **D: `gpt-6.3-astra` (`medium`)** | `f9d1e2` | `synth`, `verify`, `localize` | `pass_with_caveats` | `21/21` supported | `0` | `5 / 3 / 3` | `621,801` (`515,925`) | `320.3` |

**Comparison finding:** `gpt-6.3-astra` (`medium`) passed on its first draft with zero revisions, zero blocking issues, `21/21` supported claims, richer scientific depth (`5` chapters, `3` specimens, `3` biomechanics measurements), and the lowest **uncached** input volume (`92,633` uncached input tokens vs. `139,041` for Arm C, `148,260` for Arm A, and `151,426` for Arm B). Using the same model family for synthesis and verification remains a tradeoff to monitor for correlated blind spots, which is partly mitigated by deterministic ingestion, independent re-retrieval (`retrieve.ts`), and `runProvenanceGate`.

---

## 4. Species and Specimen Audit Dispositions (`8` Species, `14` Specimens)

All `8` live bundles under `src/content/bundles/` passed `SpeciesBundleSchema`, `buildContentRegistry()`, and `verify` with `verdict: "pass_with_caveats"` and `0` blocking issues in `research/evidence/<slug>/verification-report.json`.

| Species (Bundle) | Epoch / Region | Audit Findings (Packet 5) | Claim Checks (`verification-report.json`) | Key Corrections & Specimens Retained |
| :--- | :--- | :---: | :--- | :--- |
| *Ankylosaurus magniventris* (`ankylosaurus-magniventris.json`) | `70 Ma` / WNA | N/A (new species, Packet 4/6) | `21/21` supported (`7` sources) | Added `AMNH 5895`, `AMNH 5214`, `CMN 8880` (`observed` / `provisional`); local `CC BY-SA 3.0` WebP + `CC0 1.0` SVG. |
| *Tyrannosaurus rex* (`tyrannosaurus-rex.json`) | `70 Ma` / WNA | Canary empty payload (`38a746`); Wave C verified | `19` supported, `3` understated, `1` overstated, `1` inaccessible (`30` sources) | Retained `USNM PAL 555000`, `FMNH PR 2081`, `MOR 1125` (`inferred` / `provisional` county-centroid pins) and `linkedSpeciesSlugs: ['triceratops-horridus', 'edmontosaurus-annectens']`. Reconciled *Nanotyrannus* framing (Section 5). |
| *Triceratops horridus* (`triceratops-horridus.json`) | `70 Ma` / WNA | `13` (`19/22` grounded) | `18` supported, `2` inaccessible (`18` sources) | Owner Option A: retained only `USNM V 2100` (`uncertain` / `provisional` with Smithsonian UI and Niobrara County centroid caveats); dropped `Amer. Mus. 970` and `5033`. |
| *Edmontosaurus annectens* (`edmontosaurus-annectens.json`) | `70 Ma` / WNA | `11` (`12/16` grounded) | `24` supported, `1` unsupported (`19` sources) | Retained `NDGS 2000` (`uncertain`) and `AMNH FR 5060` (`inferred`). Fixed `"rows of spikes"` to `"a single interdigitating row of spikes"` (`Sereno et al., 2026`); swapped HTTP 403 URLs to `doi.org` (`10.1371/journal.pone.0351939`, `10.1371/journal.pone.0025186`). |
| *Allosaurus fragilis* (`allosaurus-fragilis.json`) | `150 Ma` / Morrison | `8` (`6/7` grounded) | `7` supported, `2` inaccessible, `1` unsupported (`15` sources) | Retained `USNM PAL 4734` (`uncertain` / `provisional` county centroid). Swapped BHL HTTP 403 URL to `doi.org/10.21805/bzn.v67i1.a7`. |
| *Stegosaurus stenops* (`stegosaurus-stenops.json`) | `150 Ma` / Morrison | `8` (`10/12` grounded) | `8` supported, `2` unsupported, `1` inaccessible (`16` sources) | Retained `USNM PAL 4934` (PBDB `[-105.225, 38.54]`) and `NHMUK PV R36730` (`18` vs. `19` plates caveat). Removed un-URLed `Carpenter et al. (2005)` from citation arrays. |
| *Herrerasaurus ischigualastensis* (`herrerasaurus-ischigualastensis.json`) | `230 Ma` / Ischigualasto | `10` (`6/7` grounded) | `7` supported, `1` unsupported, `1` inaccessible (`6` sources) | Fixed `"elongated forelimb"` to `"short forelimb"` (`Sereno & Novas, 1992`); added `PVSJ 407` caveat distinguishing it from `PVSJ 53`; aligned `Garcia et al., 2023`. |
| *Eoraptor lunensis* (`eoraptor-lunensis.json`) | `230 Ma` / Ischigualasto | `9` (`8/9` grounded) | `7` supported, `3` unsupported, `1` inaccessible (`10` sources) | Updated `PVSJ 512` to PBDB `[-68.905, -31.101]` (`formation` precision; no longer co-located with `PVSJ 407`); clarified `231.4–225.9 Ma` regional window vs. overlap; aligned `Moro et al., 2023`. |

> **Why automated `claimChecks` retain non-`verified_supported` items:** Headless verification cannot render local WebP artwork or bot-gated museum portals (Smithsonian search UI, AMNH, BHL, Europe PMC returning HTTP 403). Those caveats remain explicitly recorded inside `research/evidence/<slug>/verification-report.json` rather than masked.

---

## 5. *Nanotyrannus* Framing Outcome

In `src/content/bundles/tyrannosaurus-rex.json` (chapter `growth-and-nanotyrannus-debate`), the narrative preserves balanced `uncertain` framing across competing peer-reviewed studies:

- Presents Longrich & Saitta's anatomical/growth-rate evidence supporting a distinct *Nanotyrannus* taxon.
- Reports Zanno & Napoli (2025) coexistence evidence alongside earlier ontogenetic interpretations treating small tyrannosaurs as immature *T. rex*.
- Explicitly states that the taxonomic assignment of individual small specimens remains debated rather than declaring settled consensus.

---

## 6. Visual Provenance Review (`Q4`)

All `7` original AI-generated concept plates and the new *Ankylosaurus* Wikimedia plate keep `legalRights` and `scientificEvaluation` strictly separated.

| Species | Asset (`public/media/...`) | Legal Rights | Concept Flag | Scientific Status / State | Disposition |
| :--- | :--- | :--- | :---: | :--- | :--- |
| *Ankylosaurus magniventris* | `species/ankylosaurus-magniventris.webp` | `CC BY-SA 3.0` (ShareAlike disclosed) | `true` | `model_reconstruction` / `provisional` | Added in PR `#29` (Emily Willoughby; rev. FunkMonk, Ferahgo the Assassin) |
| *Tyrannosaurus rex* | `species/tyrannosaurus-rex.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained (disclosed concept illustration) |
| *Triceratops horridus* | `species/triceratops-horridus.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained (disclosed concept illustration) |
| *Edmontosaurus annectens* | `species/edmontosaurus-annectens.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained (disclosed concept illustration) |
| *Allosaurus fragilis* | `species/allosaurus-fragilis.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained (disclosed concept illustration) |
| *Stegosaurus stenops* | `species/stegosaurus-stenops.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained with upward-tilted tail-spike disclosure; top future open-licensed swap candidate |
| *Herrerasaurus ischigualastensis* | `species/herrerasaurus-ischigualastensis.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained (disclosed concept illustration) |
| *Eoraptor lunensis* | `species/eoraptor-lunensis.webp` | `CC BY 4.0` | `true` | `model_reconstruction` / `provisional` | Retained (disclosed concept illustration) |
| Silhouettes (`4` taxa) | `silhouettes/{ankylosaurus-magniventris,edmontosaurus-annectens,triceratops-horridus,tyrannosaurus-rex}.svg` | `CC0 1.0 Universal` | `false` | `model_reconstruction` / `inferred`; `3` `verified`, `1` `provisional` (`t-rex`) | Preserved across migration |

---

## 7. Bundle Parity Verification

`node scripts/research/verify-bundle-parity.mjs --baseline tmp/phase-6/pre-migration-registry.json --json` (baseline captured post-PR `#29` *Ankylosaurus* merge, pre-Packet 7 migration) confirmed:

- `addedSpecies: []`, `removedSpecies: []`, `regionOrderDiffs: []`
- `0` dropped protected media fields (`src`, `aspectHint`, `isConceptIllustration`, `legalRights`)
- `971` expected field diffs tracing to audit corrections, normalized citations, `verificationState` calibrations, and updated ES localization (`tyrannosaurus-rex`: `215`, `edmontosaurus-annectens`: `153`, `triceratops-horridus`: `141`, `eoraptor-lunensis`: `134`, `stegosaurus-stenops`: `123`, `herrerasaurus-ischigualastensis`: `106`, `allosaurus-fragilis`: `99`).

---

## 8. Pipeline Lessons Learned and Applied `defaults.ts` Updates

During wave execution (Packets 3 through 8), `scripts/research/config/defaults.ts` remained unchanged. After owner review of the empirical findings below, PR `#33` applied the approved defaults update.

### Observed Pipeline Friction

1. **Pre-call budget enforcement:** `BudgetTracker` checks limits before invoking a call, so a single expensive `verify` follow-up can cross the ceiling once (observed in Packet 7).
2. **Bot-gated web hosts:** Museum portals (`AMNH`, `Smithsonian` search UI), `BHL`, and `Europe PMC` frequently return HTTP `403` to automated retrieval; equivalent `doi.org` landing pages resolved reliably.
3. **Revision retention risk:** Running `revise` without explicit retention guards dropped `heroMediaId`, swapped curated specimens, cleared `ecology.linkedSpeciesSlugs`, or downgraded `county` pins to `unmapped`. Packets 7 and 8 enforced retention guards and restored affected fields prior to promotion.
4. **Heuristic ES parity checks:** `es-localizer.ts` required targeted `NON_EPITHET_ENGLISH_WORDS` and `ES_HEDGE_REGEX` additions (PRs `#28`, `#30`, `#31`, `#32`) to avoid false-positive English-epithet rejections on common verbs/prepositions and Spanish hedge phrases (`se desconoce`).
5. **Telemetry caching gap:** Occasional runs reported `cachedTokens: 0` on calls that should match prompt prefixes, obscuring true uncached cost in budget tracking.

### Applied `scripts/research/config/defaults.ts` Updates (PR `#33`)

| Setting | Prior Default | Phase 6 Empirical Signal | Applied Default |
| :--- | :--- | :--- | :--- |
| `DEFAULT_MODEL_CONFIGS.research` | `gpt-6-luna` (`high`) | `gpt-6.3-astra` (`medium`) won Arm D (`0` revisions, `21/21` supported, lowest uncached tokens) and completed Waves C/D cleanly. | `gpt-6.3-astra` (`medium`) (periodic spot checks against `gpt-6.1-terra` `high` remain optional for verifier diversity) |
| `DEFAULT_MODEL_CONFIGS.verify` | `gpt-6.3-astra` (`medium`) | Caught spike-count typo, `Herrerasaurus` limb error, un-URLed books, and citation year drift. | `gpt-6.3-astra` (`medium`) (unchanged) |
| `DEFAULT_MODEL_CONFIGS.localize` | `gpt-6-luna` (`medium`) | Low token cost (`~15k` to `18k`/call) once heuristic regex fixes landed. | `gpt-6-luna` (`medium`) (unchanged) |
| `DEFAULT_BUDGET_CAPS.maxTokens` | `600,000` | Single citation-dense species migrations reached `825k` (`Edmontosaurus`), `1.20M` (`T. rex`), and `1.63M` (`Triceratops`). | `1,500,000` (`maxCalls: 24` unchanged) |
| Physical mobile testing (`Q6`) | Unverified | Emulated Playwright viewports (`390x844`, `360x740`, `768x1024`) pass. | Manual iOS/Android hardware verification remains a separate release check |
