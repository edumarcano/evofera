import { expect, test, type Page } from '@playwright/test';

function attachErrorCollectors(page: Page) {
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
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

  // Verify T. rex curated chapters render
  await expect(
    page.locator('[data-testid="story-chapter-growth-and-nanotyrannus-debate"]')
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="story-chapter-jaw-architecture-and-osteophagy"]')
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="story-chapter-hell-creek-predator-prey-web"]')
  ).toBeVisible();
  await expect(
    page.locator('[data-testid="story-chapter-observed-vs-reconstructed-rex"]')
  ).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-usnm-555000"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-fmnh-pr-2081"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-mor-1125"]')).toBeVisible();
  await expect(page.locator('[data-testid^="specimen-pill-"]')).toHaveCount(0);

  // Verify T. rex visual-first pilot widgets, interactive toggles, jump strip, and explore-next bridge
  await expect(page.locator('[data-testid="story-wow-fact"]')).toBeVisible();
  await expect(page.locator('[data-testid="story-quick-stats"]')).toBeVisible();
  await expect(page.locator('[data-testid="story-chapter-jump-nav"]')).toBeVisible();
  await expect(page.locator('[data-testid="widget-scale-comparison-trex-adult-mass-vs-car"]')).toBeVisible();
  await expect(page.locator('[data-testid="widget-range-meter-trex-bite-force-models"]')).toContainText('8.5–34.5 kN');
  await expect(page.locator('[data-testid="widget-completeness-matrix-trex-adult-anatomy-overview"]')).toBeVisible();
  await expect(page.locator('[data-testid="story-explore-next"]')).toBeVisible();

  const bRexToggle = page.locator('[data-testid="reveal-toggle-trex-b-rex-bonus"]');
  await expect(bRexToggle).toHaveAttribute('aria-expanded', 'false');
  await bRexToggle.click();
  await expect(bRexToggle).toHaveAttribute('aria-expanded', 'true');

  const debateStage = page.locator('[data-testid="growth-arc-stage-trex-growth-curve-1"]');
  await debateStage.click();
  await expect(debateStage).toHaveAttribute('aria-pressed', 'true');

  // Open T. rex Nanotyrannus debate chapter Evidence Drawer & verify DOI citations
  await page.click('[data-testid="chapter-evidence-btn-growth-and-nanotyrannus-debate"]');
  const drawer = page.locator('[data-testid="evidence-drawer"]');
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('[data-testid="evidence-drawer-scientific"]')).toBeVisible();
  await expect(drawer.getByText(/Zanno.*Napoli.*2025/).first()).toBeVisible();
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
  const triceratopsLink = page.locator('[data-testid="ecology-link-triceratops-horridus"]');
  await triceratopsLink.scrollIntoViewIfNeeded();
  await triceratopsLink.click();

  await expect(page).toHaveURL(/\/species\/triceratops-horridus/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);
  await expect(page.getByRole('heading', { level: 1, name: 'Triceratops horridus' })).toBeVisible();
  await expect(page.locator('[data-testid="story-fallback-notice"]')).toHaveCount(0);
  await expect(
    page.locator('[data-testid="story-chapter-squamosal-lesions-and-combat"]')
  ).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-usnm-2100"]')).toBeVisible();
  await expect(page.locator('[data-testid^="specimen-pill-"]')).toHaveCount(0);

  // Open Triceratops squamosal evidence drawer & verify Farke DOI citation
  await page.click('[data-testid="chapter-evidence-btn-squamosal-lesions-and-combat"]');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(/Farke.*2009/).first()).toBeVisible();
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
  await expect(
    page.locator('[data-testid="story-chapter-mummies-and-scavenging-preservation"]')
  ).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-ndgs-2000"]')).toBeVisible();
  await expect(page.locator('[data-testid="specimen-card-amnh-5060"]')).toBeVisible();
  await expect(page.locator('[data-testid^="specimen-pill-"]')).toHaveCount(0);

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});

test('mobile half-sheet carousel exposes accessible T. rex story link and 360px story page has zero horizontal overflow', async ({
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

  const carouselStoryLink = page
    .locator('[data-testid="mobile-species-carousel"] [data-testid="open-story-tyrannosaurus-rex"]');
  await expect(carouselStoryLink).toBeVisible();
  await expect(carouselStoryLink).toBeInViewport();
  const box = await carouselStoryLink.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThanOrEqual(44);

  await carouselStoryLink.click();
  await expect(page).toHaveURL(/\/species\/tyrannosaurus-rex/);
  await expect(page).toHaveURL(/fromMa=70/);
  await expect(page).toHaveURL(/fromRegion=western-north-america/);

  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.locator('[data-testid="story-warm-paper-surface"]')).toBeVisible();
  await expect(
    page.locator('[data-testid="story-chapter-growth-and-nanotyrannus-debate"]')
  ).toBeVisible();
  const overflow360 = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(overflow360).toBe(false);

  expect(consoleErrors).toEqual([]);
  expect(failedResponses).toEqual([]);
});
