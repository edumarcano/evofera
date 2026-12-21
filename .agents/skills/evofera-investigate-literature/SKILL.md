---
name: evofera-investigate-literature
description: Audit existing Evofera species against retrieved sources or evaluate whether a new scientific publication warrants updating published species content.
---

# Investigate Literature and Audit Existing Species

Use the `audit` and `investigate` subcommands of `npm run research -- ...` to verify existing `CONTENT_REGISTRY` species or assess the impact of a newly published paper before editing content.

## Prerequisites and Health Check

Run the zero-LLM health check before executing live verification or impact assessment:

```bash
npm run research -- health --json
```

## Workflow Commands

| Goal | Command |
| :--- | :--- |
| Audit one existing species (read-only) | `npm run research -- audit --species tyrannosaurus-rex` |
| Audit all registry species (read-only) | `npm run research -- audit --species all` |
| Audit and stage fixes for findings | `npm run research -- audit --species tyrannosaurus-rex --apply-fix` |
| Investigate a paper by URL | `npm run research -- investigate --url "https://example.org/paper" --species tyrannosaurus-rex` |
| Investigate a paper by DOI | `npm run research -- investigate --doi "10.1038/example"` |
| Investigate a local paper file | `npm run research -- investigate --file path/to/paper.txt` |
| Apply warranted paper update (staged) | `npm run research -- investigate --doi "10.1038/example" --species tyrannosaurus-rex --apply-update` |

## Audit Outputs and Promotion

- Both `audit` and `investigate` write structured reports to `research/audits/<runId>.json` and `research/audits/<runId>.md`.
- Without `--apply-fix` or `--apply-update`, workflows remain read-only with respect to `src/content/bundles/` and `research/evidence/`.
- When `investigate` determines `updateWarranted: false`, the run stops at `no_update_justified` without revising or localizing bundles.
- Review staged outputs under `tmp/pipeline-runs/<runId>/staged/<slug>/` before promoting live with `npm run research -- integrate --run <runId> --allow-update --verify-build`.

## Post-Update Verification on Windows

On memory-constrained Windows hosts, verify typechecking, unit tests, and static export with bounded memory:

```powershell
$env:NODE_OPTIONS="--max-old-space-size=512"
$env:RAYON_NUM_THREADS="1"
node --max-old-space-size=512 ./node_modules/typescript/bin/tsc --noEmit
npm run test:unit
npm run build
```
