# Evofera roadmap and agent handoff

**Phase 7 closeout.** The redesigned atlas, paired illustrations, human-scale profiles and artwork workflow are on `main`. The next proposed milestone is [a supervised species expansion trial](#proposed-phase-8-grow-by-ecosystem).

[Architecture](architecture.md) records approved scope. The remaining priorities and later phases below are proposals. This handoff grants no approval to run live workers, publish content, merge changes or start a new phase.

## Start here in a fresh session

- Read [AGENTS.md](../AGENTS.md) for operating rules and document ownership. Check the current branch, merged work, and [open issues](https://github.com/edumarcano/evofera/issues) before relying on this snapshot.
- Use the [experience blueprint](evofera/Evofera_Experience_Design_Blueprint_v1.md) for visitor goals and [architecture](architecture.md) for approved scope, current behavior, and technical decisions. Mockups illustrate atmosphere and layout, not verified scientific labels or map geometry.
- Consult the [Phase 6 report](evaluations/phase-6-scientific-audit-report.md) for audit decisions, model comparisons, and pipeline limitations. Check the [validated registry](../src/content/registry.ts), [published bundle list](../src/content/bundles/index.ts), and per-species evidence for what actually shipped.
- When a proposal becomes an approved milestone, record the decision and rationale in [architecture.md](architecture.md) and track execution in issues or PRs. Keep this file focused on priorities and reasoning so work can continue directly without retrieving past chat transcripts or local planning artifacts.

## What drives the product

Evofera grew out of a lifelong fascination with dinosaurs and evolution. The personal bar is whether it is fun to explore and worth showing to someone else. For a newcomer, success means discovering something memorable in roughly five minutes, with deeper evidence available on demand.

**Make the animal the reason to keep exploring.** An earlier attempt felt like reading a scientific paper. Start with an intriguing question, show why it matters, and make the fossil or research behind it easy to inspect. A visitor who stops after the short story should still learn something worthwhile.

- **Use evolution as a throughline.** Explain distinctive traits through growth, lineage, or environment. Separate plausible pressures from demonstrated causes instead of inventing battles, survival odds, or simple adaptive explanations for every trait.
- **Treat sparse evidence as a story.** For a fragmentary animal such as *Metriacanthosaurus*, show which bones survive, what comparisons suggest, and what remains unknown. A shorter, honest profile is a valid result.
- **Keep the two maps distinct.** Ancient Earth invites exploration through broad regions; Fossil Record maps documented finds on modern geography at the precision the evidence supports. Sharing a map snapshot does not establish coexistence.
- **Design for touch independently.** A phone visitor deserves the same sense of discovery and a reliable return path. Preserve the selected time, region, and language across views.
- **Judge images on two independent grounds.** Check permission and attribution separately from anatomy and scientific confidence. Prefer well-supported, usable artwork, and disclose reconstruction and speculation including coloration. Reserve simple SVGs for diagrams and UI elements; detailed reconstructions need references and review regardless of production method.

## Phase 7 baseline

Three snapshots (230, 150, and 70 Ma) connect the Ischigualasto Basin, Morrison Basin, and Western North America to eight bilingual species stories and fourteen specimens. The seven original species were audited and *Ankylosaurus magniventris* was published. [Issue #13](https://github.com/edumarcano/evofera/issues/13) is closed; [Issue #34](https://github.com/edumarcano/evofera/issues/34) closed with the metadata localization in PR #40.

All eight species use unified JSON bundles on a single publication path so future corrections and new additions share the same workflow. Revisions must preserve local media, credits, translations, specimen IDs, locality precision, region order, and ecological links without reviving a second legacy path.

At the Phase 6 audit, all eight bundles received `pass_with_caveats` with zero blocking issues. Automated checks expose inconsistencies, but they do not establish professional peer review, confirm inaccessible sources, or certify the anatomy of an unseen illustration.

## Follow-up checks

### Visitor walkthrough

Use *Tyrannosaurus rex*, the original benchmark favorite. Start at 70 Ma, open Western North America, follow the growth and bite stories, inspect a cited fossil, and return to the map. Try a related species such as *Triceratops*, repeat in Spanish and on a phone, then compare the journey with *Ankylosaurus* and a shorter Triassic story.

- Record where a first-time visitor hesitates, loses context, hits untranslated text, or mistakes a reconstruction for a discovery.
- Ask what stands out after five minutes and what invites the next click.
- Keep real visitor feedback separate from agent observations. Deliver a short ranked list with reproduction steps, screenshots where useful, and a suggested fix per confirmed issue.

### Devices, deployment and imagery

The merged Phase 7 work reconciled the initial caveats, including Sophie's county centroid and nickname citation, and extended the museum-folio layout and animal-first revisions to all eight stories. Preserve the original audit reports when checking new findings against the published bundles.

1. Test physical iOS Safari and Android Chrome for pinch zoom, sheet scrolling, rotation, search keyboards, safe areas and back gestures. Record device and browser versions. Check focus, announcements and return navigation with assistive technology.
2. When a hosted preview is available, refresh directory, comparison, section and Spanish fossil links directly. Repeat the local AMNH 5895 map check with OpenFreeMap and Macrostrat and check each layer's failure state.
3. All eight current species have paired artwork and silhouettes. Follow the [illustration workflow](illustrations.md) for future species and corrections. Track remaining anatomical uncertainties separately from artwork permissions.

## Proposed Phase 8: Grow by ecosystem

Expand existing collections first so connected species give visitors reasons to move between animals. Planning examples are **15–20 species** for an initial production trial, **30–50** as a later diversity target, and **100+** only if quality and maintenance hold up. None of these are fixed publication quotas.

| Candidate area | Leads to investigate |
| :--- | :--- |
| Western North America | *Pachycephalosaurus*, *Thescelosaurus* |
| Morrison Basin | *Diplodocus*, *Apatosaurus*, *Ceratosaurus*, *Camarasaurus* |
| Mongolia | *Velociraptor*, *Protoceratops* |
| Early Cretaceous China | *Microraptor*, *Yutyrannus* |
| North Africa | *Spinosaurus*, *Carcharodontosaurus* |
| Patagonia | *Carnotaurus* and independently dated regional neighbors |
| Early Jurassic | *Dilophosaurus* and age-compatible regional taxa |

These are research leads only. Confirm binomials, locality, formation, age overlap, and ecological links independently; some require additional sourced snapshots or regions. Never force a taxon onto the nearest available map.

Stage one species through research, verification, localization and [artwork review](illustrations.md) before trying a small batch. Check story sections, comparison, specimen links, source credits and size references in both languages. Measure first-pass quality, revisions, unsupported claims, time, quota use, and editorial effort per publishable species. Include a sparse-evidence case, confirm curated fields stay preserved on updates, and check whether navigation, imagery, and fossil coverage stay coherent as the catalog grows.

## Proposed Phase 9: Make evolution explorable

Prototype one interaction around a question visitors already ask. Candidates include growth-stage comparisons, anatomical differences across relatives, fossil completeness overlays, evolutionary trees with uncertain branches, ecological connections, and competing scientific interpretations. Extend the timeline with compatible published reconstructions when a collection warrants it.

A strong first test would let a visitor compare skull features across growth stages and inspect which specimens underpin each inference. Validate whether the interaction improves understanding on a phone before generalizing it.

## Proposed Phase 10: Keep the science current

Start light as soon as updates become useful. An interchangeable external monitor can surface a paper without repository access; once forwarded, an agent investigates affected claims and a separate verification pass checks proposed changes. Prepare a reviewable update with sources, uncertainty, EN/ES edits, and rationale, or document why a paper warrants no change.

Later options include recurring literature checks, stale citation and missing media detection, revision history, and periodic model comparisons. A dashboard only makes sense if the manual review queue becomes burdensome.

## Proposed Phase 11: Prepare a wider public release

Evofera is already [deployed](https://evofera.vercel.app/). Assess what exists before scheduling new work.

- Check the [First Flight identity](brand.md) at small sizes across browsers. Consider a custom domain, search indexing and language-aware sharing previews.
- Check load time, cross-browser behavior, accessibility, attribution, methodology, and a correction channel.
- Add privacy-conscious analytics only if they answer a concrete product question.
- Continue device checks and visitor feedback as the atlas grows. Scientific maintenance can run alongside expansion.

**Longer-term options.** A 3D globe, scientifically grounded 3D animals, animated continental transitions, virtual exhibits, self-hosted map tiles, additional languages, and broader prehistoric life remain optional. Keep dinosaurs and the 2D experience central for now, and avoid implying continuous geological precision between discrete reconstructions.

## Collaboration and pipeline preferences

General operating rules, scientific integrity guardrails, and architecture ownership live in [AGENTS.md](../AGENTS.md) and [architecture.md](architecture.md). The preferences below capture handoff-specific expectations from planning:

- **Decision framing:** Present consequential tradeoffs, unresolved scientific or rights questions, and budget choices in plain language with a clear recommendation.
- **Explicit live-call budgets:** Prefer subscription-backed tooling where practical. Treat [defaults.ts](../scripts/research/config/defaults.ts) as engineering settings, not spending authorization. Obtain an explicit live-call allowance for each task (counting retries, follow-ups, and semantic checks), stop at the agreed boundary even after fixing a bug, and remember prior allowances expire and a single call can exceed a pre-call estimate.
- **Measured model baseline:** Phase 6 selected `gpt-6.3-astra` (`medium`) for research and verification, `gpt-6-luna` (`medium`) for Spanish, and `codex` as the runner from one frozen *Ankylosaurus* dossier. Revisit defaults with matched inputs across varied taxa if quality or cost shifts; watch for shared-model blind spots.
- **Useful-output metrics:** Track supported claims, unnecessary downgrades, corrections, readability, time, and observed quota use. Separate cached and uncached tokens; raw totals alone do not predict subscription usage.
- **Evidence reuse:** Resume compatible checkpoints, preserve rejected translations for inspection, and protect numbers, names, identifiers, and evidence levels. A fluent paraphrase can preserve uncertainty even when a keyword check misses it.
- **Delta handoffs:** End each session with what changed, what was verified, remaining uncertainty, live calls consumed, whether content was staged or published, and the next decision.
