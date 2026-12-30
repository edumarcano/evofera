import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';

test('the exported site advertises the same favicon sizes as the brand kit', async ({ page, request }) => {
  await page.goto('/about');
  const kit = unzipSync(await (await request.get('/evofera-brand.zip')).body());
  await expect(page.locator('link[rel="icon"]')).toHaveCount(3);
  for (const size of [16, 32, 48, 180]) {
    const rel = size === 180 ? 'apple-touch-icon' : 'icon';
    const name = `favicon-${size}.png`;
    const link = page.locator(`link[rel="${rel}"][sizes="${size}x${size}"]`);
    await expect(link).toHaveAttribute('href', '/' + name);
    const png = await (await request.get('/' + name)).body();
    expect(png.equals(kit[name])).toBe(true);
    expect(await link.evaluate(async element => {
      const image = new Image();
      image.src = (element as HTMLLinkElement).href;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    })).toEqual([size, size]);
  }
});
