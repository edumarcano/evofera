import { CONTENT_REGISTRY, getSpeciesBySlug } from '@/content/registry';
import { PUBLISHED_SPECIES_BUNDLES } from '@/content/bundles';
import { readSection } from './reader';
import { expect, type Page } from '@playwright/test';
import { test } from './fossil-providers';

const exhibitions = CONTENT_REGISTRY.regions.map(({ slug, snapshotId }) => ({
  region: slug,
  ma: CONTENT_REGISTRY.snapshots.find(snapshot => snapshot.id === snapshotId)!.plateModelAgeMa,
  animals: PUBLISHED_SPECIES_BUNDLES.filter(b => b.targetRegionSlug === slug).map(b => b.speciesSlug),
}));

async function checkStory(page: Page, slug: string, ma: number, region: string, locale: string) {
  const suffix = locale === 'es' ? '&locale=es' : '';
  const origin = `fromMa=${ma}&fromRegion=${region}`;
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  const periods: Record<number, string> = locale === 'es'
    ? { 70: 'Cretácico Tardío', 150: 'Jurásico Tardío', 230: 'Triásico Tardío' }
    : { 70: 'Late Cretaceous', 150: 'Late Jurassic', 230: 'Late Triassic' };
  await expect(page.locator('main')).toContainText(periods[ma]);
  await expect(page.getByTestId('back-to-map-link')).toContainText(`${ma} Ma`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(getSpeciesBySlug(slug)!.binomialName);
  await expect(page.getByTestId('back-to-map-link')).toHaveAttribute(
    'href', `/?ma=${ma}&region=${region}${suffix}`
  );
  await expect(page.getByTestId('back-to-region-link')).toHaveAttribute(
    'href', `/ecosystems/${region}?${origin}${suffix}`
  );
  await expect(page.getByTestId('story-next-fossil-record')).toHaveAttribute(
    'href', `/fossil-record?${origin}&species=${slug}${suffix}`
  );
}

for (const locale of ['en', 'es']) {
  const suffix = locale === 'es' ? '&locale=es' : '';
  for (const origin of exhibitions) {
    test(`all stories from ${origin.ma} Ma in ${locale} use their own exhibition`, async ({ page }) => {
      const query = locale === 'en'
        ? `fromMa=${origin.ma}&fromRegion=${origin.region}`
        : `ma=${origin.ma}&region=${origin.region}`;
      for (const { ma, region, animals } of exhibitions) {
        for (const slug of animals) {
          await test.step(slug, async () => {
            await page.goto(`/species/${slug}?${query}${suffix}`, { waitUntil: 'domcontentloaded' });
            await checkStory(page, slug, ma, region, locale);
          });
        }
      }
    });
  }

  const allosaurus = `/species/allosaurus-fragilis?fromMa=150&fromRegion=morrison-basin${suffix}`;
  for (const path of ['/about?ma=70&region=western-north-america', '/about?fromMa=230', '/fossil-record']) {
    test(`Species from ${path} opens Morrison in ${locale}`, async ({ page }, info) => {
      await page.goto(path + (path.includes('?') ? suffix : suffix.replace('&', '?')));
      if (info.project.name === 'mobile-touch') await page.getByTestId('mobile-menu-btn').click();
      const link = page.locator('header nav a[href^="/species"]:visible');
      const directory = '/species' + suffix.replace('&', '?');
      await expect(link).toHaveAttribute('href', directory);
      await link.click();
      await expect(page).toHaveURL(directory);
      const animal = page.locator('main a[href^="/species/allosaurus-fragilis"]');
      await expect(animal).toHaveAttribute('href', allosaurus);
      await animal.click();
      await checkStory(page, 'allosaurus-fragilis', 150, 'morrison-basin', locale);
    });
  }

  for (const action of ['back-to-story-link', 'specimen-story-link-allosaurus-fragilis']) {
    test(`${action} follows the changed Fossils filter in ${locale}`, async ({ page }, info) => {
      await page.goto('/fossil-record?fromMa=70&fromRegion=western-north-america&species=tyrannosaurus-rex&specimen=usnm-555000' + suffix);
      await page.getByTestId('fossil-filter').selectOption('allosaurus-fragilis');
      await page.getByTestId('specimen-dir-usnm-4734').click();
      await expect(page).toHaveURL(/specimen=usnm-4734/);
      await page.getByTestId('specimen-tab-reveals').click();
      await expect(page.getByTestId(action)).toHaveAttribute('href', allosaurus.replace(suffix || /$/, '&section=neotype-and-allosaurus-species' + suffix));
      await page.getByTestId(action).click();
      await checkStory(page, 'allosaurus-fragilis', 150, 'morrison-basin', locale);
    });
  }
}

test('Eoraptor separates its age from the regional window and links to its own specimen', async ({ page }) => {
  for (const query of ['', '?ma=bogus&region=missing', '?fromMa=70&fromRegion=western-north-america']) {
    await page.goto('/species/eoraptor-lunensis' + query);
    await checkStory(page, 'eoraptor-lunensis', 230, 'ischigualasto-basin', 'en');
    await expect(page.getByTestId('back-to-region-link')).toContainText('Ischigualasto');
    await expect(page.getByTestId('story-warm-paper-surface')).toContainText('233.6–227.3 Ma');
    await expect(page.getByTestId('story-warm-paper-surface')).toContainText(
      '231.4–225.9 Ma'
    );
  await readSection(page, 'pvsj-512-window-into-the-dawn');
    await expect(page.getByTestId('inspect-specimen-pvsj-512')).toHaveAttribute(
      'href', '/fossil-record?fromMa=230&fromRegion=ischigualasto-basin&species=eoraptor-lunensis&specimen=pvsj-512'
    );
  }
});

for (const [query, age, selected] of [
  ['region=morrison-basin', 150, true],
  ['fromRegion=ischigualasto-basin', 230, true],
  ['ma=150&region=western-north-america', 150, false],
  ['ma=88&region=morrison-basin', 70, false],
  ['ma=invalid&region=western-north-america', 70, false],
  ['ma=230&region=unknown', 230, false],
] as const) {
  test(`map validates ${query}`, async ({ page }, info) => {
    await page.goto('/?' + query);
    await expect(page.getByTestId('paleomap-canvas')).toHaveAttribute('data-map-ready', 'true');
    await expect(page.getByTestId(`timeline-epoch-${age}`)).toHaveAttribute('aria-pressed', 'true');
    const layout = info.project.name === 'mobile-touch' ? 'mobile' : 'desktop';
    await expect(page.getByTestId(`region-collection-${layout}`)).toBeVisible({ visible: selected });
    if (selected) {
      const params = new URL(page.url()).searchParams;
      const region = params.get('region') ?? params.get('fromRegion');
      const drawer = page.getByTestId(`region-collection-${layout}`);
      for (const slug of exhibitions.find(item => item.region === region)!.animals) {
        await expect(drawer.getByTestId(`open-story-${slug}`)).toContainText(getSpeciesBySlug(slug)!.binomialName);
      }
    }
  });
}

test.describe('compact navigation', () => {
  test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' });
  test.skip(({ isMobile }) => !isMobile, 'Touch layout');

  test('the Spanish header leaves every return and the expanded sheet reachable', async ({ page }) => {
    const menu = page.getByTestId('mobile-menu-btn');
    for (const { animals, region } of exhibitions) {
      for (const route of [`/ecosystems/${region}`, ...animals.map(slug => '/species/' + slug)]) {
        await page.goto(route + '?locale=es');
        const link = page.getByTestId(route.startsWith('/species/') ? 'back-to-region-link' : 'back-to-map-link');
        await expect(link).toBeInViewport();
        await link.tap({ trial: true, timeout: 2000 });
        await menu.tap();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Escape');
        await expect(menu).toBeFocused();
        await expect(menu).toHaveAttribute('aria-expanded', 'false');
        await link.tap({ trial: true, timeout: 2000 });
      }
    }
    await page.goto('/?ma=70&region=western-north-america&locale=es');
    await menu.tap();
    await page.getByTestId('open-search-btn-mobile').tap();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('search-input')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('search-dialog')).toBeHidden();
    await expect(page.getByTestId('paleomap-canvas')).toHaveAttribute(
      'data-selected-region', 'western-north-america'
    );
    const toggle = page.getByTestId('mobile-sheet-toggle');
    await toggle.tap();
    await expect(toggle).toContainText('Resumen');
    await menu.tap();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await toggle.tap();
    await expect(page.getByTestId('region-collection-mobile')).toHaveAttribute('data-sheet-state', 'peek');
  });

  test('landscape menu scrolls to About and Escape restores keyboard navigation', async ({ page }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await page.goto('/species/ankylosaurus-magniventris');
    const menu = page.getByTestId('mobile-menu-btn');
    await menu.tap();
    const about = page.locator('header nav:visible a[href="/about"]');
    await about.focus();
    await expect(about).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toBeInViewport();
    expect(await page.locator(':focus').evaluate(el => {
      const rect = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    })).toBe(true);
    await menu.tap();
    await about.tap();
    await expect(page).toHaveURL('/about');
  });
});


