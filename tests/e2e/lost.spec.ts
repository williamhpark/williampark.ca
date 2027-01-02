import { expect, test } from '@playwright/test';

const lost = '/nowhere/at-all';
const heading = 'There’s no page here';

test('a wrong address shows a way home', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const response = await page.goto(lost);
  expect(response!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  await expect(page.getByRole('button', { name: 'Power' })).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('William Park');
});

test('the power button turns the machine on, but there is still no page', async ({ page }) => {
  await page.goto(lost);
  const power = page.getByRole('button', { name: 'Power' });
  await power.click();
  await expect(power).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('status')).toHaveText('Nope, still nothing here.');
  await power.click();
  await expect(power).toHaveAttribute('aria-pressed', 'false');
});

test('the not-found page is readable without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(`http://localhost:4321${lost}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
  await page.close();
});
