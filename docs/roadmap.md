# Evofera roadmap and agent handoff

**Baseline • 26 December 2026 • [Phase 6 closeout](https://github.com/edumarcano/evofera/pull/33)**

Phase 6 is complete. **The recommended next step is a visitor walkthrough before expanding the catalog.** Follow one animal from Ancient Earth to a fossil and back. Use the experience to decide what deserves a fix before repeating the same design across dozens of species.

Phases 7–11 below are proposals from the planning conversation. Their numbering, order and catalog sizes are open to change. This document grants no approval to run live workers, publish content, merge changes or start a new phase.

## Start here in a fresh session

- Read [AGENTS.md](../AGENTS.md) for operating instructions. Check the current branch, merged work and [open issues](https://github.com/edumarcano/evofera/issues) before relying on this snapshot.
- Use the [experience blueprint](evofera/Evofera_Experience_Design_Blueprint_v1.md) for visitor goals and [architecture](architecture.md) for approved scope, current behavior and technical decisions. Mockups illustrate atmosphere and layout. Their scientific labels and map geometry can be wrong.
- Consult the [Phase 6 report](evaluations/phase-6-scientific-audit-report.md) for audit decisions, model comparisons and known pipeline limitations. Check the [published registry](../src/content/bundles/index.ts) and per-species evidence for what actually shipped.
- When a proposal becomes an approved milestone, record the decision and rationale in the architecture document and track execution in issues or PRs. Keep this handoff focused on priorities and reasoning. A future agent should be able to continue directly with the owner without retrieving a chat transcript or a local planning artifact.

## What drives the product

The owner started Evofera out of a lifelong fascination with dinosaurs and evolution. The personal test is whether he would explore it for fun and feel proud showing it to someone else. For a newcomer, success means discovering something memorable in roughly five minutes, with deeper evidence available on demand.

**Make the animal the reason to keep exploring.** An earlier attempt felt like reading a scientific paper. Start with an intriguing question, let the visitor see why it matters, and make it easy to inspect the fossil or research behind it. A visitor who stops after the short story should still have learned something.

- **Use evolution as a throughline.** Explain a distinctive trait in the context of growth, lineage or environment. Distinguish plausible pressures from demonstrated causes. Avoid inventing battles, survival odds or a simple evolutionary explanation for every trait.
- **Treat sparse evidence as a story.** For a fragmentary animal such as *Metriacanthosaurus*, show which bones survive, what comparisons suggest and what is still unknown. A shorter, honest profile is a valid result.
- **Keep the two maps distinct.** Ancient Earth invites exploration through broad regions. Fossil Record shows documented finds on modern geography at the precision the evidence allows. Sharing a map snapshot does not establish coexistence.
- **Design for touch independently.** A phone visitor deserves the same sense of discovery and a reliable return path. Preserve the selected time, region and language as the visitor moves between views.
- **Judge images on two independent grounds.** Check permission and attribution separately from anatomy and scientific confidence. Prefer well-supported, usable artwork. Disclose reconstruction and speculation, including coloration. Reserve simple SVGs for diagrams and interface elements. Detailed reconstructions need appropriate references and review regardless of production method.

## Baseline at handoff

Three snapshots (230, 150 and 70 Ma) connect the Ischigualasto Basin, Morrison Basin and Western North America to eight bilingual species stories and fourteen specimens. The seven original species were audited and *Ankylosaurus magniventris* was published. [Issue #13](https://github.com/edumarcano/evofera/issues/13) is closed. [Issue #34](https://github.com/edumarcano/evofera/issues/34) tracks the deferred metadata localization.

All eight species now use JSON bundles. The owner chose a single publication path so future corrections and new additions can use the same workflow. Preserve local media, credits, translations, specimen IDs, locality precision, region order and ecological links during revisions. Avoid reviving a second legacy content path.

All eight received `pass_with_caveats`. Automated checks help expose inconsistencies. They cannot establish professional peer review, confirm inaccessible evidence or certify the anatomy of an unseen illustration.

## Proposed Phase 7 • Make the current collection worth revisiting

### First walkthrough

Use *Tyrannosaurus rex*, the owner's favorite and original benchmark. Start at 70 Ma, open Western North America, follow the growth and bite stories, inspect a cited fossil, then return to the map. Try a related species such as *Triceratops*. Repeat in Spanish and on a phone. Compare the journey with *Ankylosaurus*, the first new pipeline-published species, and a shorter Triassic story.

Record where a first-time visitor hesitates, loses context, encounters untranslated text or mistakes a reconstruction for a discovery. Ask what they remember after five minutes and what they wanted to explore next. Keep actual visitor feedback separate from agent observations. Produce a short ranked list with reproduction steps, screenshots where useful and a suggested fix for each confirmed problem.

### 7A • Close known gaps

1. **Reconcile scientific caveats against the published content.** Classify each flagged item as already corrected, still uncertain with adequate disclosure, or requiring a change. Keep historical reports intact. Record the evidence and disposition for each remaining correction. A blanket rerun of the seven-species audit would duplicate prior work.
   - The [Edmontosaurus report](../research/evidence/edmontosaurus-annectens/verification-report.json) flagged multiple rows of spikes. The [published text](../src/content/bundles/edmontosaurus-annectens.json) already says a single interdigitating row. This illustrates why a historic flag alone is insufficient.
   - For Sophie (NHMUK PV R36730), the [Stegosaurus report](../research/evidence/stegosaurus-stenops/verification-report.json) questions the county point still present in the [bundle](../src/content/bundles/stegosaurus-stenops.json). Check the cited Census table, coordinate convention, precision and nickname source. The correct point remains to be established. Keep the location generalized.
2. **Complete [#34](https://github.com/edumarcano/evofera/issues/34).** Localize `evidenceBasis`, `rightsNotes`, `attributionText` and `DatasetLicenseRecord.title`. Preserve required credit wording, names and source identifiers. Coordinate the schema, pipeline, bundle migration and UI changes. Check both languages, registry validation and digest handling.
3. **Test actual devices.** Physical Android and iOS checks remain outstanding. Exercise pinch zoom, sheet dragging, back navigation, narrow screens and language switching. Cover keyboard navigation, focus, reduced motion, screen readers, slow loading and unavailable map tiles. Report device coverage honestly.

### 7B–7D • Improve discovery, stories and visuals

- Review map legibility, collection cards, typography, contrast, spacing, chapter pacing, evidence drawers and back navigation on desktop and mobile. Use the walkthrough findings to choose changes.
- Develop one excellent *T. rex* story before changing every profile. Explore how scientists infer growth from bones, why specimen identity matters, and what teeth reveal about feeding. Respect the Phase 6 *Nanotyrannus* reconciliation when discussing juveniles. Test whether readers can separate observations from hypotheses in both languages.
- Apply the editorial standard to the other seven species with varied chapter structures. Check that each story offers a memorable question, an evidence-backed answer, an honest limit and a meaningful next discovery where available.
- Review all eight provisional hero images. Prioritize the disclosed *Stegosaurus* tail-spike issue and check the provisional *T. rex* silhouette. Seek stronger licensed paleoart, museum photographs, scans or clear anatomical comparisons. Keep useful provisional work visibly labeled while better material is sourced. Consider short reference-grounded animations only where they explain something.

**Suggested finish line.** Known evidence flags have documented dispositions, bilingual metadata works, device results and gaps are recorded, and the owner has reviewed representative journeys for scientific clarity and enjoyment.

## Proposed Phase 8 • Grow by ecosystem

Expand existing collections first. A connected group gives visitors reasons to move between animals. Use **15–20 species** as a first production trial, **30–50** as a later diversity target and **100+** only if quality and maintenance hold up. These are planning examples, with no publication quota.

| Candidate area | Leads to investigate |
| --- | --- |
| Western North America | *Pachycephalosaurus*, *Thescelosaurus* |
| Morrison Basin | *Diplodocus*, *Apatosaurus*, *Ceratosaurus*, *Camarasaurus* |
| Mongolia | *Velociraptor*, *Protoceratops* |
| Early Cretaceous China | *Microraptor*, *Yutyrannus* |
| North Africa | *Spinosaurus*, *Carcharodontosaurus* |
| Patagonia | *Carnotaurus* and independently dated regional neighbors |
| Early Jurassic | *Dilophosaurus* and age-compatible regional taxa |

These are research leads. Confirm binomials, locality, formation, age overlap and any ecological connection independently. Some require additional sourced snapshots or regions. Never force an animal onto the nearest available map.

Run a small staged batch before scaling. Compare first-pass quality, revisions, unsupported claims, time, quota use and editorial effort per publishable species. Verify that updates preserve existing curated fields. Include a sparse-evidence case. Check whether stories, imagery, fossil coverage and navigation remain useful as the catalog grows.

## Proposed Phase 9 • Make evolution explorable

Prototype one interaction around a question visitors already ask. Candidates include growth-stage comparisons, anatomical differences across relatives, fossil completeness overlays, evolutionary trees with uncertain branches, ecological connections and competing scientific interpretations. Extend the timeline with compatible published reconstructions when a collection warrants it.

A useful first test would let a visitor compare skull features across growth stages and inspect which specimens underpin each inference. Evaluate whether the interaction improves understanding on a phone before generalizing it.

## Proposed Phase 10 • Keep the science current

Start small as soon as updates become useful. An interchangeable external monitor can surface a paper without repository access. The owner forwards the source, an agent investigates affected claims, and a separate verification pass checks proposed changes. Prepare a reviewable update with sources, uncertainty, EN/ES changes and rationale. Record why a paper warrants no change when that is the result.

Later, consider recurring literature checks, stale citation and missing media detection, revision history and periodic model comparisons. A dashboard becomes useful only if the manual review queue becomes burdensome.

## Proposed Phase 11 • Prepare a wider public release

Evofera is already [deployed](https://evofera.vercel.app/). Assess what exists before scheduling work. Review branding, favicon, optional custom domain, search indexing, language-aware sharing previews, load time, cross-browser behavior, accessibility, attribution, methodology and a correction channel. Consider privacy-conscious analytics only if they answer a concrete product question.

Physical-device tests and visitor feedback can begin in Phase 7. Ongoing scientific maintenance can run alongside expansion.

**Longer-term options.** A 3D globe, scientifically grounded 3D animals, animated continental transitions, virtual exhibits, self-hosted map tiles, additional languages and broader prehistoric life remain optional. Keep dinosaurs and the 2D experience central for now. Avoid implying continuous geological precision between discrete reconstructions.

## Working with the owner and the pipeline

- **Work directly in the repository.** The owner directs product priorities and evaluates the experience. Agents handle engineering and source-backed investigation. Bring consequential tradeoffs, unresolved scientific or rights questions, and budget decisions to the owner in plain language with a recommendation.
- **Match planning to uncertainty.** For a known issue, verify it against current code or content, fix it within the authorized scope and add regression coverage. For a new phase, agree on scope, review points and expected cost first. Distinguish findings you independently confirmed from prior reports and hypotheses.
- **Keep reviews independent.** Use separate evidence retrieval and fresh verification context. Challenge weak claims even when the draft reads well. Preserve relevant caveats and report what was actually checked. Keep changes reviewable and separate staging from publication.
- **Respect explicit budgets.** Prefer existing subscription-backed tooling when practical. The [configured defaults](../scripts/research/config/defaults.ts) are engineering settings. Obtain the applicable live-call allowance for the task. Count retries, follow-ups and semantic checks. Stop at the agreed boundary even after fixing a bug. Prior allowances have expired. A single call can exceed a pre-call token estimate.
- **Use the measured baseline.** Phase 6 selected Astra Medium for research and independent verification, Luna Medium for Spanish, and Codex as the runner. The four-way comparison used one frozen *Ankylosaurus* dossier. Revisit defaults with matched inputs across varied taxa if quality or cost warrants it. Shared model blind spots remain possible. Cross-provider access is optional.
- **Measure useful output.** Compare supported claims, unnecessary downgrades, corrections, readability, time and observed quota consumption. Separate cached and uncached tokens. Raw totals alone cannot predict subscription usage.
- **Reuse evidence carefully.** Resume compatible checkpoints. Reverify changed claims and invalidate stale outputs through the normal workflow. Preserve rejected translations for inspection. A fluent paraphrase may preserve uncertainty even when a keyword check misses it. Protect numbers, names, identifiers and evidence levels.
- **End each handoff with the delta.** State what changed, what was verified, what remains uncertain, live calls consumed, whether content was staged or published, and the next decision. Keep private paths, credentials and raw run logs out of tracked documentation.
