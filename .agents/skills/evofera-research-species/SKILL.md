---
name: evofera-research-species
description: Run the Phase 5B scientific research, verification, Spanish localization, and bundle integration pipeline for one or more dinosaur species via the Evofera research CLI.
---

# Research and Integrate Species

Use the repository-owned research CLI (`npm run research -- ...`) to ingest deterministic PBDB/literature/open-media sources, synthesize English-first drafts, run fresh-context verification, localize to Spanish, and stage or promote verified `SpeciesBundle` JSON files.

## Prerequisites and Health Check

Run the zero-LLM health check before starting a live run:

```bash
npm run research -- health --json
```

Confirm Node `>= 24`, `codex --version`, strict JSON schema export, `unpdf`, and `CONTENT_REGISTRY` integrity all report `"ok": true`.

## Workflow Commands

| Goal | Command |
| :--- | :--- |
| Add and stage one species | `npm run research -- add --binomial "Allosaurus fragilis" --snapshot late-jurassic-150ma --region morrison-basin --stage-only` |
| Add and promote live | `npm run research -- add --binomial "Allosaurus fragilis" --snapshot late-jurassic-150ma --region morrison-basin --promote` |
| Batch add from manifest | `npm run research -- batch --manifest path/to/manifest.json --concurrency 2 --stage-only` |
| Inspect run progress | `npm run research -- status --run <runId> --json` |
| Resume after crash or failure | `npm run research -- resume --run <runId> --retry-failed [--extend-calls 5 --extend-tokens 50000]` |
| Promote a staged run live | `npm run research -- integrate --run <runId> --verify-build` |

## Guardrails

- After staging, hand off the bundle and seed dossier to [evofera-prepare-illustrations](../evofera-prepare-illustrations/SKILL.md). Review the exact source files and rights before publishing any candidate. Run `npm run research:artwork -- tmp/pipeline-runs/<runId>/staged/<slug>/bundle.json` to identify missing review work. Leave optional artwork absent when no suitable candidate exists.
- Keep published local heroes, source credits and silhouettes intact during scientific refreshes. Live integration rejects replacements even with `--allow-update`. Use the separate artwork workflow for intentional changes and regenerate the research revision against the updated bundle.

- Keep `concurrency <= 2` (`DEFAULT_MAX_CONCURRENCY = 2`) and respect budget caps (`--max-calls`, `--max-tokens`, `--max-revisions`). For `blocked_budget_exhausted`, obtain authorization before using `resume --retry-failed` with `--extend-calls` or `--extend-tokens` above recorded usage. For `blocked_rate_limit`, wait for provider availability before retrying.
- Prefer `--stage-only` first so candidate bundles and evidence land under `tmp/pipeline-runs/<runId>/staged/<slug>/` for review before live promotion. Per-revision artifacts are preserved immutably under `tmp/pipeline-runs/<runId>/artifacts/<slug>/revisions/rev-<n>/`.
- Use `--strict-no-caveats` when `pass_with_caveats` is unacceptable and only `"pass"` should promote.
- Use `--allow-update` only when intentionally replacing an existing bundle under `src/content/bundles/<slug>.json`.
- Live promotion acquires `src/content/bundles/.integrate.lock`, validates digests and `buildContentRegistry`, writes `src/content/bundles/<slug>.json` + `src/content/bundles/index.ts`, and writes sanitized evidence under `research/evidence/<slug>/`.

## Post-Promotion Verification on Windows

On memory-constrained Windows hosts, run TypeScript, unit tests, and the static export build with bounded memory:

```powershell
$env:NODE_OPTIONS="--max-old-space-size=512"
$env:RAYON_NUM_THREADS="1"
node --max-old-space-size=512 ./node_modules/typescript/bin/tsc --noEmit
npm run test:unit
npm run build
```
