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

Use the transparent SVG for scaling or the PNG nearest to or above the required pixel width. Use the square favicon files for browser tabs and shortcuts.

## Composition

- Prefer the full lockup at 120 CSS px wide or larger. Use the standalone mark from 24 px and the backed favicon from 16 px.
- Keep a quarter of the mark width clear on all sides of standalone artwork. In the site header, keep the existing 8 px gap between symbol and name.
- The site uses live Cormorant Garamond SemiBold at −0.025 em tracking. The kit includes outlined lettering for use without installed fonts.
- Keep the center toe upright. Avoid stretching, adding shadows, filling in the bird or placing transparent artwork over busy imagery.

## Maintenance

Edit the symbol paths in `public/first-flight.svg` on the 64-unit canvas. The separate `src/brand/wordmark.svg` contains only the lettering. Keep both source drawings as paths with inherited color. Update the outlined letters if the site typography changes.

Run `npm run brand:generate` to refresh the tracked favicon and local kit. Commit the SVG changes. CI runs `npm run brand:check` to detect stale favicon geometry. Review the proof sheet for legibility and compare lettering with the live header. The production build regenerates the untracked ZIP at `/evofera-brand.zip`.
