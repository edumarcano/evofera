import { readSection } from './reader';
import { expect, test, type Page } from '@playwright/test';

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`${msg.text()} ${msg.location().url}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('response', (res) => {
    if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`);
  });

  return { consoleErrors, failedResponses };
}

test('navigates regional exhibition to T. rex story, inspects evidence drawer, cross-links to Triceratops, and returns with context intact', async ({
  page,
}, testInfo) => {
  const { consoleErrors, failedResponses } = attachErrorCollectors(page);

  await page.goto('/ecosystems/western-north-america?fromMa=70&fromRegion=western-north-america', {
    waitUntil: 'domcontentloaded',
  });

  const openTrexStory = page.locator('[data-testid="open-story-tyrannosaurus-rex"]');
  await expect(openTrexStory).toBeVisible();
  await openTrexStory.click();

  await expect(page).toHaveURL(/\/species\/tyrannosaurus-rex/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  // Verify Warm Paper surface & readable ink
  const warmPaper = page.locator('[data-testid="story-warm-paper-surface"]');
  await expect(warmPaper).toBeVisible();
  const paperStyles = await warmPaper.evaluate((el) => {
    const cs = getComputedStyle(el);
    return { backgroundColor: cs.backgroundColor, color: cs.color };
  });
  expect(paperStyles.backgroundColor).toBe('rgb(245, 241, 233)');
  expect(paperStyles.color).toBe('rgb(24, 46, 44)');

  await expect(page.getByRole('heading', { level: 1, name: 'Tyrannosaurus rex' })).toBeVisible();
  await expect(page.locator('[data-testid="story-fallback-notice"]')).toHaveCount(0);

  await readSection(page, 'life-and-locomotion');
  // Verify T. rex living-animal pilot chapters render
  await expect(
    page.locator('[data-testid="story-chapter-life-and-locomotion"]')
  ).toBeVisible();
  await readSection(page, 'senses-and-soft-tissues');
  await expect(
    page.locator('[data-testid="story-chapter-senses-and-soft-tissues"]')
  ).toBeVisible();
  await readSection(page, 'growing-up-and-changing-roles');
  await expect(
    page.locator('[data-testid="story-chapter-growing-up-and-changing-roles"]')
  ).toBeVisible();
  await readSection(page, 'huge-jaws-and-tiny-arms');
  await expect(
    page.locator('[data-testid="story-chapter-huge-jaws-and-tiny-arms"]')
  ).toBeVisible();
  await readSection(page, 'three-fossils-windows-into-life');
  await expect(
    page.locator('[data-testid="story-chapter-three-fossils-windows-into-life"]')
  ).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-usnm-555000"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-fmnh-pr-2081"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-mor-1125"]')).toBeVisible();
  await expect(page.locator('[data-testid^="specimen-pill-"]')).toHaveCount(0);

  // Verify T. rex living-animal widgets, interactive toggles, jump strip, and explore-next bridge
  await expect(page.locator('[data-testid="story-wow-fact"]')).toBeVisible();
  await expect(page.locator('[data-testid="story-quick-stats"]')).toBeVisible();
  await expect(page.locator('[data-testid="story-chapter-jump-nav"]')).toBeVisible();
  await expect(page.locator('[data-testid="widget-scale-comparison-adult-mass-comparison"]')).toBeVisible();
  await readSection(page, 'life-and-locomotion');
  await expect(page.locator('[data-testid="widget-range-meter-preferred-walking-pace"]')).toContainText('4.6');
  await expect(page.locator('[data-testid="story-explore-next"]')).toBeVisible();

  await readSection(page, 'senses-and-soft-tissues');
  const lipsToggle = page.locator('[data-testid="reveal-toggle-teeth-behind-scaly-lips"]');
  await expect(lipsToggle).toHaveAttribute('aria-expanded', 'false');
  await lipsToggle.click();
  await expect(lipsToggle).toHaveAttribute('aria-expanded', 'true');

  await readSection(page, 'growing-up-and-changing-roles');
  const growthStage = page.locator('[data-testid="growth-arc-stage-hatchling-to-adult-1"]');
  await growthStage.click();
  await expect(growthStage).toHaveAttribute('aria-pressed', 'true');

  // Open T. rex Nanotyrannus debate chapter Evidence Drawer & verify DOI citations
  await page.click('[data-testid="chapter-evidence-btn-growing-up-and-changing-roles"]');
  const drawer = page.locator('[data-testid="evidence-drawer"]');
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="evidence-drawer-scientific"]')).toBeVisible();
  await expect(drawer.getByText(/Zanno.*Napoli/).first()).toBeVisible();
  await expect(
    drawer.locator('a[href="https://doi.org/10.1038/s41586-025-09801-6"]').first()
  ).toBeVisible();
  await page.click('[data-testid="close-evidence-drawer-btn"]');
  await expect(drawer).toBeHidden();

  // Verify dossier evidence drawer still surfaces hero + silhouette provenance
  await page.click('[data-testid="species-evidence-btn"]');
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="evidence-drawer-media-legal"]')).toBeVisible();
  await expect(drawer.locator('[data-testid="evidence-drawer-silhouette"]')).toBeVisible();
  await page.click('[data-testid="close-evidence-drawer-btn"]');
  await expect(drawer).toBeHidden();

  // Follow linked ecology species card to Triceratops horridus preserving origin context
  await readSection(page, 'life-and-locomotion');
  const triceratopsLink = page.locator('[data-testid="ecology-link-triceratops-horridus"]');
  await triceratopsLink.scrollIntoViewIfNeeded();
  await triceratopsLink.click();

  await expect(page).toHaveURL(/\/species\/triceratops-horridus/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);
  await expect(page.getByRole('heading', { level: 1, name: 'Triceratops horridus' })).toBeVisible();
  await expect(page.locator('[data-testid="story-fallback-notice"]')).toHaveCount(0);
  await readSection(page, 'horns-and-frill-hypotheses');
  await expect(
    page.locator('[data-testid="story-chapter-horns-and-frill-hypotheses"]')
  ).toBeVisible();
  await readSection(page, 'evolution-in-rock-layers');
  await expect(page.locator('[data-testid="specimen-card-usnm-2100"]')).toBeVisible();
  await expect(page.locator('[data-testid^="specimen-pill-"]')).toHaveCount(0);

  await readSection(page, 'horns-and-frill-hypotheses');
  // Open Triceratops horns & frill evidence drawer & verify Farke DOI citation
  await page.click('[data-testid="chapter-evidence-btn-horns-and-frill-hypotheses"]');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(/Farke/).first()).toBeVisible();
  await expect(
    drawer.locator('a[href="https://doi.org/10.1371/journal.pone.0004252"]').first()
  ).toBeVisible();
  await page.click('[data-testid="close-evidence-drawer-btn"]');
  await expect(drawer).toBeHidden();

  // Verify all rendered <img> loaded cleanly
  const brokenImages = await page.locator('img').evaluateAll((imgs) =>
    imgs
      .filter((img) => !(img as HTMLImageElement).complete || (img as HTMLImageElement).naturalWidth === 0)
      .map((img) => img.getAttribute('src'))
  );
  expect(brokenImages).toEqual([]);

  // Verify visible buttons and links in main content + header controls meet >= 44x44 CSS px
  const smallTargets = await page
    .locator(
      'main a:visible, main button:visible, aside a:visible, aside button:visible, header a:visible, header button:visible'
    )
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

  // Verify zero horizontal overflow at current viewport (1440x900 desktop or 390x844 mobile)
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);

  // Return to region page preserving context, then back to Ancient Earth preserving ma=70&region=western-north-america
  await page.click('[data-testid="back-to-region-link"]');
  await expect(page).toHaveURL(/\/ecosystems\/western-north-america/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  await page.click('[data-testid="back-to-map-link"]');
  await expect(page).toHaveURL(/ma=70/);
  await expect(page).toHaveURL(/region=western-north-america/);

  const isMobile = testInfo.project.name === 'mobile-touch';
  await expect(
    page.locator(
      isMobile ? '[data-testid="region-collection-mobile"]' : '[data-testid="region-collection-desktop"]'
    )
  ).toBeVisible();

  // Verify Edmontosaurus annectens static story route renders curated biomechanics & narrative chapters
  await page.goto('/species/edmontosaurus-annectens?fromMa=70&fromRegion=western-north-america', {
    waitUntil: 'domcontentloaded',
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Edmontosaurus annectens' })).toBeVisible();
  await expect(page.locator('[data-testid="story-fallback-notice"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="story-chapter-six-tissue-grinding-mill"]')).toBeVisible();
  await readSection(page, 'mummies-and-scavenging-preservation');
  await expect(
    page.locator('[data-testid="story-chapter-mummies-and-scavenging-preservation"]')
  ).toBeVisible();
  await readSection(page, 'dakota-and-sternberg-fossils');
  await expect(page.locator('[data-testid="specimen-card-ndgs-2000"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-amnh-5060"]')).toBeVisible();
  await expect(page.locator('[data-testid^="specimen-pill-"]')).toHaveCount(0);

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});

test('mobile half-sheet list exposes accessible T. rex story link and 360px story page has zero horizontal overflow', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-touch', 'Mobile touch sheet verification');
  const { consoleErrors, failedResponses } = attachErrorCollectors(page);

  await page.goto('/?ma=70&region=western-north-america', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  const sheet = page.locator('[data-testid="region-collection-mobile"]');
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute('data-sheet-state', 'half');

  const previewStoryLink = page
    .locator('[data-testid="region-collection-mobile"] [data-testid="open-story-tyrannosaurus-rex"]');
  await expect(previewStoryLink).toBeVisible();
  await expect(previewStoryLink).toBeInViewport();
  const box = await previewStoryLink.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  await previewStoryLink.click();
  await expect(page).toHaveURL(/\/species\/tyrannosaurus-rex/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  await readSection(page, 'growing-up-and-changing-roles');
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator('[data-testid="story-warm-paper-surface"]')).toBeVisible();
  await expect(
    page.locator('[data-testid="story-chapter-growing-up-and-changing-roles"]')
  ).toBeVisible();
  const overflow360 = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow360).toBe(false);

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});

