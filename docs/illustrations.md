# Preparing a species illustration

1. **Check the source.** Inspect the artwork and its revision history. Record the artist, contributors, source links, license and changes in the [credits](../THIRD_PARTY_NOTICES.md#species-illustrations). Check published artist preferences before uploading a reference to an image model. Respect explicit objections. Rely on clear permissions without unsolicited outreach. Flag uncertain uses for owner review before publication.
2. **Plan the habitat.** Match the [species bundle](../src/content/bundles) to its formation and [regional account](../src/content/paleomap). Choose a supported landscape feature. Vary the light, weather and composition without implying a precise fossil site or undocumented interaction.
3. **Paint and compare.** Use one licensed anatomical reference and the [painted Stegosaurus](../public/media/species/stegosaurus-stenops.webp) for brushwork and finish. Paint the animal and landscape together. Compare silhouette, pose, proportions, limbs and diagnostic features with the source. Save the prompt, references and changes. Include the Stegosaurus credit chain whenever that painting guides another work.
4. **Review independently.** Check the animal and setting separately against scientific evidence. A faithful repaint can inherit errors or introduce new ones. Record uncertainty in `scientificEvaluation` separately from `legalRights`. Escalate unresolved scientific questions to the owner.
5. **Present both images.** Pair the scene in `public/media/species/` with the source WebP in `public/media/originals/` using the same species slug. Follow the [atlas guidelines](evofera/atlas-design-guidelines.md) for placement. Check both languages and the full animal at phone width. Keep AI disclosure, artist credit, changes and license links easy to find on the story page.

For a correction or removal request, [open an issue](https://github.com/edumarcano/evofera/issues/new) identifying the image and concern. Pause disputed artwork during review and check any adaptations that used it as a reference.

## Publishing and refreshing artwork

Use [evofera-prepare-illustrations](../.agents/skills/evofera-prepare-illustrations/SKILL.md) after [species research](../.agents/skills/evofera-research-species/SKILL.md). The research CLI discovers candidates. Selection, reference uploads, generation, anatomical review and publication remain supervised. A species can have a story without a suitable illustration, or a silhouette without a defensible size estimate.

1. Review the staged `seed-dossier.json` and run `npm run research:artwork -- tmp/pipeline-runs/<runId>/staged/<slug>/bundle.json`. An unclassified candidate needs review. Reject unsuitable candidates in the draft revision and repeat verification and localization. Do not patch verified run artifacts or recompute a scientific verification digest by hand.
2. For approved artwork, make a focused repository change to the species bundle and files. Use `summary.heroMediaId` for the scene, `paleoartSource` for its source and `summary.silhouetteMediaId` for the profile. Give the original and adaptation distinct files, licenses and credits. Keep the source record URL in the adaptation’s `legalRights.sourceUrl`. Attribute prior versions and, when used, the Stegosaurus style source. Include bilingual alt text, attribution, evidence, scene captions and change notes. Record the origin in [media-origin.ts](../src/content/media-origin.ts) and update the notices. Check the credit links in both languages.
3. Put approved vectors in `public/media/silhouettes/<slug>.svg`. Only add a scale entry after the review below. Hash the reviewed SVG as UTF-8 with CRLF converted to LF using SHA-256. The artwork check reports the new hash when an existing calibration no longer matches. Recheck the reference, pose and ground contact before accepting a new hash. Remove unsupported calibrations.
4. Recompute `localizedBundleDigest` with the full object via [computeLocalizedBundleDigest](../scripts/research/integrate/promoter.ts). Compare specimens, sources and localities with the previous version before renewing any [location review](../src/content/specimen-presentation.ts) tied to that digest. A changed locality needs its own review.
5. Run `npm run research:artwork` for published bundles, then `npm run typecheck`, `npm run test:unit`, `npm run build` and `npm run test:e2e`. Inspect the map invitation, story, original toggle, grid and list, exhibition, comparisons, source drawer and About on desktop and mobile. Include Spanish, long names, absent art and the smallest animal next to the person.

Live scientific updates preserve the identity of existing local primary artwork, including the original source chain. A blocked refresh can still be staged for inspection. Review intentional replacements in a separate repository change, then restart the scientific refresh from the new version. Offline checks cannot determine whether a license applies, a depiction is accurate or a creator approves of an adaptation.

## Comparing size

[SpeciesScale](../src/components/story/SpeciesScale.tsx) shows a person 1.7 m tall beside the selected profiles. Both rows use the same grid. Overlay aligns the frontmost points and the ground under the feet. The horizontal span includes projecting horns and reflects the pose of the reference drawing. A curved tail can make that span shorter than the reconstructed body length. Height and soft tissue remain illustrative.

The [scale records](../src/content/species-scale.ts) use Scott Hartman’s lateral skeletal drawings as measurement references. The displayed art comes from the [credited profiles](../THIRD_PARTY_NOTICES.md#silhouettes). At a reference width of 1,360 pixels, divide the horizontal extent of the skeleton by the scale bar width and multiply by the distance on the bar. Round to the nearest tenth of a metre. Exclude labels, scale bars and additional views. The last column compares the height divided by the horizontal span for a visual check of posture. It cannot independently establish height.

| Reference | Skeleton span (px) | Bar (px) | Bar (m) | Profile / skeleton ratios |
| --- | ---: | ---: | ---: | --- |
| [Eoraptor](https://www.skeletaldrawing.com/sauropods-and-kin/eoraptor-lunensis/) | 1318 | 105 | 0.1 | 0.27 / 0.30 |
| [Herrerasaurus](https://www.skeletaldrawing.com/theropods/herrerasaurus-ischigualastensis/) | 1319 | 117 | 0.5 | 0.31 / 0.31 |
| [Tyrannosaurus](https://www.skeletaldrawing.com/theropods/tyrannosaurus-rex/sue/) | 1318 | 113 | 1 | 0.32 / 0.31 |
| [Triceratops](https://www.skeletaldrawing.com/ornithischians/triceratops-horridus/) | 1316 | 165 | 1 | 0.42 / 0.40 |
| [Edmontosaurus](https://www.skeletaldrawing.com/ornithischians/edmontosaurus-annectens/) | 1317 | 109 | 1 | 0.33 / 0.29 |
| [Ankylosaurus](https://www.skeletaldrawing.com/ornithischians/ankylosaurus-magniventris/) | 1319 | 203 | 1 | 0.29 / 0.26 |
| [Allosaurus](https://www.skeletaldrawing.com/theropods/allosaurus-fragilis/) | 1317 | 162 | 1 | 0.32 / 0.30 |
| [Stegosaurus](https://www.skeletaldrawing.com/ornithischians/stegosaurus-stenops/) | 1319 | 219 | 1 | 0.40 / 0.42 |

**Diplodocus** uses the lower neck and matching stride in [Taylor et al. (2025), fig. 13](https://svpow.com/papers-by-sv-powsketeers/taylor-et-al-2025-on-the-composition-on-the-carnegie-diplodocus/#attachment_23576), adapted from Hartman. The figure ends partway down the tail. Use the shared horizontal distance from snout to planted hind foot to scale the full silhouette. In the [4,113 px figure](https://svpow.com/wp-content/uploads/2025/05/figure-13-composition-of-the-carnegie-diplodocus-50percent.jpeg), the 1 m bar spans columns 3344–3617 (274 px). The snout starts at 51 and the planted hind foot spans 2495–2697 near ground level. In the 2,000 px profile the corresponding columns are 4 and 719–776.

Using the foot midpoint gives `1992 × (2596 − 51) / ((747.5 − 4) × 274) ≈ 24.89 m`. The planted forefoot (2125–2206 and 612–633) gives 24.85 m. Both round to **24.9 m**. The tail curve comes from the profile. This estimate describes that pose only and cannot establish the length of the museum mount.

For a replacement, review the pose and landmarks against the linked skeleton before retaining a span. Render the profile at 2,000 px wide with its aspect ratio preserved. Record the first and last visible columns, lowest grounded row (all zero-based, alpha at least 128/255) and canvas height. Check that the lowest mark is a supporting foot. Mirror right-facing profiles in the diagram. Omit uncalibrated entries. If a file fails to load, the diagram substitutes horizontal bars for both animals.

SUE’s [reported length](https://www.fieldmuseum.org/blog/how-well-do-you-know-sue) and the span of the side view measure different things. For Ankylosaurus, the quick fact cites Carpenter (2004). The diagram uses Hartman’s AMNH 5214 reconstruction, within the [later range estimated for that specimen](https://doi.org/10.1139/facets-2017-0063). The Stegosaurus reference is a [growing individual](https://doi.org/10.1371/journal.pone.0138352).
