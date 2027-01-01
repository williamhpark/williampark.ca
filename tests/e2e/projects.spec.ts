import { expect, test } from '@playwright/test';
import { projects } from '../../src/data/projects';

const withProjects = 'http://localhost:4322/';

test.beforeEach(async ({ page }) => {
  await page.route('https://visits.example/**', (route) => route.fulfill());
  page.on('pageerror', (error) => {
    throw error;
  });
  page.on('console', (message) => {
    if (message.type() === 'error') throw new Error(message.text());
  });
});

test('projects are left out of the site by default', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'What has he built?' })).toHaveCount(0);
  await page.goto('/#projects');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const script = await page.locator('script[src]').getAttribute('src');
  const shipped = (await page.content()) + (await (await request.get(script!)).text());
  expect(shipped).not.toContain('Project 1');
  expect(shipped).not.toContain('Clearing the workbench');
});

test('the projects prompt opens the projects page', async ({ page }) => {
  await page.goto(withProjects);
  await page.getByRole('button', { name: 'What has he built?' }).click();
  await expect(page.getByRole('heading', { name: 'A few things I’ve built' })).toBeInViewport();
  await expect(page.locator('.projects li')).toHaveCount(projects.length);
  await expect(page.locator('.placeholder')).toHaveCount(
    projects.filter(({ links }) => links.length === 0).length,
  );
});

test('projects fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`${withProjects}#projects`);
  await expect(page.locator('.projects')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
});
