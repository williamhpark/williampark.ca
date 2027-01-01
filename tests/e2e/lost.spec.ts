import { expect, test } from '@playwright/test';

test('a wrong address shows a way home', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const response = await page.goto('/nowhere/at-all');
  expect(response!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page flew south');
  await expect(page.getByRole('img', { name: 'A goose' })).toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  expect(await page.locator('#stage').evaluate((stage) => stage.clientHeight)).toBe(568);
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('William Park');
});
