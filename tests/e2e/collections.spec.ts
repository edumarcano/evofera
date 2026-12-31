import { getMediaById, getSpeciesForRegion } from '@/content/registry';
import { mediaOrigin } from '@/content/media-origin';
import { expectImagesLoaded } from './images';
import { expect } from '@playwright/test';
import { test } from './fossil-providers';

const members = getSpeciesForRegion('western-north-america');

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
    await expect(rows).toHaveCount(members.length);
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
    for (const { slug } of members) {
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

    for (const { slug } of members) {
      await expect(drawer.locator(`[data-testid="species-card-${slug}"]`)).toBeVisible();
    }

    // The preview offers one destination per animal. Evidence stays in the gallery.
    const rows = drawer.locator('a[href^="/species/"]');
    await expect(rows).toHaveCount(members.length);
    // Keep the desktop minimum visible before scrolling to any additional members.
    const links = await rows.all();
    for (const link of links.slice(0, 4)) await expect(link).toBeInViewport({ ratio: 1 });
    for (const link of links.slice(4)) {
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeInViewport({ ratio: 1 });
    }

    // Open Full Regional Exhibition preserving origin context
    await page.click('[data-testid="open-exhibition-desktop"]');
  }

  // Dedicated static exhibition gallery assertions
  await expect(page).toHaveURL(/\/ecosystems\/western-north-america/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  const grid = page.locator('[data-testid="exhibition-species-grid"]');
  await expect(grid).toBeVisible();
  await expect(grid.locator('[data-testid^="species-card-"]')).toHaveCount(members.length);
  for (const { slug, heroMediaId } of members) {
    const media = getMediaById(heroMediaId);
    const card = grid.locator(`[data-testid="species-card-${slug}"]`);
    await expect(card).toBeVisible();
    if (media) {
      await expect(card.locator('img')).toHaveAttribute('src', media.src);
      await expect(card.locator('img')).toHaveCSS('object-fit', 'contain');
      await expect(card.getByText(mediaOrigin(media).label.en).first()).toBeVisible();
    } else {
      await expect(card.locator('img')).toHaveCount(0);
    }
    await expect(card.getByRole('link')).toHaveCount(1);

    await page.getByTestId('species-evidence-toggle-' + slug).click();
    const drawer = page.getByTestId('evidence-drawer');
    await expect(drawer).toBeVisible();
    if (media) await expect(drawer).toContainText(media.legalRights.license);
    if (media?.isConceptIllustration) await expect(drawer).toContainText('Concept Illustration');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('species-evidence-toggle-' + slug)).toBeFocused();
  }

  // Verify every rendered <img> on the exhibition page loaded with non-zero naturalWidth
  await expectImagesLoaded(page);

  // Verify exhibition page scrolls vertically and bottom species evidence is reachable
  const bodyOverflowY = await page.evaluate(() => getComputedStyle(document.body).overflowY);
  expect(bodyOverflowY).not.toBe('hidden');

  const edmontoToggle = page.locator('[data-testid="species-evidence-toggle-edmontosaurus-annectens"]');
  await edmontoToggle.scrollIntoViewIfNeeded();
  await edmontoToggle.click();
  await expect(
    page.getByTestId('evidence-drawer')
  ).toBeVisible();
  await page.getByTestId('close-evidence-drawer-btn').click();
  await expect(edmontoToggle).toBeFocused();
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

