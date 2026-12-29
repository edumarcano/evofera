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
  await expect(page.locator('header').first()).toContainText(periods[ma]);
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
      const link = page.locator('header nav a[href^="/species/"]:visible');
      await expect(link).toHaveAttribute('href', allosaurus);
      await link.click();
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
