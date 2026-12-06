import { expect, test } from '@playwright/test';

test('renders Equal Earth paleomap, syncs URL state, and satisfies desktop/mobile interactions', async ({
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

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });

  const isMobile = testInfo.project.name === 'mobile-touch';
  if (isMobile) {
    // Verify key mobile header & map controls meet >= 44 x 44 CSS px touch targets
    const buttonBoxes = await page
      .locator(
        '[data-testid="open-provenance-btn-mobile"], [data-testid="mobile-menu-btn"], [data-testid="focus-laramidia-btn"], [data-testid="zoom-in-btn"], [data-testid="zoom-out-btn"], [data-testid="reset-view-btn"], [data-testid="explore-laramidia-pill"]'
      )
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { width: r.width, height: r.height };
        })
      );
    for (const box of buttonBoxes) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  }

  await page.click('[data-testid="explore-laramidia-pill"]');
  await expect(page).toHaveURL(/ma=70/);
  await expect(page).toHaveURL(/region=western-north-america/);

  const previewSelector = isMobile
    ? '[data-testid="region-collection-mobile"]'
    : '[data-testid="region-collection-desktop"]';
  await expect(page.locator(previewSelector)).toBeVisible();

  // Deep-link reload preserves selected region context
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  await expect(page.locator(previewSelector)).toBeVisible();

  // Browser Back returns to world view without region selection
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await expect(page).not.toHaveURL(/region=western-north-america/);
  await expect(page.locator(previewSelector)).toBeHidden();

  // Open & close Scientific Provenance dialog on desktop or mobile
  const provenanceBtn = isMobile
    ? '[data-testid="open-provenance-btn-mobile"]'
    : '[data-testid="open-provenance-btn"]';
  await page.click(provenanceBtn);
  await expect(page.locator('[data-testid="provenance-dialog"]')).toBeVisible();
  await page.click('[data-testid="close-provenance-btn"]');
  await expect(page.locator('[data-testid="provenance-dialog"]')).toBeHidden();

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});
