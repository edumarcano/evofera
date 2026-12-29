import { expect, type Page } from '@playwright/test';

export async function expectImagesLoaded(page: Page) {
  // A client transition can commit before all of its local images finish loading.
  await expect.poll(() => page.evaluate(() =>
    Array.from(document.images)
      .filter(image => !(image.complete && image.naturalWidth > 0))
      .map(image => image.getAttribute('src'))
  )).toEqual([]);
}
