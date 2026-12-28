import { expect, type Page } from '@playwright/test';

export async function readSection(page: Page, id: string) {
  const bar = page.getByTestId('story-chapter-jump-nav');
  await expect(bar).toBeVisible();
  const select = page.getByTestId('story-section-select');
  if (await select.isVisible()) await select.selectOption(id);
  else await page.getByTestId('story-section-' + id).click();
  await expect(page.getByTestId('story-chapter-' + id)).toBeVisible();
  await expect(page.locator('[id^="chapter-"][data-testid^="story-chapter-"]')).toHaveCount(1);
}
