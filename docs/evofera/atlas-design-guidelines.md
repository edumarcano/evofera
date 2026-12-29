# Evofera atlas design guidelines

Use these rules to extend the [experience blueprint](Evofera_Experience_Design_Blueprint_v1.md). [Architecture](../architecture.md) owns route behavior, scientific constraints and implementation status.

## Start with the visitor’s task

A visitor scanning possible destinations needs recognizable images and short labels. Someone reading a story needs a quiet surface and a clear way to keep reading. A screen can serve both needs. Choose the transition where the task changes.

| Task | Composition | Example |
| :--- | :--- | :--- |
| Explore a place | Keep controls, the region invitation and the open picker teal so the map stays prominent. Preserve the timeline and a visible part of the map. | Ancient Earth |
| Choose a region | Give each place a dated map crop, marker, name and current animals. Make the card open its exhibition. Give the map link a separate touch target. | Regions |
| Find an animal | Lead with artwork, the complete scientific name and age. Offer a compact list with the associated region. Both layouts use the same alphabetical order and destinations. | Species |
| Enter an exhibition | Establish the place with a map, fossil window, title and environmental description. Place Compare beside the collection heading on Warm Paper. | Regional exhibition |
| Read or compare | Keep prose, measurements and evidence legible on Warm Paper. Introduce the animal with a distinct illustrated teal panel. Let readers move one section at a time. | Species stories, comparisons and fossil records |

A teal feature panel should convey something through its imagery, such as the location of a river valley or an animal’s body plan. A title alone can sit on the surrounding surface. Avoid adding a coloured strip to every page or enclosing every paragraph in a card.

## Colour and typography

Use the [shared tokens](../../src/app/globals.css) for the abyss surround, forest teal panels, moss supporting text, Warm Paper and ink. Reserve brass and lighter gold for emphasis, dates, selection and directional cues. Use dark ink on a gold action. Pair colour with a label, icon or shape so the state is still clear without colour.

Use Cormorant Garamond for exhibit titles and animal names, and Plus Jakarta Sans for prose, controls and metadata. Make room for long binomials and Spanish labels. Wrap names, align dates across a grid row and allow the row to grow. Preserve readable text at larger sizes even when fewer animals fit on screen.

## Navigation and continuity

Keep global destinations in the site header. Use one non-sticky row on the teal surround directly beneath it for contextual navigation. [ReturnLink](../../src/components/layout/ReturnLink.tsx) derives the return from the actual visit.

| Intent | Placement and behavior |
| :--- | :--- |
| Return | Put the named caller first with a left arrow. Restore its state, including search results or the selected story section. A fresh shared link has no invented caller. |
| Open a related view | Use a descriptive destination. Place the map icon and dated Ancient Earth link at the right when relevant. Suppress duplicate destinations. Let the row wrap on phones. |
| Act on content | Keep Compare, evidence, topic controls and specimen filters with their subject. Place the grid/list switch by the directory heading and expose its selected state. |

Do not reserve an empty row on primary destinations. Keep global navigation usable independently of browser history. A layout preference belongs to the visitor and should not change a shared link. Keep the first visible animal in place when switching layouts where scroll limits permit.

## Images and scientific context

Use the region’s own reconstruction and projected marker. Label the reconstruction separately from the fossil interval. For example, Western North America uses a 70 Ma map and a roughly 68–66 Ma fossil window. A regional marker represents an area, never an inferred specimen locality.

Check each crop in both Species layouts. Keep heads and distinguishing anatomy visible, use the full image where needed and review [framing by asset](../../src/content/directory-framing.ts) when replacing art. Preserve the story link if the image fails. Show the reviewed [media origin](../../src/content/media-origin.ts) beside the artwork, including an explicit AI label where applicable. Keep attribution, source, licence and alterations accessible. Scientific confidence is assessed separately from licensing and origin.

## Review a change

| Check | What to inspect |
| :--- | :--- |
| Phone and desktop | Review at 360 × 740, 390 × 844, tablet and wide desktop sizes. Check landscape, English, Spanish and enlarged text. Look for obscured names, clipped markers, unintended horizontal scrolling and controls hidden behind the header. |
| Touch and keyboard | Provide 44 × 44 CSS px targets, clear focus and keyboard alternatives for gestures. Check reduced motion and focus on return. Make the full card and any secondary link independently operable. |
| Real journeys | Try Regions → exhibition → comparison → story, Species → list → story → fossil and Search → result → Back. Open a fresh deep link and repeat with storage unavailable. |
| New content | Review the longest name, missing artwork, a narrow crop and a short collection. Keep evidence and credits reachable. Check map dates and associations against the registry. |

Use the exported application for visual review. Record which devices were emulated and which were physically checked. Concept images are inspiration only.