test('an explicit section wins over a legacy fragment and survives reload and locale changes', async ({ page }) => {
  const path = '/species/ankylosaurus-magniventris';
  const target = 'piecing-together-a-rare-giant';
  const card = page.getByTestId('story-chapter-' + target);
  await page.goto(path + '?section=' + target + '#chapter-tail-club-physics');
  await expect(card).toBeVisible();
  await expect(page.getByTestId('story-chapter-tail-club-physics')).toHaveCount(0);
  await page.reload();
  await expect(card).toBeVisible();
  await page.getByTestId('locale-btn-es').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(card).toBeVisible();
  await page.goto(path + '#chapter-' + target);
  await expect(card).toBeVisible();
  await page.goto(path + '?section=nonexistent');
  await expect(page.getByTestId('story-chapter-looping-airways-and-armor')).toBeVisible();
  await expect(card).toHaveCount(0);
});

test('Back restores each section’s widget and fossil link focus', async ({ page }) => {
  await page.goto('/species/tyrannosaurus-rex');
  for (const [section, widget, attribute] of [
    ['growing-up-and-changing-roles', 'growth-arc-stage-hatchling-to-adult-1', 'aria-pressed'],
    ['senses-and-soft-tissues', 'reveal-toggle-teeth-behind-scaly-lips', 'aria-expanded'],
  ]) {
    await readSection(page, section);
    await expect(page.locator('#story-heading-' + section)).toBeFocused();
    const control = page.getByTestId(widget);
    await control.click();
    await expect(control).toHaveAttribute(attribute, 'true');
    const link = page.getByTestId('story-next-fossil-record');
    await link.click();
    await expect(page).toHaveURL(/fossil-record/);
    await page.goBack();
    await expect(control).toHaveAttribute(attribute, 'true');
    await expect(link).toBeFocused();
  }
});

test('changing a legacy topic closes its evidence and same-animal search retains the caller', async ({ page }) => {
  await page.goto('/species/tyrannosaurus-rex#chapter-growing-up-and-changing-roles');
  await page.getByTestId('chapter-evidence-btn-growing-up-and-changing-roles').click();
  await expect(page.getByTestId('evidence-drawer')).toBeVisible();
  await page.evaluate(() => { location.hash = 'chapter-senses-and-soft-tissues'; });
  await expect(page.getByTestId('story-chapter-senses-and-soft-tissues')).toBeVisible();
  await expect(page.getByTestId('evidence-drawer')).toBeHidden();
  await readSection(page, 'huge-jaws-and-tiny-arms');
  await page.locator('[data-testid^="open-search-btn"]:visible').click();
  await page.getByTestId('search-input').fill('Tyrannosaurus');
  await page.getByTestId('search-result-species-tyrannosaurus-rex').click();
  await expect(page.getByTestId('story-chapter-life-and-locomotion')).toBeVisible();
  await expect(page.getByTestId('journey-return')).toHaveAttribute('href', /section=huge-jaws-and-tiny-arms/);
});
