# Evofera · First Flight

A three-toed track points north inside an open compass ring. A bird in flight occupies the space inside the track, connecting dinosaurs with their living descendants.

## Choose artwork

Open `proof.html` in the extracted kit to compare the lockups, marks and favicons at actual sizes. The folder name describes the intended background for dark and light treatments.

| Folder | Use | Symbol / lettering |
| --- | --- | --- |
| dark | Forest #113536 or header #0D3030 | Brass #D2B27B / paper #F5F1E9 |
| light | Warm paper #F5F1E9 | Forest #113536 |
| black | Single-ink printing on light stock | Black |
| white | Reversed artwork on dark backgrounds | White |

Use the transparent SVG for scaling or the PNG nearest to or above the required pixel width. For a 16 or 32 pixel tab icon, use the matching favicon PNG. These sizes separate the compass arcs from the toes and increase edge contrast. At 16 px the toe also snaps to the pixel grid. The SVG and the 48 and 180 px PNGs keep the original geometry.

## Composition

- Prefer the full lockup at 120 CSS px wide or larger. Use the standalone mark from 24 px and the backed favicon from 16 px.
- Keep a quarter of the mark width clear on all sides of standalone artwork. In the site header, keep the existing 8 px gap between symbol and name.
- The site uses live Cormorant Garamond SemiBold at −0.025 em tracking. The kit includes outlined lettering for use without installed fonts.
- Keep the center toe upright. Avoid stretching, adding shadows, filling in the bird or placing transparent artwork over busy imagery.

## Website and README

Use `<EvoferaLogo locale={locale} background="dark" />` from `@/components/ui/EvoferaLogo` on dark surfaces. Choose `background="light"` for paper. Add `variant="mark"` to show only the symbol. Wrap the component in a link when it provides navigation.

The README uses the kit’s outlined logo for each color scheme. Its fallback is the forest version on a light background.

## Maintenance

Edit the symbol paths in `public/first-flight.svg` on the 64-unit canvas. The separate `src/brand/wordmark.svg` contains only the lettering. Keep both source drawings as paths with inherited color. Update the outlined letters if the site typography changes.

Keep the four closed contours in order (left arc, right arc, footprint, bird). The small-size adjustments in `scripts/generate-brand-assets.mjs` use those contours. Review the favicon row of the proof sheet at actual size after changing the master.

Run `npm run brand:generate` to refresh the README logos in `docs/brand/`, the light-background mark, the favicon and the local kit. Commit the SVG changes. CI runs `npm run brand:check` to detect stale artwork. Both development and production builds generate the PNGs. The production build also regenerates the untracked ZIP at `/evofera-brand.zip`.