for (const locale of ['en', 'es']) {
  const query = locale === 'es' ? '?locale=es' : '';
  test(`global navigation consistently starts a fresh browse in ${locale}`, async ({ page, isMobile }) => {
    const destinations = ['/', '/regions', '/species', '/fossil-record', '/about'];
    const routes = [
      ...destinations,
      '/ecosystems/morrison-basin',
      '/species/eoraptor-lunensis',
    ];
    for (const route of routes) {
      const filter = route === '/fossil-record' ? '?species=tyrannosaurus-rex&specimen=mor-1125' : '';
      await page.goto(route + filter + (filter ? query.replace('?', '&') : query));
      if (isMobile) await page.getByTestId('mobile-menu-btn').click();
      const links = page.locator('header nav:visible a');
      await expect(links).toHaveCount(destinations.length);
      const active = route.startsWith('/ecosystems/') ? '/regions' : route.split('/').slice(0, 2).join('/');
      for (const [index, path] of destinations.entries()) {
        const link = links.nth(index);
        if (path === '/') {
          const home = new URL(await link.evaluate(a => (a as HTMLAnchorElement).href));
          expect(home.pathname).toBe('/');
          await expect(page.locator('header a').first()).toHaveAttribute('href', home.pathname + home.search);
          expect(home.searchParams.has('region')).toBe(false);
          expect(home.searchParams.get('locale') ?? 'en').toBe(locale);
        } else {
          await expect(link).toHaveAttribute('href', path + query);
        }
        if (path === active) await expect(link).toHaveAttribute('aria-current', 'page');
        else await expect(link).not.toHaveAttribute('aria-current', 'page');
      }
    }
  });

  test(`region rows open exhibitions independently of the map in ${locale}`, async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/regions' + query);
    const row = page.getByRole('listitem').filter({ has: page.locator('#morrison-basin') });
    const links = row.getByRole('link');
    await expect(links).toHaveCount(2);
    await links.first().focus();
    await page.keyboard.press('Tab');
    await expect(links.last()).toBeFocused();
    await expect(links.last()).toHaveAttribute('href', /ma=150&region=morrison-basin/);
    await row.scrollIntoViewIfNeeded();
    const point = await row.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return { x: rect.left + 24, y: rect.top + 40 };
    });
    // Activate the card outside the dedicated Ancient Earth link.
    if (isMobile) await page.touchscreen.tap(point.x, point.y);
    else await page.mouse.click(point.x, point.y);
    await expect(page).toHaveURL('/ecosystems/morrison-basin?fromMa=150&fromRegion=morrison-basin' +
      (locale === 'es' ? '&locale=es' : ''));
    const navigation = page.locator('[data-context-links]');
    await expect(navigation.getByTestId('journey-return')).toHaveAttribute('href', '/regions' + query);
    await expect(navigation.getByTestId('back-to-map-link')).toContainText('150 Ma');
    await expect(navigation.getByTestId('open-comparison')).toHaveCount(0);
    await expect(page.getByTestId('open-comparison')).toBeVisible();
    const header = page.locator('main header');
    await expect(header).toContainText('155');
    await expect(header).toContainText('150 Ma');
    expect(await navigation.evaluate(node => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
      await header.evaluate(node => node.getBoundingClientRect().top)
    );
  });

  test(`directories survive refresh and open the selected animal and reconstruction in ${locale}`, async ({ page }) => {
    await page.goto('/species' + query);
    await page.reload();
    const animals = page.locator('main a[href^="/species/"]');
    const slugs = [...CONTENT_REGISTRY.speciesSummaries]
      .sort((a, b) => a.binomialName.localeCompare(b.binomialName, 'en')).map(s => s.slug);
    const allosaurus = page.locator('#allosaurus-fragilis');
    await expect(animals).toHaveCount(slugs.length);
    expect(await animals.evaluateAll(links => links.map(link =>
      (link as HTMLAnchorElement).pathname.split('/').pop()))).toEqual(slugs);
    const list = page.getByRole('button', { name: locale === 'es' ? 'Vista de lista' : 'List view' });
    await expect(list).toHaveAttribute('aria-pressed', 'false');
    await list.click();
    await expect(allosaurus).toContainText('Morrison');
    await page.reload();
    await expect(list).toHaveAttribute('aria-pressed', 'true');
    await expect(allosaurus).toContainText('Morrison');
    const credits = page.locator('main details').first();
    await credits.locator('summary').click();
    await expect(credits.locator('a[href*="phylopic.org"]').first()).toBeVisible();
    await credits.locator('summary').click();
    await allosaurus.click();
    await expect(page).toHaveURL(/\/species\/allosaurus-fragilis\?/);
    await expect(page.getByTestId('story-warm-paper-surface')).toBeVisible();
    await page.reload();
    await checkStory(page, 'allosaurus-fragilis', 150, 'morrison-basin', locale);
    await page.goto('/regions' + query);
    const exhibits = page.locator('main a[href^="/ecosystems/"]');
    await expect(exhibits).toHaveCount(exhibitions.length);
    for (const [i, region] of [...exhibitions].sort((a, b) => b.ma - a.ma).entries()) {
      await expect(exhibits.nth(i)).toHaveAttribute('href', new RegExp('^/ecosystems/' + region.region));
    }
    await page.locator('main a[href*="ma=150"][href*="region=morrison-basin"]').click();
    await expect(page.getByTestId('timeline-epoch-150')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('paleomap-canvas')).toHaveAttribute('data-selected-region', 'morrison-basin');
  });
}

