import { expect, test, type Page } from '@playwright/test';

const site = 'http://localhost:4322/';

async function open(page: Page, path = '') {
  const counted: URLSearchParams[] = [];
  await page.route('https://visits.example/**', (route) => {
    counted.push(new URL(route.request().url()).searchParams);
    return route.fulfill();
  });
  await page.goto(site + path);
  return { counted, names: () => counted.map((query) => query.get('p')) };
}

test('a visit is counted once, with where it came from', async ({ page }) => {
  const { counted, names } = await open(page, '?ref=resume');
  await expect.poll(names).toEqual(['/']);
  expect(counted[0]!.get('q')).toBe('?ref=resume');
});

test('questions, buttons, and links are counted', async ({ page }) => {
  const { names } = await open(page);
  await page.getByRole('button', { name: 'Where did he go to school?' }).click();
  await page.getByRole('button', { name: 'Honk' }).click();
  await page.getByRole('button', { name: 'Can I send him a message?' }).click();
  await page.locator('#linkedin').evaluate((link) => link.removeAttribute('href'));
  await page.locator('#linkedin').click();
  await expect
    .poll(names)
    .toEqual(['/', 'question: school', 'button: honk', 'question: contact', 'link: linkedin']);
});

async function sendMessage(page: Page, { person = true, formStatus = 200 } = {}) {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.route('https://dns.google/**', (route) =>
    route.fulfill({ headers, json: { Status: 0, Answer: [{ type: 15, data: '10 mx.b.co.' }] } }),
  );
  await page.route('https://forms.example/**', (route) =>
    route.fulfill({
      headers,
      status: route.request().method() === 'POST' ? formStatus : 200,
      json: {},
    }),
  );
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile = {
        render(_, options) {
          setTimeout(() => options['${person ? 'callback' : 'error-callback'}']('token'));
          return 'widget';
        },
        remove() {},
      };`,
    }),
  );
  const { counted, names } = await open(page, '#contact');
  await page.getByLabel('Your email').fill('someone@b.co');
  await page.getByLabel('Message to William').fill('A private note');
  await page.getByRole('button', { name: 'Send message' }).click();
  return { counted, names };
}

for (const [result, options] of Object.entries({
  'message sent': {},
  'message failed: bot check': { person: false },
  'message failed: form service': { formStatus: 500 },
})) {
  test(`"${result}" is counted, without what the message says`, async ({ page }) => {
    const { counted, names } = await sendMessage(page, options);
    await expect.poll(names).toEqual(['/', result]);
    expect(counted.join()).not.toMatch(/someone|private/);
  });
}

test('the page still works when counting is blocked', async ({ page }) => {
  await page.route('https://visits.example/**', (route) => route.abort());
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.goto(site);
  await page.getByRole('button', { name: 'Where did he go to school?' }).click();
  await expect(page.getByRole('heading', { name: 'University of Waterloo' })).toBeVisible();
  expect(errors).toEqual([]);
});
