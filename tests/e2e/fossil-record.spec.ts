import { expect, test, type Page } from '@playwright/test';

function attachOwnOriginErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const ownOriginFailures: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    const locUrl = msg.location().url || '';
    // Ignore benign third-party tile/style fetch logs if external hosts are unreachable in offline environments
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
      ownOriginFailures.push(`${res.status()} ${url}`);
    }
  });

  return { consoleErrors, ownOriginFailures };
}

test('navigates T. rex story into Fossil Record explorer, filters/switches specimens, toggles Macrostrat, and returns with context intact', async ({
  page,
}, testInfo) => {
  const { consoleErrors, ownOriginFailures } = attachOwnOriginErrorCollectors(page);
  const isMobile = testInfo.project.name === 'mobile-touch';

  // 1. Start from T. rex story with origin context
  await page.goto('/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america', {
    waitUntil: 'domcontentloaded',
  });

  const inspectUsnm = page.locator('[data-testid="inspect-specimen-usnm-555000"]');
  await inspectUsnm.scrollIntoViewIfNeeded();
  await expect(inspectUsnm).toBeVisible();
  await inspectUsnm.click();

  // 2. Verify /fossil-record URL parameters
  await expect(page).toHaveURL(/\/fossil-record/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);
  await expect(page).toHaveURL(/species=tyrannosaurus-rex/);
  await expect(page).toHaveURL(/specimen=usnm-555000/);

  const mapCanvas = page.locator('[data-testid="fossil-map-canvas"]');
  await expect(mapCanvas).toBeVisible();
  await expect(async () => {
    const ready = await mapCanvas.getAttribute('data-map-ready');
    const fallbackVisible = await page.locator('[data-testid="fossil-map-fallback-notice"]').isVisible();
    expect(ready === 'true' || fallbackVisible).toBe(true);
  }).toPass({ timeout: 15_000 });
  await expect(page.locator('[data-testid="fossil-record-caveat"]')).toBeVisible();

  // 3. Toggle Macrostrat overlay (visible on desktop and in mobile Peek state)
  const macrostratBtn = page.locator('[data-testid="toggle-macrostrat-btn"]');
  await expect(macrostratBtn).toBeVisible();
  await expect(macrostratBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(mapCanvas).toHaveAttribute('data-macrostrat-visible', 'true');
  await macrostratBtn.click();
  await expect(macrostratBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(mapCanvas).toHaveAttribute('data-macrostrat-visible', 'false');
  await macrostratBtn.click();
  await expect(macrostratBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(mapCanvas).toHaveAttribute('data-macrostrat-visible', 'true');

  if (isMobile) {
    const sheet = page.locator('[data-testid="fossil-sheet-mobile"]');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('data-sheet-state', 'peek');

    // Peek -> Half: filter & switch specimens
    await page.click('[data-testid="mobile-fossil-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'half');

    await page.click('[data-testid="specimen-dir-fmnh-pr-2081"]');
    await expect(page).toHaveURL(/specimen=fmnh-pr-2081/);

    await page.click('[data-testid="filter-species-all"]');
    await page.click('[data-testid="specimen-dir-amnh-5060"]');
    await expect(page).toHaveURL(/specimen=amnh-5060/);

    // Half -> Expanded: inspect all 4 tabs & co-located switcher
    await page.click('[data-testid="mobile-fossil-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'expanded');
  } else {
    // Desktop: switch to FMNH PR 2081 (1990), then All Taxa -> AMNH 5060 -> co-located USNM V 2100
    await page.click('[data-testid="specimen-dir-fmnh-pr-2081"]');
    await expect(page).toHaveURL(/specimen=fmnh-pr-2081/);
    await expect(page.locator('[data-testid="specimen-detail-sheet"]')).toContainText('FMNH PR 2081');
    await expect(page.locator('[data-testid="specimen-detail-sheet"]')).not.toContainText('1987');

    await page.click('[data-testid="filter-species-all"]');
    await page.click('[data-testid="specimen-dir-amnh-5060"]');
    await expect(page).toHaveURL(/specimen=amnh-5060/);
  }

  // Verify co-located Niobrara County specimen switcher & switch to USNM V 2100
  const colocatedBar = page.locator('[data-testid="colocated-specimens-bar"]');
  await expect(colocatedBar).toBeVisible();
  await page.click('[data-testid="select-colocated-usnm-2100"]');
  await expect(page).toHaveURL(/specimen=usnm-2100/);
  await expect(page.locator('[data-testid="specimen-precision-badge"]')).toContainText(
    'County Centroid'
  );

  // Verify all 4 tabs
  await expect(page.locator('[data-testid="specimen-tabpanel-found"]')).toBeVisible();
  await page.click('[data-testid="specimen-tab-reconstructed"]');
  await expect(page.locator('[data-testid="specimen-tabpanel-reconstructed"]')).toBeVisible();
  await page.click('[data-testid="specimen-tab-reveals"]');
  await expect(page.locator('[data-testid="specimen-tabpanel-reveals"]')).toBeVisible();
  await page.click('[data-testid="specimen-tab-sources"]');
  await expect(page.locator('[data-testid="specimen-tabpanel-sources"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-tabpanel-sources"]')).toContainText(
    'Smithsonian National Museum of Natural History'
  );

  // Verify >= 44x44 CSS px on visible buttons and links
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

  // Verify zero horizontal overflow & no broken images
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);

  const brokenImages = await page.locator('img').evaluateAll((imgs) =>
    imgs
      .filter((img) => !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0)
      .map((img) => img.getAttribute('src'))
  );
  expect(brokenImages).toEqual([]);

  if (isMobile) {
    await page.setViewportSize({ width: 360, height: 740 });
    const overflow360 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow360).toBe(false);
    await page.setViewportSize({ width: 390, height: 844 });
  }

  // Return to Species Story preserving context, then back to Ancient Earth preserving ma=70&region=western-north-america
  await page.click('[data-testid="back-to-story-link"]');
  await expect(page).toHaveURL(/\/species\/triceratops-horridus/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  await page.click('[data-testid="back-to-map-link"]');
  await expect(page).toHaveURL(/ma=70/);
  await expect(page).toHaveURL(/region=western-north-america/);

  expect(consoleErrors).toEqual([]);
  expect(ownOriginFailures).toEqual([]);
});
