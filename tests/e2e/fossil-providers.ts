import { expect, test as base } from '@playwright/test';

const styleUrl = 'https://tiles.openfreemap.org/styles/positron';
const tileUrl = 'https://tiles.macrostrat.org/carto/**/*.png';
const headers = { 'access-control-allow-origin': '*' };
const raster = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

export const test = base.extend<{ providerFailure: 'style' | 'overlay' | null }>({
  providerFailure: [null, { option: true }],
  page: async ({ page, providerFailure, baseURL }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('response', (response) => {
      if (response.url().startsWith(baseURL + '/') && response.status() >= 400) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const url = message.location().url;
      if (providerFailure === 'style' && url === styleUrl) return;
      if (providerFailure === 'overlay' && url.startsWith('https://tiles.macrostrat.org/carto/')) return;
      errors.push(message.text());
    });

    await page.route(styleUrl, (route) =>
      providerFailure === 'style'
        ? route.abort()
        : route.fulfill({
            headers,
            json: {
              version: 8,
              sources: {},
              layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#f5f1e9' } }],
            },
          })
    );
    await page.route(tileUrl, (route) =>
      providerFailure === 'overlay'
        ? route.abort()
        : route.fulfill({ headers, contentType: 'image/png', body: raster })
    );
    await use(page);
    expect(errors).toEqual([]);
  },
});