for (const locale of ['en', 'es']) {
  test(`shares a pair, swaps animals and returns from both details in ${locale}`, async ({ page }, info) => {
    const gallery = '/ecosystems/western-north-america' + (locale === 'es' ? '?locale=es' : '');
    await page.goto(gallery);
    const compare = page.getByTestId('open-comparison');
    await expect(page.locator('main img').first()).toBeInViewport();
    await page.evaluate(() => window.scrollTo({ top: 80, behavior: 'instant' }));
    const galleryY = await page.evaluate(() => window.scrollY);
    await compare.click();
    const selects = page.locator('main select');
    await expect(selects).toHaveCount(2);
    await expect(page.getByTestId('view-exhibition')).toHaveCount(0);
    const first = await selects.first().inputValue();
    const second = await selects.last().inputValue();
    await selects.first().selectOption(second);
    await expect(selects.last()).toHaveValue(first);
    await selects.last().selectOption('ankylosaurus-magniventris');
    await expect(selects.last()).toHaveValue('ankylosaurus-magniventris');
    const pair = second + ',ankylosaurus-magniventris';
    await expect.poll(() => new URL(page.url()).searchParams.get('compare')).toBe(pair);
    for (const prefix of ['/species/', '/fossil-record']) {
      const detail = page.locator('main a[href^="' + prefix + '"]').last();
      await detail.click();
      await expect(page).toHaveURL(url => url.pathname.startsWith(prefix));
      if (prefix === '/fossil-record') {
        const specimen = page.getByTestId('specimen-chooser');
        const geology = page.getByTestId('toggle-macrostrat-btn');
        const reveals = page.getByTestId('specimen-tab-reveals');
        const story = page.getByTestId('specimen-story-link-ankylosaurus-magniventris');
        await expect(specimen).toHaveValue('amnh-5895');
        await expect(geology).toHaveAttribute('aria-pressed', 'false');
        await geology.click();
        await expect(geology).toHaveAttribute('aria-pressed', 'true');
        await reveals.click();
        await story.click();
        await expect(page).toHaveURL(url =>
          url.pathname === '/species/ankylosaurus-magniventris' &&
          url.searchParams.get('section') === 'piecing-together-a-rare-giant');
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.getByTestId('story-chapter-piecing-together-a-rare-giant')).toBeVisible();
        await page.getByTestId('journey-return').click();
        await expect(story).toBeFocused();
        await expect(specimen).toHaveValue('amnh-5895');
        await expect(reveals).toHaveAttribute('aria-selected', 'true');
        await expect(page.getByTestId('specimen-tabpanel-reveals')).toBeVisible();
        await expect(geology).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByTestId('fossil-map-canvas')).toHaveAttribute('data-macrostrat-visible', 'true');
      }
      await page.getByTestId('journey-return').click();
      await expect(detail).toBeFocused();
      await expect(selects.first()).toHaveValue(second);
      await expect(selects.last()).toHaveValue('ankylosaurus-magniventris');
      expect(new URL(page.url()).searchParams.get('compare')).toBe(pair);
    }
    await page.goBack();
    await expect(page).toHaveURL(gallery);
    await expect(compare).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(galleryY);
    await page.goForward();
    await expect(selects.last()).toHaveValue('ankylosaurus-magniventris');
    await page.reload();
    await expect(page.getByTestId('view-exhibition')).toHaveAttribute('href', /western-north-america/);
    await expect(selects.last()).toHaveValue('ankylosaurus-magniventris');
    await page.getByTestId(locale === 'es' ? 'locale-btn-en' : 'locale-btn-es').click();
    await expect(page.locator('html')).toHaveAttribute('lang', locale === 'es' ? 'en' : 'es');
    expect(new URL(page.url()).searchParams.get('compare')).toBe(pair);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('gallery evidence never resizes siblings', async ({ page }) => {
  await page.setViewportSize({ width: 1402, height: 877 });
  await page.goto('/ecosystems/western-north-america');
  const trigger = page.getByTestId('species-evidence-toggle-tyrannosaurus-rex');
  await trigger.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  const heights = () => page.locator('[data-testid^="species-card-"]').evaluateAll(cards =>
    cards.map(card => card.getBoundingClientRect().height));
  const original = await heights();
  expect(original).toHaveLength(members.length);
  await trigger.click();
  await expect(page.getByTestId('evidence-drawer')).toBeVisible();
  expect(await heights()).toEqual(original);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('Diplodocus keeps its calibrated span and readable ruler in both views', async ({ page }) => {
  await page.goto('/species/diplodocus-carnegii');
  const story = page.getByRole('region', { name: 'How big was Diplodocus?' });
  await expect(story.getByRole('button', { name: /Person/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(story).toContainText('24.9 m');
  await story.getByText('Scale & credits').click();
  await expect(story.getByRole('link', { name: /Taylor et al/ })).toHaveAttribute('href', /#attachment_23576$/);

  if (test.info().project.name === 'mobile-touch') await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/ecosystems/morrison-basin?locale=es&compare=diplodocus-carnegii,stegosaurus-stenops');
  const pair = page.getByRole('region', { name: 'A la misma escala' });
  await expect(pair).toContainText('24,9 m');
  await pair.getByRole('button', { name: 'Superponer' }).click();
  await expect(pair.locator('image')).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);
  const tick = pair.getByText('24', { exact: true });
  expect(await tick.evaluate(el => el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight))).toBe(true);
});

test('invalid comparison links recover to the dated gallery', async ({ page }) => {
  const path = '/ecosystems/morrison-basin?locale=es&compare=';
  for (const value of [
    'allosaurus-fragilis,tyrannosaurus-rex',
    'allosaurus-fragilis,allosaurus-fragilis',
    'allosaurus-fragilis',
    'allosaurus-fragilis,stegosaurus-stenops&compare=stegosaurus-stenops,allosaurus-fragilis',
  ]) {
    await page.goto(path + value);
    await expect(page.getByTestId('exhibition-species-grid')).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Esta comparación no está disponible.');
    await expect(page.locator('main select')).toHaveCount(0);
    await expect(page.getByTestId('back-to-map-link')).toHaveAttribute('href', '/?ma=150&region=morrison-basin&locale=es');
    await page.getByTestId('open-comparison').click();
    await expect(page.locator('main select')).toHaveCount(2);
  }
});
