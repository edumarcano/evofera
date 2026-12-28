import { readSection } from './reader';
import { expect } from '@playwright/test';
import { test } from './fossil-providers';

test('navigates T. rex story into Fossil Record explorer, filters/switches specimens, toggles Macrostrat, and returns with context intact', async ({
  page,
}, testInfo) => {
  const isMobile = testInfo.project.name === 'mobile-touch';

  // 1. Start from T. rex story with origin context
  await page.goto('/species/tyrannosaurus-rex?fromMa=70&fromRegion=western-north-america', {
    waitUntil: 'domcontentloaded',
  });

  await readSection(page, 'three-fossils-windows-into-life');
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
  await expect(mapCanvas).toHaveAttribute('data-map-ready', 'true', { timeout: 15_000 });
  await expect(page.getByTestId('fossil-map-fallback-notice')).toBeHidden();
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

    // Half -> Expanded: inspect all 4 tabs
    await page.click('[data-testid="mobile-fossil-sheet-toggle"]');
    await expect(sheet).toHaveAttribute('data-sheet-state', 'expanded');
  } else {
    // Desktop: switch to FMNH PR 2081 (1990), then All Taxa -> AMNH 5060 -> directory entry USNM V 2100
    await page.click('[data-testid="specimen-dir-fmnh-pr-2081"]');
    await expect(page).toHaveURL(/specimen=fmnh-pr-2081/);
    await expect(page.locator('[data-testid="specimen-detail-sheet"]')).toContainText('FMNH PR 2081');
    await expect(page.locator('[data-testid="specimen-detail-sheet"]')).not.toContainText('1987');

    await page.click('[data-testid="filter-species-all"]');
    await page.click('[data-testid="specimen-dir-amnh-5060"]');
    await expect(page).toHaveURL(/specimen=amnh-5060/);
  }

  // Identical stored coordinates do not establish a shared public reference area.
  await expect(page.getByTestId('colocated-specimens-bar')).toHaveCount(0);
  await page.getByTestId('specimen-dir-usnm-2100').click();
  await expect(page).toHaveURL(/specimen=usnm-2100/);
  await expect(page.getByTestId('specimen-precision-badge')).toContainText('withheld');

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
});

for (const locale of ['en', 'es']) {
  test(`Sue retains readable sources without a published point in ${locale}`, async ({ page }, info) => {
    await page.goto('/fossil-record?species=tyrannosaurus-rex&specimen=fmnh-pr-2081&locale=' + locale);
    if (info.project.name === 'mobile-touch') {
      const toggle = page.getByTestId('mobile-fossil-sheet-toggle');
      await toggle.click();
      await toggle.click();
    }
    await page.getByTestId('specimen-tab-sources').click();
    const sources = page.getByTestId('specimen-tabpanel-sources');
    await expect(sources).toContainText('Brochu');
    await expect(sources).toContainText(locale === 'es' ? 'El mapa actual' : 'current map');
    await expect(sources).not.toContainText('-101.66');
    if (locale === 'es') await expect(sources).not.toContainText('Unverified');
  });
}

for (const providerFailure of [null, 'style', 'overlay'] as const) {
  test.describe(providerFailure ? `${providerFailure} unavailable` : 'both providers available', () => {
    test.use({ providerFailure, reducedMotion: 'reduce' });

    test('selects the rendered Eoraptor point with the local worker', async ({ page }) => {
      const worker = page.waitForResponse('**/workers/maplibre-gl-worker.js');
      const tile = providerFailure === 'overlay'
        ? page.waitForEvent('requestfailed', (request) =>
            request.url().startsWith('https://tiles.macrostrat.org/carto/'))
        : page.waitForResponse('https://tiles.macrostrat.org/carto/**/*.png');
      await page.goto('/fossil-record?species=eoraptor-lunensis');
      expect((await worker).ok()).toBe(true);
      await tile;
      const map = page.getByTestId('fossil-map-canvas');
      await expect(map).toHaveAttribute('data-map-ready', 'true');
      await expect(page.getByTestId('fossil-map-fallback-notice')).toBeVisible({
        visible: providerFailure === 'style',
      });

      // The filter centers its single record. Only clicking the point should add its ID.
      await expect(page).not.toHaveURL(/specimen=/);
      await expect(async () => {
        await map.locator('canvas.maplibregl-canvas').click();
        await expect(page).toHaveURL(/specimen=pvsj-512/, { timeout: 500 });
      }).toPass({ timeout: 10_000 });
    });
  });
}
