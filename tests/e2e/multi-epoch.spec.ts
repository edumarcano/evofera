import { expect, test, type Page } from '@playwright/test';

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const locUrl = msg.location().url || '';
    if (
      text.includes('openfreemap.org') ||
      text.includes('macrostrat.org') ||
      locUrl.includes('openfreemap.org') ||
      locUrl.includes('macrostrat.org')
    ) {
      return;
    }
    consoleErrors.push(text);
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('response', (res) => {
    const url = res.url();
    if (url.startsWith('http://127.0.0.1:4173') && res.status() >= 400) {
      failedResponses.push(`${res.status()} ${url}`);
    }
  });

  return { consoleErrors, failedResponses };
}

test('switches epochs (70 -> 150 -> 230 Ma), navigates search results, and verifies /about provenance directory', async ({
  page,
}, testInfo) => {
  const { consoleErrors, ownOriginFailures } = (() => {
    const c = attachErrorCollectors(page);
    return { consoleErrors: c.consoleErrors, ownOriginFailures: c.failedResponses };
  })();
  const isMobile = testInfo.project.name === 'mobile-touch';

  // 1. Land on default 70 Ma Maastrichtian map
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  await expect(page.locator('[data-testid="timeline-bar"]')).toBeVisible();
  await expect(page.locator('[data-testid="timeline-epoch-70"]')).toHaveAttribute(
    'aria-pressed',
    'true'
  );

  // 2. Switch TimelineBar to 150 Ma (Morrison Floodplains)
  await page.click('[data-testid="timeline-epoch-150"]');
  await expect(page).toHaveURL(/ma=150/);
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  await page.click('[data-testid="explore-region-pill"]');
  await expect(page).toHaveURL(/region=morrison-basin/);

  if (isMobile) {
    const sheet = page.locator('[data-testid="region-collection-mobile"]');
    await expect(sheet).toBeVisible();
    await page.click('[data-testid="mobile-sheet-toggle"]'); // Peek -> Half
    await page.click('[data-testid="mobile-sheet-toggle"]'); // Half -> Expanded
    await expect(sheet.locator('[data-testid="species-card-allosaurus-fragilis"]')).toBeVisible();
    await expect(sheet.locator('[data-testid="species-card-stegosaurus-stenops"]')).toBeVisible();
    await sheet.locator('[data-testid="open-story-allosaurus-fragilis"]').click();
  } else {
    const drawer = page.locator('[data-testid="region-collection-desktop"]');
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('[data-testid="species-card-allosaurus-fragilis"]')).toBeVisible();
    await expect(drawer.locator('[data-testid="species-card-stegosaurus-stenops"]')).toBeVisible();
    await drawer.locator('[data-testid="open-story-allosaurus-fragilis"]').click();
  }

  await expect(page).toHaveURL(/\/species\/allosaurus-fragilis/);
  await expect(
    page.locator('[data-testid="story-chapter-allosaurus-slash-and-neck-mechanics"]')
  ).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-usnm-4734"]')).toBeVisible();

  // 3. Switch TimelineBar to 230 Ma (Ischigualasto Rift Valley)
  await page.goto('/?ma=150&region=morrison-basin', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  await page.click(
    isMobile ? '[data-testid="close-region-collection-mobile"]' : '[data-testid="close-region-collection-desktop"]'
  );
  await expect(page).toHaveURL(/ma=150/);
  await expect(page).not.toHaveURL(/region=/);
  await page.click('[data-testid="timeline-epoch-230"]');
  await expect(page).toHaveURL(/ma=230/);
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  await page.click('[data-testid="explore-region-pill"]');
  await expect(page).toHaveURL(/region=ischigualasto-basin/);

  if (isMobile) {
    const sheet = page.locator('[data-testid="region-collection-mobile"]');
    await page.click('[data-testid="mobile-sheet-toggle"]'); // Peek -> Half
    await page.click('[data-testid="mobile-sheet-toggle"]'); // Half -> Expanded
    await expect(
      sheet.locator('[data-testid="species-card-herrerasaurus-ischigualastensis"]')
    ).toBeVisible();
    await expect(sheet.locator('[data-testid="species-card-eoraptor-lunensis"]')).toBeVisible();
  } else {
    const drawer = page.locator('[data-testid="region-collection-desktop"]');
    await expect(
      drawer.locator('[data-testid="species-card-herrerasaurus-ischigualastensis"]')
    ).toBeVisible();
    await expect(drawer.locator('[data-testid="species-card-eoraptor-lunensis"]')).toBeVisible();
  }

  // 4. Open SearchDialog, search "Sue" -> /fossil-record
  const searchBtnSelector = isMobile
    ? '[data-testid="open-search-btn-mobile"]'
    : '[data-testid="open-search-btn"]';
  await page.click(searchBtnSelector);
  await expect(page.locator('[data-testid="search-dialog"]')).toBeVisible();
  await page.fill('[data-testid="search-input"]', 'Sue');
  await page.click('[data-testid="search-result-specimens-fmnh-pr-2081"]');
  await expect(page).toHaveURL(/\/fossil-record/);
  await expect(page).toHaveURL(/specimen=fmnh-pr-2081/);

  // Open SearchDialog again, search "Stegosaurus" -> /species/stegosaurus-stenops
  await page.click(searchBtnSelector);
  await page.fill('[data-testid="search-input"]', 'Stegosaurus');
  await page.click('[data-testid="search-result-species-stegosaurus-stenops"]');
  await expect(page).toHaveURL(/\/species\/stegosaurus-stenops/);

  // 5. Visit /about provenance directory
  await page.goto('/about', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-testid="about-provenance-directory"]')).toBeVisible();
  await expect(page.locator('[data-testid="about-snapshots-section"]')).toContainText('(3)');
  await expect(page.locator('[data-testid="about-media-section"]')).toContainText('(10)');
  await expect(page.locator('[data-testid="about-specimens-section"]')).toContainText('(11)');

  // Touch target & layout checks on /about
  const smallTargets = await page
    .locator('main a:visible, main button:visible, header a:visible, header button:visible')
    .evaluateAll((els) =>
      els
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: el.textContent?.trim() || el.getAttribute('aria-label') || 'unknown',
            width: r.width,
            height: r.height,
          };
        })
        .filter((item) => item.width < 44 || item.height < 44)
    );
  expect(smallTargets).toEqual([]);

  const brokenImages = await page.locator('img').evaluateAll((imgs) =>
    imgs
      .filter((img) => !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0)
      .map((img) => img.getAttribute('src'))
  );
  expect(brokenImages).toEqual([]);

  if (isMobile) {
    await page.setViewportSize({ width: 360, height: 740 });
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow).toBe(false);

  expect(consoleErrors).toEqual([]);
  expect(ownOriginFailures).toEqual([]);
});
