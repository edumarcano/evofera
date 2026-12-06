# Evofera

Interactive prehistoric-Earth and dinosaur evolution atlas built with Next.js (App Router, static export), TypeScript, Tailwind CSS v4, and OpenLayers + `proj4` (`EPSG:8857` Equal Earth).

## Key Documentation

| Document | Purpose |
| :--- | :--- |
| [docs/evofera/Evofera_Experience_Design_Blueprint_v1.md](docs/evofera/Evofera_Experience_Design_Blueprint_v1.md) | Canonical experience design blueprint and UX principles |
| [docs/architecture.md](docs/architecture.md) | Technical architecture, scientific provenance rules, Phase 0A status, limitations, and roadmap |
| [AGENTS.md](AGENTS.md) | Agent instructions, Remora standards routing, and repository commands |

## Local Development

```powershell
npm install
npm run dev
```

Build the static export (`out/`) and preview locally:

```powershell
npm run typecheck
npm run build
python -m http.server 3000 -d out
```

Verify the Remora engineering harness:

```powershell
python .remora/helpers/install.py --check --target .
```