test('switching language keeps the chapter fragment and closes the menu', async ({ page, isMobile }) => {
  const fragment = '#chapter-mixed-teeth-and-nimble-body';
  const path = '/species/eoraptor-lunensis?ma=230';
  await page.goto(path + fragment);
  if (isMobile) await page.getByTestId('mobile-menu-btn').click();
  await page.getByTestId('locale-btn-es').click();
  await expect(page).toHaveURL(path + '&locale=es' + fragment);
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  if (isMobile) await expect(page.getByTestId('mobile-menu-btn')).toHaveAttribute('aria-expanded', 'false');
});

test('remembers the last map age across independent destinations', async ({ page }, info) => {
  await page.goto('/?ma=230');
  await expect(page.getByTestId('timeline-epoch-230')).toHaveAttribute('aria-pressed', 'true');
  if (info.project.name === 'mobile-touch') await page.getByTestId('mobile-menu-btn').click();
  await page.locator('header nav a[href="/species"]:visible').click();
  await page.locator('#ankylosaurus-magniventris').click();
  await expect(page.locator('header > a').first()).toHaveAttribute('href', '/?ma=230');
  await page.locator('header > a').first().click();
  await expect(page).toHaveURL('/?ma=230');
  await expect(page.getByTestId('timeline-epoch-230')).toHaveAttribute('aria-pressed', 'true');
});

