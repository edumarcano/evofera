# Evofera

Interactive prehistoric-Earth and dinosaur evolution atlas built with Next.js (App Router, static export), TypeScript, Tailwind CSS v4, OpenLayers + `proj4` (`EPSG:8857` Equal Earth), and MapLibre GL JS (Fossil Record explorer).

## Key Documentation

| Document | Purpose |
| :--- | :--- |
| [docs/evofera/Evofera_Experience_Design_Blueprint_v1.md](docs/evofera/Evofera_Experience_Design_Blueprint_v1.md) | Canonical experience design blueprint and UX principles |
| [docs/architecture.md](docs/architecture.md) | Technical architecture, scientific provenance rules, Phases 0A–4 status, limitations, and next milestones |
| [AGENTS.md](AGENTS.md) | Agent instructions, Remora standards routing, and repository commands |

## Local Development

```powershell
npm install
npm run dev
```

Build the static export (`out/`) and preview locally:

```powershell
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
python -m http.server 3000 -d out
```

See [AGENTS.md](AGENTS.md) for Windows memory-bounded build flags and paleomap asset generation commands.

Verify the Remora engineering harness:

```powershell
python .remora/helpers/install.py --check --target .
```
