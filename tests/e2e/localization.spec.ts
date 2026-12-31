import { CONTENT_REGISTRY } from '@/content/registry';
import { expectImagesLoaded } from './images';
import { expect, type Page } from '@playwright/test';
import { test } from './fossil-providers';

async function assertLayoutAndTargets(page: Page, isMobile: boolean) {
  const smallTargets = await page
    .locator(
      'main a:visible, main button:visible, aside a:visible, aside button:visible, header a:visible, header button:visible'
    )
    .evaluateAll((els) =>
      els
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            testId: el.getAttribute('data-testid') || '',
            text: el.textContent?.trim() || el.getAttribute('aria-label') || 'unknown',
            width: r.width,
            height: r.height,
          };
        })
        .filter((item) => item.width < 44 || item.height < 44)
    );
  expect(smallTargets).toEqual([]);

  await expectImagesLoaded(page);

  if (isMobile) {
    await page.setViewportSize({ width: 360, height: 740 });
    const overflow360 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow360).toBe(false);
    await page.setViewportSize({ width: 390, height: 844 });
  } else {
    await page.setViewportSize({ width: 1440, height: 900 });
    const overflow1440 = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow1440).toBe(false);
  }
}

test('switches EN -> ES from header, syncs <html lang="es">, persists ?locale=es across all routes and SearchDialog, and satisfies layout/touch checks', async ({
  page,
}, testInfo) => {
  const isMobile = testInfo.project.name === 'mobile-touch';

  // 1. Land on default 70 Ma map in English and switch to Spanish via header toggle
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('locale-btn-es')).toHaveAccessibleName(/Spanish|Español/i);
  await expect(page.getByTestId('locale-btn-en')).toBeHidden();

  await page.click('[data-testid="locale-btn-es"]');
  await expect(page).toHaveURL(/locale=es/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByTestId('locale-btn-en')).toHaveAccessibleName(/inglés|English/i);
  await expect(page.getByTestId('locale-btn-es')).toBeHidden();
  await expect(page.locator('[data-testid="explore-laramidia-pill"]')).toContainText('Oeste de Norteamérica');
  await assertLayoutAndTargets(page, isMobile);

  // 2. Switch across 70 -> 150 -> 230 Ma preserving ?locale=es
  await page.click('[data-testid="timeline-epoch-150"]');
  await expect(page).toHaveURL(/ma=150/);
  await expect(page).toHaveURL(/locale=es/);
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });

  await page.click('[data-testid="timeline-epoch-230"]');
  await expect(page).toHaveURL(/ma=230/);
  await expect(page).toHaveURL(/locale=es/);
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });

  // Switch back to 70 Ma and select Western North America
  await page.click('[data-testid="timeline-epoch-70"]');
  await expect(page).toHaveURL(/ma=70/);
  await expect(page).toHaveURL(/locale=es/);
  await page.waitForSelector('[data-testid="paleomap-canvas"][data-map-ready="true"]', {
    timeout: 15_000,
  });
  await page.click('[data-testid="explore-laramidia-pill"]');
  await expect(page).toHaveURL(/region=western-north-america/);
  await expect(page).toHaveURL(/locale=es/);

  if (isMobile) {
    const sheet = page.locator('[data-testid="region-collection-mobile"]');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('data-sheet-state', 'half');
    await page.click('[data-testid="mobile-sheet-toggle"]'); // Half -> Expanded
    await expect(page.locator('[data-testid="open-exhibition-mobile"]')).toContainText(
      'Abrir exhibición regional completa'
    );
    await page.click('[data-testid="open-exhibition-mobile"]');
  } else {
    const drawer = page.locator('[data-testid="region-collection-desktop"]');
    await expect(drawer).toBeVisible();
    await expect(page.locator('[data-testid="open-exhibition-desktop"]')).toContainText(
      'Abrir exhibición regional completa'
    );
    await page.click('[data-testid="open-exhibition-desktop"]');
  }

  // 3. /ecosystems/western-north-america with ?locale=es
  await expect(page).toHaveURL(/\/ecosystems\/western-north-america/);
  await expect(page).toHaveURL(/locale=es/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByTestId('exhibition-species-grid')).toContainText('Adaptación generada con IA');
  await expect(page.locator('[data-testid="open-story-tyrannosaurus-rex"]')).toContainText(
    'Leer historia'
  );
  // Open gallery Evidence & Credits to verify >= 44x44 citation link touch targets
  await page.click('[data-testid="species-evidence-toggle-tyrannosaurus-rex"]');
  const evidencePanel = page.getByTestId('evidence-drawer');
  await expect(evidencePanel).toContainText('CC BY-SA 4.0');
  await expect(evidencePanel).toBeVisible();
  await expect(evidencePanel).toContainText('El agregado suministrado de PBDB informa 70 apariciones');
  await expect(evidencePanel).toContainText('Paleoarte original de Steveoc 86');
  await expect(evidencePanel).not.toContainText('[object Object]');
  await assertLayoutAndTargets(page, isMobile);

  await page.getByTestId('close-evidence-drawer-btn').click();
  await expect(page.getByTestId('species-evidence-toggle-tyrannosaurus-rex')).toBeFocused();

  // 4. /species/tyrannosaurus-rex with ?locale=es + EvidenceDrawer
  await page.click('[data-testid="open-story-tyrannosaurus-rex"]');
  await expect(page).toHaveURL(/\/species\/tyrannosaurus-rex/);
  await expect(page).toHaveURL(/locale=es/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('[data-testid="species-evidence-btn"]')).toContainText(
    'Evidencia y créditos del expediente'
  );
  await page.click('[data-testid="species-evidence-btn"]');
  const evidenceDrawer = page.locator('[data-testid="evidence-drawer"]');
  await expect(evidenceDrawer).toBeVisible();
  await expect(evidenceDrawer).toContainText('Evidencia y procedencia de medios');
  await expect(evidenceDrawer).toContainText('El agregado suministrado de PBDB informa 70 apariciones');
  await expect(evidenceDrawer).toContainText('Paleoarte original de Steveoc 86');
  await expect(evidenceDrawer).toContainText('Evofera usó IA para reinterpretar el animal');
  await expect(evidenceDrawer).toContainText('Jack Mayer Wood vía PhyloPic (CC BY 3.0).');
  await expect(evidenceDrawer).not.toContainText('[object Object]');
  await page.click('[data-testid="close-evidence-drawer-btn"]');
  await expect(evidenceDrawer).toBeHidden();
  await assertLayoutAndTargets(page, isMobile);

  // 5. SearchDialog in Spanish -> navigate to /fossil-record preserving ?locale=es
  const searchBtnSelector = isMobile
    ? '[data-testid="open-search-btn-mobile"]'
    : '[data-testid="open-search-btn"]';
  await page.click(searchBtnSelector);
  const searchDialog = page.locator('[data-testid="search-dialog"]');
  await expect(searchDialog).toBeVisible();
  await expect(searchDialog).toContainText('Buscar en el Atlas Evofera');
  await page.keyboard.press('Tab');
  await expect(
    searchDialog.evaluate((el) => el.contains(document.activeElement))
  ).resolves.toBe(true);
  await page.keyboard.press('Escape');
  await expect(searchDialog).toBeHidden();
  await page.click(searchBtnSelector);
  await expect(searchDialog).toBeVisible();
  await page.fill('[data-testid="search-input"]', 'Sue');
  await page.click('[data-testid="search-result-specimens-fmnh-pr-2081"]');

  // 6. /fossil-record with ?locale=es
  await expect(page).toHaveURL(/\/fossil-record/);
  await expect(page).toHaveURL(/specimen=fmnh-pr-2081/);
  await expect(page).toHaveURL(/locale=es/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.getByTestId('fossil-map-canvas')).toHaveCount(0);
  await expect(page.locator('[data-testid="specimen-tab-found"]')).toContainText('Qué se encontró');
  await assertLayoutAndTargets(page, isMobile);

  // 7. /about with ?locale=es and toggle back ES -> EN
  await page.goto('/about?locale=es', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('[data-testid="about-provenance-directory"]')).toContainText(
    'Fuentes, licencias y estándares de evidencia'
  );
  await expect(page.locator('[data-testid="about-snapshots-section"]')).toContainText(
    'Modelos Paleodigitales de Elevación PALEOMAP (Mapa 17'
  );
  await expect(page.locator('[data-testid="about-media-section"]')).toContainText(
    'FunkMonk revisó la cabeza y la coraza.'
  );
  await expect(page.locator('main')).not.toContainText('[object Object]');
  await assertLayoutAndTargets(page, isMobile);

  await page.click('[data-testid="locale-btn-en"]');
  await expect(page).not.toHaveURL(/locale=/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-testid="about-provenance-directory"]')).toContainText(
    'Sources, Licensing & Evidence Standards'
  );
});

