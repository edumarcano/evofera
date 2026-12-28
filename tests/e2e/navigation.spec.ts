import { expect, type Page } from '@playwright/test';
import { test } from './fossil-providers';

const exhibitions = [
  {
    ma: 70,
    region: 'western-north-america',
    animals: ['ankylosaurus-magniventris', 'edmontosaurus-annectens', 'triceratops-horridus', 'tyrannosaurus-rex'],
  },
  { ma: 150, region: 'morrison-basin', animals: ['allosaurus-fragilis', 'stegosaurus-stenops'] },
  { ma: 230, region: 'ischigualasto-basin', animals: ['eoraptor-lunensis', 'herrerasaurus-ischigualastensis'] },
] as const;

async function checkStory(page: Page, slug: string, ma: 70 | 150 | 230, region: string, locale: string) {
  const suffix = locale === 'es' ? '&locale=es' : '';
  const origin = `fromMa=${ma}&fromRegion=${region}`;
  await expect(page.locator('html')).toHaveAttribute('lang', locale);
  const periods = locale === 'es'
    ? { 70: 'Cretácico Tardío', 150: 'Jurásico Tardío', 230: 'Triásico Tardío' }
    : { 70: 'Late Cretaceous', 150: 'Late Jurassic', 230: 'Late Triassic' };
  await expect(page.locator('main')).toContainText(periods[ma]);
  await expect(page.getByTestId('back-to-map-link')).toContainText(`${ma} Ma`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(slug.replace('-', ' '), {
    ignoreCase: true,
  });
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
      if (info.project.name === 'mobile-touch') {
        await page.getByTestId('mobile-fossil-sheet-toggle').click();
        await page.getByTestId('mobile-fossil-sheet-toggle').click();
      }
      await page.getByTestId('filter-species-allosaurus-fragilis').click();
      await expect(page).toHaveURL(/specimen=usnm-4734/);
      await page.getByTestId('specimen-tab-reveals').click();
      await expect(page.getByTestId(action)).toHaveAttribute('href', allosaurus);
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
    await expect(page.getByTestId('story-warm-paper-surface').locator('header:has(h1)')).toContainText(
      '231.4–225.9 Ma'
    );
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
    // Tap the map thumbnail, away from both text links.
    if (isMobile) await page.touchscreen.tap(point.x, point.y);
    else await page.mouse.click(point.x, point.y);
    await expect(page).toHaveURL('/ecosystems/morrison-basin?fromMa=150&fromRegion=morrison-basin' +
      (locale === 'es' ? '&locale=es' : ''));
  });

  test(`directories survive refresh and open the selected animal and reconstruction in ${locale}`, async ({ page }) => {
    await page.goto('/species' + query);
    await page.reload();
    const animals = page.locator('main a[href^="/species/"]');
    const slugs = exhibitions.flatMap(e => [...e.animals]).sort();
    await expect(animals).toHaveCount(slugs.length);
    expect(await animals.evaluateAll(links => links.map(link =>
      (link as HTMLAnchorElement).pathname.split('/').pop()))).toEqual(slugs);
    const credits = page.locator('main details').first();
    await credits.locator('summary').click();
    await expect(credits.locator('a[href*="phylopic.org"]').first()).toBeVisible();
    await credits.locator('summary').click();
    await animals.first().click();
    await expect(page).toHaveURL(/\/species\/allosaurus-fragilis\?/);
    await expect(page.getByTestId('story-warm-paper-surface')).toBeVisible();
    await page.reload();
    await checkStory(page, slugs[0], 150, 'morrison-basin', locale);
    await page.goto('/regions' + query);
    const exhibits = page.locator('main a[href^="/ecosystems/"]');
    await expect(exhibits).toHaveCount(3);
    for (const [i, region] of [...exhibitions].reverse().entries()) {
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