test('restores a keyboard caller across a fossil visit and language change', async ({ page }, info) => {
  await page.goto('/species');
  const row = page.locator('#ankylosaurus-magniventris');
  await row.focus();
  await row.press('Enter');
  const back = page.getByTestId('journey-return');
  await expect(back).toHaveAttribute('href', '/species');
  await readSection(page, 'piecing-together-a-rare-giant');
  const record = page.getByTestId('inspect-specimen-amnh-5895');
  await record.click();
  await expect(page).toHaveURL(/specimen=amnh-5895/);
  await page.getByTestId('locale-btn-es').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.getByTestId('specimen-chooser').selectOption('amnh-5214');
  await expect(page).toHaveURL(/specimen=amnh-5214/);
  await back.click();
  await expect(page).toHaveURL(/species\/ankylosaurus-magniventris\?.*locale=es/);
  await expect(record).toBeFocused();
  expect(new URL(page.url()).searchParams.get('section')).toBe('piecing-together-a-rare-giant');
  await back.click();
  await expect(page).toHaveURL('/species?locale=es');
  await expect(row).toBeFocused();
  await page.goForward();
  await expect(page).toHaveURL(/species\/ankylosaurus-magniventris/);
  await expect(back).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('back-to-region-link')).toBeVisible();
  await expect(back).toHaveCount(0);
});

