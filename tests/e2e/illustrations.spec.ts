import { expect } from '@playwright/test';
import { test } from './fossil-providers';

for (const es of [false, true]) {
  test(`switches artwork without leaving the story and credits both licenses (${es ? 'es' : 'en'})`, async ({ page }) => {
    await page.goto('/species/ankylosaurus-magniventris' + (es ? '?locale=es' : ''));
    const header = page.locator('#story-opening');
    const hero = header.locator('figure img').first();
    const original = '/media/originals/ankylosaurus-magniventris.webp';
    const scene = '/media/species/ankylosaurus-magniventris.webp';
    await expect(header).toContainText('Emily Willoughby');
    await expect(hero).toHaveAttribute('src', scene);
    const toggle = header.getByRole('button', { name: es ? 'Ver original' : 'View original' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(hero).toHaveAttribute('src', original);
    await hero.evaluate((img: HTMLImageElement) => img.decode());
    await expect(header.locator('[data-media-origin]')).toHaveCount(0);
    const back = header.getByRole('button', { name: es ? 'Ver escena' : 'View scene' });
    await expect(back).toBeFocused();
    await back.click();
    await expect(hero).toHaveAttribute('src', scene);
    await expect(header.locator('[data-media-origin]')).toHaveText(es ? 'Adaptación generada con IA' : 'AI-generated adaptation');
    const section = page.getByRole('region', { name: es ? 'Detrás de la ilustración' : 'Behind the illustration' });
    await section.locator('summary').click();
    await expect(section).toContainText('FunkMonk');
    await expect(section.getByRole('link', { name: /Stegosaurus/ })).toHaveAttribute('href', '/media/species/stegosaurus-stenops.webp');
    await expect(section.getByRole('link', { name: /Fred Wierum/ })).toHaveAttribute('href',
      'https://commons.wikimedia.org/wiki/File:Stegosaurus_stenops_Life_Reconstruction.png');
    for (const version of ['3.0', '4.0']) {
      await expect(section.locator(`a[href="https://creativecommons.org/licenses/by-sa/${version}/"]`)).toBeVisible();
    }
    await expect(section.locator('a[href$="Ankylosaurus_magniventris_reconstruction.png"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
