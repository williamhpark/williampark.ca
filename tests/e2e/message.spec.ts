import { expect, test, type Page } from '@playwright/test';

const site = 'http://localhost:4322/#contact';

const REAL_DOMAIN = { Status: 0, Answer: [{ type: 15, data: '10 mx.b.co.' }] };
const turnstile = (outcome: string) => `window.turnstile = {
  render(_, options) { setTimeout(() => ${outcome}); return 'widget'; },
  remove() {},
};`;
const PERSON = turnstile(`options.callback('token')`);
const BOT = turnstile(`options['error-callback']('600010')`);

async function open(page: Page, dns: object, check = PERSON) {
  const sent: string[] = [];
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  await page.route('https://dns.google/**', (route) => route.fulfill({ headers, json: dns }));
  await page.route('https://forms.example/**', (route) => {
    if (route.request().method() === 'POST') sent.push(route.request().postData() ?? '');
    return route.fulfill({ headers, json: {} });
  });
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: check }),
  );
  await page.goto(site);
  await page.getByLabel('Message to William').fill('Hello');
  return sent;
}

test('a message from a real domain is sent', async ({ page }) => {
  const sent = await open(page, REAL_DOMAIN);
  await page.getByLabel('Your email').fill('a@b.co');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('log')).toContainText('Sent. William will reply to a@b.co.');
  expect(sent).toEqual(['{"email":"a@b.co","message":"Hello","cf-turnstile-response":"token"}']);
});

test('a message from a made-up domain is refused and kept', async ({ page }) => {
  const sent = await open(page, { Status: 3 });
  await page.getByLabel('Your email').fill('a@asdfqwer.co');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert')).toContainText('asdfqwer.co doesn’t accept email');
  await expect(page.getByLabel('Message to William')).toHaveValue('Hello');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  expect(sent).toEqual([]);
});

test('a message is refused and kept when the check for bots fails', async ({ page }) => {
  const sent = await open(page, REAL_DOMAIN, BOT);
  await page.getByLabel('Your email').fill('a@b.co');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert')).toContainText('The check that you’re a person didn’t work');
  await expect(page.getByLabel('Message to William')).toHaveValue('Hello');
  expect(sent).toEqual([]);
});

test('the check for bots only loads when a message is sent', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await open(page, REAL_DOMAIN);
  expect(requests.filter((url) => url.includes('challenges.cloudflare.com'))).toEqual([]);
});