test('repeated story visits restore their own browser entries', async ({ page }) => {
  await page.goto('/species');
  for (const slug of ['ankylosaurus-magniventris', 'allosaurus-fragilis', 'ankylosaurus-magniventris']) {
    const row = page.locator('#' + slug);
    await row.click();
    await expect(page.getByTestId('journey-return')).toBeVisible();
    expect(await page.evaluate(() => Boolean(history.state?.__NA))).toBe(true);
    await page.goBack();
    await expect(row).toBeFocused();
    expect(await page.evaluate(() => Boolean(history.state?.__NA))).toBe(true);
  }
});

test('cancelled links and new tabs do not inherit a named caller', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chrome', 'Desktop modifier keys');
  await page.goto('/species');
  const row = page.locator('#ankylosaurus-magniventris');
  await row.evaluate((el) => el.addEventListener('click', (event) => event.preventDefault(), { once: true }));
  await row.click();
  await expect(page).toHaveURL('/species');
  const [tab] = await Promise.all([page.context().waitForEvent('page'), row.click({ modifiers: ['ControlOrMeta'] })]);
  try {
    await expect(tab).toHaveURL(/species\/ankylosaurus-magniventris/);
    await expect(tab.getByTestId('back-to-region-link')).toBeVisible();
    await expect(tab.getByTestId('journey-return')).toHaveCount(0);
  } finally {
    await tab.close();
  }
  await page.locator('header nav a[href="/regions"]:visible').click();
  await expect(page).toHaveURL('/regions');
  await expect(page.getByTestId('journey-return')).toHaveCount(0);
  const region = page.locator('#western-north-america a');
  await region.click();
  await expect(page.getByTestId('journey-return')).toHaveAttribute('href', '/regions');
  await page.getByTestId('journey-return').click();
  await expect(region).toBeFocused();
});

test('same-path replacements preserve the map entry and global history', async ({ page }, info) => {
  await page.goto('/?ma=230');
  const state = () => page.evaluate(() => ({
    id: history.state?.evoferaVisitId,
    next: Boolean(history.state?.__NA),
  }));
  await expect.poll(state).toEqual({ id: expect.any(String), next: true });
  const original = await state();
  await page.getByTestId('locale-btn-es').click();
  await expect(page).toHaveURL('/?ma=230&locale=es');
  await expect.poll(state).toEqual(original);
  await page.getByTestId('timeline-epoch-150').click();
  await expect(page).toHaveURL('/?ma=150&locale=es');
  await expect.poll(state).toEqual({ id: expect.any(String), next: true });
  expect((await state()).id).not.toEqual(original.id);
  if (info.project.name === 'mobile-touch') await page.getByTestId('mobile-menu-btn').click();
  await page.locator('header nav a[href^="/regions"]:visible').click();
  await expect(page).toHaveURL('/regions?locale=es');
  await page.goBack();
  await expect(page).toHaveURL('/?ma=150&locale=es');
  await page.goBack();
  await expect(page).toHaveURL('/?ma=230&locale=es');
  await expect.poll(state).toEqual(original);
});

