import { expect, test } from '@playwright/test';

test('renders Equal Earth paleomap cleanly across desktop and mobile', async ({ page }, testInfo) => {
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

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);

  const isMobile = testInfo.project.name === 'mobile-touch';
  if (isMobile) {
    await page.click('[data-testid="explore-laramidia-pill"]');
    await expect(page.locator('[data-testid="region-preview-mobile"]')).toBeVisible();
  } else {
    await page.click('[data-testid="marker-western-north-america"]');
    await expect(page.locator('[data-testid="region-preview-desktop"]')).toBeVisible();
  }

  await page.click('[data-testid="open-provenance-btn"]');
  await expect(page.locator('[data-testid="provenance-dialog"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-testid="provenance-dialog"]')).toBeHidden();

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});
