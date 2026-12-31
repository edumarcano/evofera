import { getSpeciesForRegion } from '@/content/registry';
import { expect, test } from '@playwright/test';
import { test as fossilTest } from './fossil-providers';
import { readSection } from './reader';

const westernAnimals = getSpeciesForRegion('western-north-america');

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
        '[data-testid="open-provenance-btn-mobile"], [data-testid="mobile-menu-btn"], [data-testid="zoom-in-btn"], [data-testid="zoom-out-btn"], [data-testid="reset-view-btn"], [data-testid="explore-laramidia-pill"]'
      )
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { width: r.width, height: r.height };
        })
      );
    expect(buttonBoxes).toHaveLength(6);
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

test.describe('Ancient Earth visits', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const locale of ['en', 'es']) {
    for (const method of ['named', 'history']) {
      fossilTest(`restores Ankylosaurus and the panned camera by ${method} in ${locale}`, async ({ page }) => {
        const suffix = locale === 'es' ? '&locale=es' : '';
        await page.goto('/?ma=70' + suffix);
        const canvas = page.getByTestId('paleomap-canvas');
        await expect(canvas).toHaveAttribute('data-map-ready', 'true');
        const marker = page.getByTestId('marker-western-north-america');
        await marker.focus();
        await marker.press('Enter');
        const picker = page.locator('[data-earth-picker]:visible');
        const rows = picker.locator('a[href^="/species/"]');
        await expect(rows).toHaveCount(westernAnimals.length);
        // Opening the picker moves focus after the map frames the region.
        // Pressing Tab while that happens can skip the first animal.
        await expect(rows.first()).toBeFocused();
        const position = () => marker.evaluate(el => {
          const { x, y } = el.getBoundingClientRect();
          return [Math.round(x), Math.round(y)];
        });
        const start = await position();
        await canvas.press('ArrowRight');
        await expect.poll(position).not.toEqual(start);
        const animal = picker.getByTestId('open-story-ankylosaurus-magniventris');
        await animal.scrollIntoViewIfNeeded();
        await expect(animal).toBeInViewport();
        const href = await animal.getAttribute('href');
        const before = await position();
        await animal.click();
        await expect(page).toHaveURL(href!);
        const back = page.getByTestId('journey-return');
        await expect(back).toBeVisible();
        const leave = async () => {
          if (method === 'named') await back.click();
          else await page.goBack();
        };
        await readSection(page, 'piecing-together-a-rare-giant');
        const specimen = page.getByTestId('inspect-specimen-amnh-5895');
        await specimen.click();
        const chooser = page.getByTestId('specimen-chooser');
        await expect(chooser).toHaveValue('amnh-5895');
        await chooser.selectOption('amnh-5214');
        await expect(chooser).toHaveValue('amnh-5214');
        await leave();
        await expect(specimen).toBeFocused();
        await expect(specimen).toBeInViewport();
        await leave();
        await expect(canvas).toHaveAttribute('data-map-ready', 'true');
        await expect(animal).toBeFocused();
        await expect(animal).toBeInViewport();
        await expect.poll(position).toEqual(before);
        await page.getByTestId('timeline-epoch-150').click();
        await expect(page).toHaveURL('/?ma=150' + suffix);
        await expect(picker).toBeHidden();
      });
    }
  }
});

test('missing raster tiles leave region and directory navigation available', async ({ page }) => {
  let failed = 0;
  await page.route('**/tiles/**/*.webp', route => {
    failed++;
    return route.abort();
  });
  await page.goto('/?ma=70&locale=es');
  await expect.poll(() => failed).toBeGreaterThan(0);
  await page.getByTestId('explore-laramidia-pill').click();
  await expect(page.locator('[data-earth-picker]:visible a[href^="/species/"]')).toHaveCount(westernAnimals.length);
  await page.getByTestId('timeline-epoch-150').click();
  await expect(page).toHaveURL('/?ma=150&locale=es');
  if (await page.getByTestId('mobile-menu-btn').isVisible()) await page.getByTestId('mobile-menu-btn').click();
  await page.locator('header nav a[href^="/regions"]:visible').click();
  await expect(page).toHaveURL('/regions?locale=es');
});

test('keeps the last row reachable after a layout change and leaves room for map tools', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?ma=70&region=western-north-america&locale=es');
  const last = page.locator('[data-picker-list] a').last();
  await last.click();
  await expect(page).toHaveURL(url => url.pathname === '/species/' + westernAnimals.at(-1)!.slug);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByTestId('journey-return').click();
  await expect(last).toBeFocused();
  await expect(last).toBeInViewport({ ratio: 0.95 });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('region-collection-desktop')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('region-collection-mobile')).toBeVisible();
  await page.getByTestId('mobile-sheet-toggle').click();
  await expect(page.getByTestId('region-collection-mobile')).toHaveAttribute('data-sheet-state', 'expanded');
  await expect.poll(() => page.evaluate(() => {
    const top = document.querySelector('[data-earth-tools]')!.getBoundingClientRect().bottom;
    const bottom = document.querySelector('[data-earth-picker]')!.getBoundingClientRect().top;
    const marker = document.querySelector('[data-testid="marker-western-north-america"]')!.getBoundingClientRect();
    return top <= marker.top && marker.bottom <= bottom;
  })).toBe(true);
});

test('close restores the invitation and prior framing while World resets the camera', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?ma=70');
  const canvas = page.getByTestId('paleomap-canvas');
  await expect(canvas).toHaveAttribute('data-map-ready', 'true');
  const marker = page.getByTestId('marker-western-north-america');
  const position = () => marker.evaluate(el => Math.round(el.getBoundingClientRect().left));
  await page.getByTestId('reset-view-btn').click();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const world = await position();
  await page.getByTestId('zoom-in-btn').click();
  await expect.poll(position).not.toEqual(world);
  const prior = await position();
  const open = page.getByTestId('explore-laramidia-pill');
  await open.click();
  await page.locator('[data-testid^="close-region-collection-"]:visible').click();
  await expect(open).toBeFocused();
  await expect.poll(position).toEqual(prior);
  await page.getByTestId('reset-view-btn').click();
  await expect.poll(position).toEqual(world);
});