test('opening a credit link reveals its group and puts the record in view', async ({ page }, info) => {
  const path = info.project.name === 'mobile-touch' ? '/about?locale=es' : '/about';
  await page.goto(path + '#media-wikimedia-file-ankylosaurus-magniventris-reconstruction-png');
  await expect(page.locator('#media-ankylosaurus-magniventris-paleoart')).toBeFocused();
  await page.goto(path + '#specimen-amnh-5895');
  await expect(page.locator('#specimen-amnh-5895')).toBeFocused();
  for (const [prefix, records] of [
    ['map-', CONTENT_REGISTRY.snapshots],
    ['media-', CONTENT_REGISTRY.mediaAssets],
    ['specimen-', CONTENT_REGISTRY.specimens],
  ] as const) {
    const entries = page.locator('main [id^="' + prefix + '"]').filter({ has: page.locator('a[href^="#' + prefix + '"]') });
    await expect(entries).toHaveCount(records.length);
    const ids = await entries.evaluateAll(nodes => nodes.map(node => node.id));
    expect([...ids].sort()).toEqual(records.map(record => prefix + record.id).sort());
    for (const id of ids) {
      await page.evaluate(value => { location.hash = value; }, id);
      const entry = page.locator('[id="' + id + '"]');
      await expect(entry).toBeFocused();
      await expect(entry).toBeInViewport();
      if (prefix === 'specimen-') {
        const href = await entry.locator('a[href^="/fossil-record"]').first().getAttribute('href');
        expect(new URL(href!, page.url()).searchParams.get('specimen')).toBe(id.slice(prefix.length));
      }
    }
  }
  await page.reload();
  await expect(page.locator('main :focus')).toBeInViewport();
});

test('returning from a fossil reopens its About credit group', async ({ page }) => {
  await page.goto('/about?locale=es');
  const link = page.getByTestId('about-record-amnh-5895');
  const group = page.locator('details').filter({ has: link });
  await group.locator('summary').click();
  await link.click();
  await expect(page.getByTestId('specimen-chooser')).toHaveValue('amnh-5895');
  await page.getByTestId('journey-return').click();
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
});