test('returns to the exact related card and keeps chapter jumps in one visit', async ({ page }) => {
  await page.goto('/species');
  const row = page.locator('#edmontosaurus-annectens');
  await row.click();
  await readSection(page, 'floodplains-and-predator-encounters');
  const related = page.getByTestId('related-story-tyrannosaurus-rex');
  await expect(page.getByTestId('ecology-link-tyrannosaurus-rex')).toBeAttached();
  await related.click();
  await expect(page).toHaveURL(/species\/tyrannosaurus-rex/);
  const back = page.getByTestId('journey-return');
  await back.click();
  await expect(related).toBeFocused();
  await readSection(page, 'dakota-and-sternberg-fossils');
  await expect(page).toHaveURL(/section=dakota-and-sternberg-fossils/);
  await expect(page.locator('[id="chapter-dakota-and-sternberg-fossils"] :focus, [id="chapter-dakota-and-sternberg-fossils"]:focus')).toHaveCount(1);
  await expect(back).toHaveAttribute('href', '/species');
  await page.goBack();
  await expect(row).toBeFocused();
});

for (const action of ['named', 'back']) {
  test(`search resets edited results and restores the selected result via ${action}`, async ({ page }, info) => {
    const mobile = info.project.name === 'mobile-touch';
    if (mobile) await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/?ma=230' + (mobile ? '&locale=es' : ''));
    const opener = page.getByTestId(mobile ? 'open-search-btn-mobile' : 'open-search-btn');
    await opener.click();
    const input = page.getByTestId('search-input');
    const list = page.getByTestId('search-results');
    await input.fill('a');
    await list.evaluate(el => { el.scrollTop = 1100; });
    await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await input.press('m');
    await expect(input).toHaveValue('am');
    await expect.poll(() => list.evaluate(el => el.scrollTop)).toBe(0);
    await expect(list.locator('[data-testid^="search-result-"]').first()).toBeInViewport();
    await input.fill('a');
    const result = page.getByTestId('search-result-species-allosaurus-fragilis');
    await result.scrollIntoViewIfNeeded();
    const top = await list.evaluate(el => el.scrollTop);
    await result.click();
    await expect(page).toHaveURL(/species\/allosaurus-fragilis\?fromMa=150&fromRegion=morrison-basin/);
    const back = page.getByTestId('journey-return');
    await expect(back).toContainText(mobile ? 'resultados de búsqueda' : 'search results');
    if (action === 'named') await back.click();
    else await page.goBack();
    await expect(input).toHaveValue('a');
    await expect(result).toBeFocused();
    await expect.poll(() => list.evaluate(el => el.scrollTop)).toBe(top);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('search-dialog')).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.getByTestId('timeline-epoch-230')).toHaveAttribute('aria-pressed', 'true');
    await opener.click();
    await expect(input).toHaveValue('');
  });
}

test('keyboard search opens a compact catalog ID and keeps terms private', async ({ page }) => {
  await page.goto('/about?locale=es');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.keyboard.press('Control+k');
  const input = page.getByTestId('search-input');
  await expect(input).toBeFocused();
  await input.fill('AMNH5895');
  await expect(page.getByTestId('search-result-specimens-amnh-5895')).toBeInViewport();
  await input.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/fossil-record\?.*specimen=amnh-5895/);
  await expect(page).not.toHaveURL(/AMNH5895/i);
  await expect(page.getByTestId('specimen-tabpanel-found')).toBeVisible();
});

test('header controls stay reachable when root text doubles', async ({ page }) => {
  await page.goto('/species?locale=es');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  for (const width of [320, 360, 1024]) {
    await page.setViewportSize({ width, height: 740 });
    const compact = width < 1024;
    await expect(page.getByTestId(compact ? 'open-search-btn-mobile' : 'open-search-btn')).toBeVisible();
    await expect(page.getByTestId('locale-btn-en')).toBeVisible();
    if (compact) await expect(page.getByTestId('mobile-menu-btn')).toBeVisible();
    else await expect(page.locator('header nav:visible a:visible')).toHaveCount(5);
    await expect(page.locator('header > a')).toBeVisible();
    const covered = await page.locator('header a:visible, header button:visible').evaluateAll(controls =>
      controls.filter(control => {
        const r = control.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth || r.width < 44 || r.height < 44 ||
          !control.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }).map(control => control.getAttribute('aria-label') ?? control.textContent)
    );
    expect(covered).toEqual([]);
  }
});
