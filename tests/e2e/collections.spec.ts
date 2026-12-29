import { expect, test } from '@playwright/test';

const EXPECTED_SLUGS = ['tyrannosaurus-rex', 'triceratops-horridus', 'edmontosaurus-annectens', 'ankylosaurus-magniventris'];

test('explores Western North America collection, 3-state mobile sheet, and static exhibition round-trip', async ({
  page,
}, testInfo) => {
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
  });

  await page.goto('/?ma=70&region=western-north-america', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });

  const isMobile = testInfo.project.name === 'mobile-touch';

  if (isMobile) {
    const sheet = page.locator('[data-testid="region-collection-mobile"]');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('data-sheet-state', 'half');

    // A vertical list keeps the exhibition action reachable independently.
    await expect(page.getByTestId('open-exhibition-mobile')).toBeInViewport();
    const rows = sheet.locator('a[href^="/species/"]');
    await expect(rows).toHaveCount(4);
    await rows.last().scrollIntoViewIfNeeded();
    await expect(rows.last()).toBeInViewport();
    await expect(sheet).toHaveAttribute('data-sheet-state', 'half');

    // Transition Half -> Expanded
    await page.click('[data-testid="mobile-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'expanded');

    // Transition Expanded -> Peek (verifies peek & interactive map controls stay reachable)
    await page.click('[data-testid="mobile-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'peek');
    await expect(page.locator('[data-testid="zoom-in-btn"]')).toBeVisible();

    // Cycle Peek -> Half -> Expanded to continue exhibition check
    await page.click('[data-testid="mobile-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'half');
    await page.click('[data-testid="mobile-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'expanded');
    await expect(page.locator('[data-testid="mobile-species-expanded-list"]')).toBeVisible();
    await expect(page.locator('[data-testid="open-exhibition-mobile"]')).toBeInViewport();

    const expandedList = page.locator('[data-testid="mobile-species-expanded-list"]');
    for (const slug of EXPECTED_SLUGS) {
      await expect(expandedList.locator(`[data-testid="species-card-${slug}"]`)).toBeVisible();
    }

    // Verify all touch targets inside expanded mobile controls are >= 44x44 CSS px
    const boxes = await page
      .locator('[data-testid="mobile-sheet-toggle"], [data-testid="close-region-collection-mobile"], [data-testid="open-exhibition-mobile"]')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    for (const b of boxes) {
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }

    // Open Full Regional Exhibition preserving origin context
    await page.click('[data-testid="open-exhibition-mobile"]');
  } else {
    const drawer = page.locator('[data-testid="region-collection-desktop"]');
    await expect(drawer).toBeVisible();

    for (const slug of EXPECTED_SLUGS) {
      await expect(drawer.locator(`[data-testid="species-card-${slug}"]`)).toBeVisible();
    }

    // The preview offers one destination per animal. Evidence stays in the gallery.
    const rows = drawer.locator('a[href^="/species/"]');
    await expect(rows).toHaveCount(4);
    for (const link of await rows.all()) await expect(link).toBeInViewport({ ratio: 1 });

    // Open Full Regional Exhibition preserving origin context
    await page.click('[data-testid="open-exhibition-desktop"]');
  }

  // Dedicated static exhibition gallery assertions
  await expect(page).toHaveURL(/\/ecosystems\/western-north-america/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  const grid = page.locator('[data-testid="exhibition-species-grid"]');
  await expect(grid).toBeVisible();
  for (const slug of EXPECTED_SLUGS) {
    const card = grid.locator(`[data-testid="species-card-${slug}"]`);
    await expect(card).toBeVisible();
    await expect(card.getByText('Concept Illustration')).toBeVisible();
    const licensed = slug === 'ankylosaurus-magniventris';
    await expect(card.getByText(licensed ? 'License: CC BY-SA 3.0' : 'License: CC BY 4.0')).toBeVisible();
    await expect(card.getByText(licensed ? 'Licensed paleoart' : 'AI-generated illustration').first()).toBeVisible();
  }

  // Verify every rendered <img> on the exhibition page loaded with non-zero naturalWidth
  const brokenImages = await page.locator('img').evaluateAll((imgs) =>
    imgs
      .filter((img) => !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0)
      .map((img) => img.getAttribute('src'))
  );
  expect(brokenImages).toEqual([]);

  // Verify exhibition page scrolls vertically and bottom species evidence is reachable
  const bodyOverflowY = await page.evaluate(() => getComputedStyle(document.body).overflowY);
  expect(bodyOverflowY).not.toBe('hidden');

  const edmontoToggle = page.locator('[data-testid="species-evidence-toggle-edmontosaurus-annectens"]');
  await edmontoToggle.scrollIntoViewIfNeeded();
  await edmontoToggle.click();
  await expect(
    page.locator('[data-testid="species-evidence-panel-edmontosaurus-annectens"]')
  ).toBeVisible();
  if (isMobile) {
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBeGreaterThan(100);
  }

  // Scroll back cleanly and verify no horizontal overflow
  await page.evaluate(() => window.scrollTo(0, 0));
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);

  // Return to Ancient Earth with region + epoch context intact
  const caller = page.getByTestId('journey-return');
  await expect(caller).toHaveAttribute('href', '/?ma=70&region=western-north-america');
  await caller.click();
  await expect(page).toHaveURL(/ma=70/);
  await expect(page).toHaveURL(/region=western-north-america/);
  await expect(
    page.locator(
      isMobile ? '[data-testid="region-collection-mobile"]' : '[data-testid="region-collection-desktop"]'
    )
  ).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});

test('maintains zero horizontal overflow across 360px mobile and 768px tablet viewports', async ({
  page,
}) => {
  for (const vp of [
    { width: 360, height: 740 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(vp);
    await page.goto('/ecosystems/western-north-america', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-testid="exhibition-species-grid"]')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
  }
});
