<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/evofera-dark.svg">
    <img src="docs/brand/evofera-light.svg" width="270" alt="Evofera">
  </picture>
</h1>

What would North America have looked like when an inland sea divided it in two? Where would you look for traces of that world today?

I started Evofera for the fun of exploring questions like these. I'm fascinated by dinosaurs and evolution, and I wanted a way to follow a species from the landscape it inhabited to the fossils we can study today.

**[Explore Evofera](https://evofera.vercel.app/)** · [Explorar en español](https://evofera.vercel.app/?locale=es)

![Ancient Earth showing the continents and coastlines reconstructed for 70 million years ago](docs/screenshots/ancient-earth.jpg)

## A trip through the atlas

1. Compare Earth at **230, 150 and 70 million years ago**. Look for the sea that separated western and eastern North America on the youngest map.
2. Open **Western North America** and follow the story of *Tyrannosaurus rex*. See how its teeth and skull changed as it grew.
3. Visit the **[Fossil Record](https://evofera.vercel.app/fossil-record)** to explore museum specimens. Where the evidence supports a location, the modern map shows a reference area such as a county or geological formation.

<p>
  <img src="docs/screenshots/collection.jpg" width="42%" alt="Western North America exhibition with an AI-generated scene of Tyrannosaurus rex on a floodplain">
  <img src="docs/screenshots/species-story.jpg" width="42%" alt="Tyrannosaurus rex story showing the original paleoart by Steveoc 86">
</p>

## Evidence and interpretation

Each map is a model of a particular time. A species may have lived millions of years before or after the map used to introduce its region. Check the age range on its story and open the evidence notes for sources and uncertainties.

I use AI agents to develop Evofera and help research its content. The [Phase 6 scientific audit](docs/evaluations/phase-6-scientific-audit-report.md) covers the initial species records.

In [Species](https://evofera.vercel.app/species), switch from **Habitat** to **Original paleoart** to see the drawings behind the AI adaptations. The directory remembers your artwork and layout choices separately.

![Species grid with labeled AI habitat scenes and controls for original paleoart and list view](docs/screenshots/species.jpg)

Open a story and select **View original** to compare the scene with its source. Colors and settings are imagined, and anatomy may have shifted. Comparisons and the fossil collection show the original drawings. See the [illustration credits](THIRD_PARTY_NOTICES.md#species-illustrations) for artists, sources and licenses.

## Building Evofera

Evofera is a static Next.js and TypeScript site. OpenLayers and proj4 display ancient Earth in the Equal Earth projection. MapLibre GL JS powers the modern fossil map. The generated paleomap tiles are included in the repository.

### Documentation

| Document | Purpose |
| :--- | :--- |
| [docs/evofera/Evofera_Experience_Design_Blueprint_v1.md](docs/evofera/Evofera_Experience_Design_Blueprint_v1.md) | Canonical experience design blueprint and UX principles |
| [Atlas design guidelines](docs/evofera/atlas-design-guidelines.md) | Screen composition, navigation and visual review |
| [docs/architecture.md](docs/architecture.md) | Technical architecture, scientific provenance rules, phase status, limitations, and next milestones |
| [Roadmap](docs/roadmap.md) | Follow-up checks and proposed catalogue expansion |
| [Illustration workflow](docs/illustrations.md) | Source artwork, habitat scenes, attribution and size comparisons |
| [AGENTS.md](AGENTS.md) | Agent instructions, Remora standards routing, and repository commands |

### Local development

Use Node.js 24 and npm. From the repository root, run

```powershell
npm ci
npm run dev
```

To check the project and preview the static export, run the following commands. Install Chromium once for Playwright if needed with `npx playwright install chromium`.

```powershell
npm run research:artwork
npm run typecheck
npm run test:unit
npm run build
npm run test:e2e
node scripts/serve-out.mjs
```

Open [localhost:4173](http://127.0.0.1:4173/) for the static preview. See [AGENTS.md](AGENTS.md) for Windows build flags and paleomap generation.

Verify the Remora engineering harness:

```powershell
python .remora/helpers/install.py --check --target .
```

## Reuse and contributions

Evofera is a personal project. I'm currently keeping development closed to outside contributions.

I reserve the rights I hold in the original code and documentation. Individual assets, datasets and bundled software have their own terms. See [credits and licenses](THIRD_PARTY_NOTICES.md).
