import { CONTENT_REGISTRY } from '@/content/registry';
import { locationFor } from '@/content/specimen-presentation';
import { expectImagesLoaded } from './images';
import { readSection } from './reader';
import { expect } from '@playwright/test';
import { test } from './fossil-providers';

test('navigates T. rex story into Fossil Record explorer, filters/switches specimens, reads evidence, and returns with context intact', async ({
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

  await expect(page.getByTestId('specimen-tabpanel-found')).toBeInViewport();
  const choose = page.getByTestId('specimen-chooser');
  await choose.selectOption('fmnh-pr-2081');
  await expect(page).toHaveURL(/specimen=fmnh-pr-2081/);
  await expect(page.getByTestId('specimen-detail-sheet')).toContainText('FMNH PR 2081');
  await expect(page.getByTestId('specimen-detail-sheet')).not.toContainText('1987');
  await expect(page.getByTestId('fossil-map-canvas')).toHaveCount(0);
  await page.getByTestId('fossil-filter').selectOption('');
  await page.getByTestId('specimen-dir-amnh-5060').click();
  await expect(page).toHaveURL(/specimen=amnh-5060/);

  // Identical stored coordinates do not establish a shared public reference area.
  await expect(page.getByTestId('colocated-specimens-bar')).toHaveCount(0);
  await choose.selectOption('usnm-2100');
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

  await expectImagesLoaded(page);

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
      await page.getByTestId('fossil-browse-map').click();
      const geology = page.getByTestId('toggle-macrostrat-btn');
      await expect(geology).toHaveAttribute('aria-pressed', 'false');
      await geology.click();
      await expect(geology).toHaveAttribute('aria-pressed', 'true');
      expect((await worker).ok()).toBe(true);
      await tile;
      const map = page.getByTestId('fossil-map-canvas');
      await expect(map).toHaveAttribute('data-map-ready', 'true');
      await expect(page.getByTestId('fossil-map-fallback-notice')).toBeVisible({
        visible: providerFailure === 'style',
      });

      await expect(page.getByTestId('fossil-overlay-fallback-notice')).toBeVisible({
        visible: providerFailure === 'overlay',
      });
      await expect(map).toHaveAttribute('data-macrostrat-visible', 'true');
      await geology.click();
      await expect(map).toHaveAttribute('data-macrostrat-visible', 'false');
      // The filter centers its single record. Only clicking the point should add its ID.
      await expect(page).not.toHaveURL(/specimen=/);
      await expect(async () => {
        await map.locator('canvas.maplibregl-canvas').click();
        await expect(page).toHaveURL(/specimen=pvsj-512/, { timeout: 500 });
      }).toPass({ timeout: 10_000 });
    });
  });
}

test('the collection has no default selection and every record opens directly', async ({ page }, info) => {
  const locale = info.project.name === 'mobile-touch' ? 'es' : 'en';
  await page.goto('/fossil-record?specimen=unknown&locale=' + locale);
  const links = page.locator('[data-testid^="specimen-dir-"]');
  await expect(links).toHaveCount(CONTENT_REGISTRY.specimens.length);
  for (const animal of CONTENT_REGISTRY.speciesSummaries) {
    if (!CONTENT_REGISTRY.specimens.some(record => record.speciesSlug === animal.slug)) continue;
    const groups = page.getByTestId('specimen-directory').getByRole('article');
    await expect(groups.getByRole('heading', { name: animal.binomialName, exact: true })).toBeVisible();
  }
  await expect(page.getByTestId('specimen-detail-sheet')).toHaveCount(0);
  const ids = await links.evaluateAll(items => items.map(item => item.getAttribute('data-testid')!.slice(13)));
  expect(ids.sort()).toEqual(CONTENT_REGISTRY.specimens.map(record => record.id).sort());
  for (const record of CONTENT_REGISTRY.specimens) {
    const { id } = record;
    await page.goto('/fossil-record?specimen=' + id + '&locale=' + locale);
    await expect(page.getByTestId('specimen-chooser')).toHaveValue(id);
    await expect(page.getByTestId('specimen-tabpanel-found')).toBeInViewport();
    if (locationFor(record).kind === 'reference') await expect(page.getByTestId('fossil-map-canvas')).toBeVisible();
    else await expect(page.getByTestId('fossil-map-canvas')).toHaveCount(0);
    await page.getByTestId('specimen-tab-sources').click();
    await expect(page.getByTestId('specimen-tabpanel-sources')).toBeVisible();
  }
});

test('return from a supporting story restores the record, panel and geology', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/fossil-record?specimen=amnh-5895&locale=es');
  const geology = page.getByTestId('toggle-macrostrat-btn');
  await expect(geology).toHaveAttribute('aria-label', 'Geología Macrostrat');
  await geology.click();
  await page.getByTestId('specimen-tab-reveals').click();
  const story = page.getByTestId('specimen-story-link-ankylosaurus-magniventris');
  await story.click();
  await expect(page.getByTestId('story-chapter-piecing-together-a-rare-giant')).toBeVisible();
  await page.getByTestId('journey-return').click();
  await expect(story).toBeFocused();
  await expect(geology).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('specimen-chooser').selectOption('amnh-5214');
  await expect(page.getByTestId('specimen-tabpanel-found')).toBeVisible();
  await expect(geology).toHaveAttribute('aria-pressed', 'true');
});
