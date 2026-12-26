# Evofera credits and licenses

These notices apply to the materials listed here. No single license covers the entire repository.

## Ancient Earth

Evofera uses two [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) datasets for the 230, 150 and 70 million year maps.

- Christopher R. Scotese and Nicky M. Wright, [PALEOMAP Paleodigital Elevation Models](https://doi.org/10.5281/zenodo.5460860). Evofera reprojected the elevation grids to Equal Earth, colored the relief and rendered WebP tiles.
- Ádám T. Kocsis and Christopher R. Scotese, [PaleoCoastlines v7](https://doi.org/10.5281/zenodo.4017820). Evofera converted selected coastlines and continental margins into map overlays.

The [map builder](scripts/paleomap/build_paleomap.py) records the transformations. The [70 Ma source notes](src/content/paleomap/maastrichtian.ts) also credit [Paleobiology Database](https://paleobiodb.org/) contributors for occurrence data used to check the reconstruction.

## Species illustrations

Evofera uses a mix of provisional AI-generated scenes and open-licensed paleoart.

### Provisional AI-generated scenes

The seven WebP scenes listed below in [public/media/species](public/media/species) were generated with Nano Banana using anatomical references. They depict the animals in imagined settings. Details such as color, vegetation and posture are interpretations.

Evofera offers its contributions to these scenes under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) to the extent it holds rights in them. Credit Evofera and the applicable artists below, link the license and identify any changes. The sources retain their own terms.

| Scene | Credited reference |
| --- | --- |
| *Tyrannosaurus rex* | Connor Ashbridge, [Black Beauty reconstruction](https://commons.wikimedia.org/wiki/File:Life_reconstruction_of_Tyrannosaurus_rex_specimen_TMP_1981.006.0001_%28%22Black_Beauty%22%29.png), CC BY 4.0 |
| *Triceratops horridus* | TotalDino, [Triceratops restoration](https://commons.wikimedia.org/wiki/File:Triceratops_TD.png), CC BY 4.0 |
| *Edmontosaurus annectens* | Connor Ashbridge, [Edmontosaurus reconstruction](https://commons.wikimedia.org/wiki/File:Edmontosaurus_annectens.png), CC BY 4.0 |
| *Allosaurus fragilis* | [Chure and Loewen, 2020](https://doi.org/10.7717/peerj.7803) |
| *Stegosaurus stenops* | [Maidment et al., 2015](https://doi.org/10.1371/journal.pone.0138352) |
| *Herrerasaurus ischigualastensis* | [Sereno and Novas, 1992](https://doi.org/10.1126/science.258.5085.1137) |
| *Eoraptor lunensis* | [Sereno et al., 1993](https://doi.org/10.1038/361064a0) |

The papers are anatomical references. The scene license does not extend to their text or figures. See the [Western North America](src/content/media/wna-media.ts) and [Triassic and Jurassic](src/content/media/multi-epoch-media.ts) records for evidence and limitations.

### Open-licensed paleoart (CC BY-SA 3.0)

- [*Ankylosaurus magniventris*](public/media/species/ankylosaurus-magniventris.webp): Emily Willoughby (original uploader account *Ferahgo the Assassin*), revised by FunkMonk. Source: [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ankylosaurus_magniventris_reconstruction.png). License: [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Modification: converted locally from PNG (`1600×724`) to WebP (`quality=86, method=6`) without resizing. Under ShareAlike, this adapted image asset remains licensed under CC BY-SA 3.0; that obligation applies to the image file itself, not the separate Evofera application codebase.

The six [design mockups](docs/evofera/README.md) are separate generated concepts for interface design. Their maps, animals and labels are unverified. The scene licenses above do not cover them.

## Silhouettes

Four silhouettes come from PhyloPic under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- [*Tyrannosaurus rex*](https://www.phylopic.org/images/ccb9b896-20b5-4e0b-8979-001742a884c5) by Richard Rich
- [*Triceratops horridus*](https://www.phylopic.org/images/740d02b9-d790-4931-ab2b-b3bc13a88a1b) by Marie Aimée ALLARD
- [*Edmontosaurus annectens*](https://www.phylopic.org/images/b077bbf7-1d16-4ce2-a54d-05d9aeb37543) by artrociraptor
- [*Ankylosaurus magniventris*](https://www.phylopic.org/images/27b3da7c-e651-485a-97cd-b3bf8eebcd26) by Marie Aimée ALLARD

## Modern maps

The Fossil Record uses [OpenFreeMap](https://openfreemap.org/), [OpenMapTiles](https://openmaptiles.org/) and data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The geology overlay credits [Macrostrat](https://macrostrat.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app requests these layers at runtime.

## Software and fonts

- The [MapLibre GL JS worker](public/workers/maplibre-gl-worker.js) comes from version 6.21.0 with the source map reference removed. Its [BSD license and bundled notices](public/workers/maplibre-gl-LICENSE.txt) ship alongside the worker.
- The static build includes Cormorant Garamond and Plus Jakarta Sans. See the [SIL Open Font License notices](public/font-licenses.txt).
- The Remora files under `.agents/skills/` and `.remora/` come from the [pinned installation](.remora/installation.json). See the [Remora MIT license](docs/remora-LICENSE.txt).
