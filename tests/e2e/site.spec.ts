import { expect, test } from '@playwright/test';
import { email, prompts, type SceneId } from '../../src/data/prompts';

const headings: Partial<Record<SceneId, string>> = {
  work: 'I work on infrastructure at Uber',
  school: 'I studied computer engineering at the University of Waterloo',
  fun: 'Guitar, soccer, and snowboarding are a few of my hobbies',
  contact: 'Say hello',
};

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  page.on('console', (message) => {
    if (message.type() === 'error') throw new Error(message.text());
  });
});

for (const { id, question, answer } of prompts) {
  test(`${id}: the page changes to answer`, async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByRole('button', { name: question }).click();
    await expect(page.getByRole('heading', { name: headings[id]! })).toBeInViewport();
    await expect(page.locator('#home')).toBeHidden();
    await expect(page.locator('h1:visible, [aria-level="1"]:visible')).toHaveText(headings[id]!);
    await expect(page.getByRole('log')).toContainText(answer);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('a broken machine loses its jobs, then everything recovers', async ({ page }) => {
  await page.goto('/#work');
  const status = page.getByRole('status');
  await expect(status).toContainText('machines working');
  await page.getByRole('button', { name: 'Break one' }).click();
  await expect(status).toContainText('stopped responding');
  await expect(status).toContainText('Every job is running again', { timeout: 8000 });
  await expect(status).toContainText('machines working', { timeout: 12000 });
});

test('clicking a machine breaks it, and Repair all fixes it', async ({ page }) => {
  await page.goto('/#work');
  const status = page.getByRole('status');
  await page.locator('#work [data-demo=machines] canvas').click({ position: { x: 100, y: 24 } });
  await expect(status).toHaveText('Rack 1, machine 1 stopped responding');
  await page.getByRole('button', { name: 'Repair all' }).click();
  await expect(status).toContainText('machines working');
});

test('the page does not mention the 1Password plugins', async ({ page }) => {
  await page.goto('/');
  expect(await page.content()).not.toMatch(/1password|plugin/i);
});

for (const [name, viewport] of Object.entries({
  'small phone': { width: 320, height: 568 },
  'sideways phone': { width: 740, height: 360 },
  tablet: { width: 820, height: 1180 },
})) {
  test(`fits a ${name}, with buttons big enough to tap`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const id of ['', ...prompts.map((prompt) => prompt.id)]) {
      await page.goto('about:blank');
      await page.goto(`/#${id}`);
      const { overflow, short } = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        short: [...document.querySelectorAll<HTMLElement>('button:not(.link), input')]
          .filter((e) => e.checkVisibility() && !e.closest('.trap') && e.offsetHeight < 44)
          .map((e) => e.outerHTML),
      }));
      expect(overflow, id).toBe(0);
      expect(short, id).toEqual([]);
    }
  });
}

test('the page only allows its own scripts and connections', async ({ page }) => {
  await page.goto('/');
  const policy = await page
    .locator('meta[http-equiv="content-security-policy" i]')
    .getAttribute('content');
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("object-src 'none'");
  expect(policy).not.toContain('unsafe');
});

test('search engines get the address that doesn’t redirect', async ({ page }) => {
  await page.goto('/');
  const address = 'https://www.williampark.ca/';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', address);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', address);
});

test('William’s picture loads on every page', async ({ page }) => {
  for (const id of ['home', 'work', 'school', 'fun', 'contact']) {
    await page.goto('about:blank');
    await page.goto(id === 'home' ? '/' : `/#${id}`);
    const picture = page.locator(`#${id} img`);
    await expect(picture).toBeVisible();
    await expect
      .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    const box = (await picture.boundingBox())!;
    expect(Math.round(box.height)).toBe(Math.round(box.width));
  }
});

test('the tab icon and home screen icon load', async ({ page }) => {
  await page.goto('/');
  for (const rel of ['icon', 'apple-touch-icon']) {
    const href = await page.locator(`link[rel="${rel}"]`).getAttribute('href');
    const response = await page.request.get(href!);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toBe('image/png');
  }
});

test('shared links have a preview picture of the size they promise', async ({ page }) => {
  await page.goto('/');
  const promised = (name: string) =>
    page.locator(`meta[property="og:image${name}"]`).getAttribute('content');
  const { origin, pathname } = new URL((await promised(''))!);
  expect(origin).toMatch(/^https:/);
  const size = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return [String(image.naturalWidth), String(image.naturalHeight)];
  }, pathname);
  expect(size).toEqual([await promised(':width'), await promised(':height')]);
});

test('William’s picture stays the same whatever happens', async ({ page }) => {
  await page.goto('/#work');
  const picture = page.locator('#work img');
  const before = await picture.getAttribute('src');
  await page.getByRole('button', { name: 'Break a whole rack' }).click();
  await expect(page.locator('#fleet-status')).toContainText('stopped responding');
  await picture.click();
  expect(await picture.getAttribute('src')).toBe(before);
});

test('the floating sound button never covers another button in the chat', async ({ page }) => {
  for (const width of [320, 390, 740]) {
    await page.setViewportSize({ width, height: 640 });
    for (const id of ['work', 'school', 'fun']) {
      await page.goto('about:blank');
      await page.goto(`/#${id}`);
      const sound = (await page.locator('#sound').boundingBox())!;
      for (const button of await page.locator('#chat button:visible:not(#sound)').all()) {
        const { x, width: size } = (await button.boundingBox())!;
        expect(x + size, `${await button.innerText()} at ${width}`).toBeLessThanOrEqual(sound.x);
      }
    }
  }
});

test('hidden link details leave no gap on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/#contact');
  await page.evaluate(() => document.fonts.ready);
  const heights = await page
    .locator('#contact li')
    .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().height)));
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(6);
});

test('clicking GPUs swaps in the GPU demo, and back', async ({ page }) => {
  await page.goto('/#work');
  await page.getByRole('button', { name: 'GPUs', exact: true }).click();
  const status = page.locator('#gpu-status');
  await expect(status).toContainText('Teaching an AI model');
  await expect(page.locator('#pupil-question')).toHaveText('What is a goose?');
  const answer = page.locator('#pupil-answer');
  await expect(answer).toHaveText('goo goo 7 the the sss');
  await expect(answer).toHaveText('Goose is is a chair.', { timeout: 9000 });
  await expect(page.getByRole('button', { name: 'Break a whole rack' })).toBeHidden();
  await page.getByRole('button', { name: 'Break one' }).click();
  await expect(status).toContainText('are waiting');
  await expect(page.locator('#pupil')).toHaveAttribute('data-asleep', '');
  await expect(status).toContainText('Swapping in a spare', { timeout: 6000 });
  await expect(status).toContainText('Teaching an AI model', { timeout: 6000 });
  await expect(answer).toHaveText('goo goo 7 the the sss');
  await page.getByRole('button', { name: 'Back to the machines' }).click();
  await expect(page.locator('#fleet-status')).toContainText('machines working');
});

for (const [width, height] of [
  [1280, 600],
  [1366, 625],
  [1440, 700],
  [1512, 830],
] as const)
  test(`every page fits a ${width}×${height} laptop window without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    for (const id of ['', 'work', 'school', 'fun', 'contact']) {
      await page.goto('about:blank');
      await page.goto(`/#${id}`);
      expect(await overflow(), id || 'home').toBeLessThanOrEqual(0);
    }
    await page.goto('about:blank');
    await page.goto('/#work');
    await page.getByRole('button', { name: 'GPUs' }).click();
    expect(await overflow(), 'gpus').toBeLessThanOrEqual(0);
  });

test('key words in the headings light up on hover', async ({ page }) => {
  const words = {
    '': ['William Park', 'software engineer', 'Seattle'],
    work: ['infrastructure', 'Uber'],
    school: ['computer engineering', 'University of Waterloo'],
    fun: ['Guitar', 'soccer', 'snowboarding'],
  };
  for (const [id, expected] of Object.entries(words)) {
    await page.goto('about:blank');
    await page.goto(`/#${id}`);
    const marks = page.locator('mark:visible');
    await expect(marks).toHaveText(expected);
    const size = () => marks.first().evaluate((mark) => getComputedStyle(mark).backgroundSize);
    expect(await size()).toMatch(/^0/);
    await marks.first().hover();
    await expect.poll(size).toMatch(/^100%/);
  }
});

test('geese honk out loud when tapped, unless the sound is off', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.5;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      const { dataset } = document.documentElement;
      dataset['sounds'] = String(Number(dataset['sounds'] ?? 0) + 1);
      start.call(this, when);
    };
  });
  await page.goto('/#school');
  const sounds = () => page.evaluate(() => Number(document.documentElement.dataset['sounds'] ?? 0));
  const canvas = page.locator('#school canvas');
  const { width, height } = (await canvas.boundingBox())!;
  const goose = { x: width * 0.5, y: height * (0.36 + 0.64 * 0.55) - 14 };
  await canvas.click({ position: goose });
  await expect(page.locator('#honks')).toHaveText('1 honk so far.');
  const heard = await sounds();
  expect(heard).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Sound' }).click();
  await canvas.click({ position: goose });
  await expect(page.locator('#honks')).toHaveText('2 honks so far.');
  expect(await sounds()).toBe(heard);
});

test('muting is silent, and unmuting works straight away', async ({ page }) => {
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
    const heard = { loudest: 0, asleep: false };
    const mix = new Map<BaseAudioContext, AnalyserNode>();
    Object.assign(window, { heard });
    AudioNode.prototype.connect = function (this: AudioNode, target: AudioNode) {
      if (target instanceof AudioDestinationNode) {
        const known = mix.get(this.context);
        const ear = known ?? this.context.createAnalyser();
        mix.set(this.context, ear);
        connect.call(this, ear);
        const wave = new Float32Array(ear.fftSize);
        if (!known)
          setInterval(() => {
            if (this.context.state !== 'running') heard.asleep = true;
            ear.getFloatTimeDomainData(wave);
            heard.loudest = Math.max(heard.loudest, ...wave.map(Math.abs));
          }, 10);
      }
      return connect.call(this, target);
    } as typeof AudioNode.prototype.connect;
  });
  const listen = () =>
    page.evaluate(async () => {
      const { heard } = window as unknown as { heard: { loudest: number; asleep: boolean } };
      heard.loudest = 0;
      heard.asleep = false;
      await new Promise((done) => setTimeout(done, 400));
      return heard;
    });
  await page.goto('/#school');
  const honk = page.getByRole('button', { name: 'Honk' });
  const sound = page.getByRole('button', { name: 'Sound' });
  await honk.click();
  expect((await listen()).loudest).toBeGreaterThan(0.01);

  await sound.click();
  await page.waitForTimeout(600);
  await honk.click();
  const muted = await listen();
  expect(muted.loudest).toBeLessThan(0.001);
  expect(muted.loudest, 'browsers switch the speakers off after true silence').toBeGreaterThan(0);
  expect(muted.asleep, 'sleeping audio is slow to wake on real devices').toBe(false);

  await sound.click();
  await honk.click();
  const after = await listen();
  expect(after.loudest).toBeGreaterThan(0.01);
  expect(after.asleep).toBe(false);
});

test('one sound switch covers every page', async ({ page }) => {
  await page.addInitScript(() => {
    for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
      const start = prototype.start;
      prototype.start = function (when?: number) {
        document.documentElement.dataset['sounds'] = 'yes';
        start.call(this, when);
      };
    }
  });
  await page.goto('/#work');
  const heard = page.locator('html[data-sounds]');
  const sound = page.getByRole('button', { name: 'Sound' });
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Break one' }).click();
  await expect(page.locator('#fleet-status')).toContainText('stopped responding');
  await page.getByRole('button', { name: 'What does he do for fun?' }).click();
  await page.getByRole('button', { name: 'Strum' }).click();
  await page.waitForTimeout(500);
  await expect(heard).toHaveCount(0);
  await sound.click();
  await page.getByRole('button', { name: 'Strum' }).click();
  await expect(heard).toHaveCount(1);
});

test('sound is on when someone arrives, and starts with their first click', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when?: number) {
      document.documentElement.dataset['sounds'] = 'yes';
      start.call(this, when);
    };
  });
  await page.goto('/#fun');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Strum' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-sounds', 'yes');
});

test('the sound switch changes at once, even if the speakers are slow to start', async ({
  page,
}) => {
  await page.addInitScript(() => {
    AudioContext.prototype.resume = () => new Promise(() => {});
    Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' });
  });
  await page.goto('/#fun');
  const sound = page.getByRole('button', { name: 'Sound' });
  for (const pressed of ['false', 'true']) {
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', pressed, { timeout: 300 });
  }
});

test('muting lasts through a refresh, but not into the next visit', async ({ page, context }) => {
  await page.goto('/#fun');
  await page.getByRole('button', { name: 'Sound' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  const nextVisit = await context.newPage();
  await nextVisit.goto('/#fun');
  await expect(nextVisit.getByRole('button', { name: 'Sound' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a breaking machine makes a sound', async ({ page }) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      document.documentElement.dataset['sounds'] = 'yes';
      start.call(this, when);
    };
  });
  await page.goto('/#work');
  await page.getByRole('button', { name: 'Break one' }).click();
  await expect(page.locator('html[data-sounds]')).toHaveCount(1);
});

test('walking to class ends in class or with an angry goose', async ({ page }) => {
  await page.goto('/#school');
  const status = page.locator('#school-status');
  await expect(status).toHaveText('You’re late for class.');
  const canvas = page.locator('#school canvas');
  const { width, height } = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: width * 0.88, y: height * 0.38 } });
  await expect(status).toHaveText(/made it to class|The goose won/, { timeout: 20000 });
});

test('the campus buttons walk the student and honk a goose', async ({ page }) => {
  await page.goto('/#school');
  await page.getByRole('button', { name: 'Honk' }).click();
  await expect(page.locator('#honks')).toHaveText('1 honk so far.');
  await page.getByRole('button', { name: 'Walk to class' }).click();
  await expect(page.locator('#school-status')).toHaveText(/made it to class|The goose won/, {
    timeout: 20000,
  });
});

test('the arrow keys walk the student across campus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#school');
  await page.evaluate(() => document.fonts.ready);
  const canvas = page.locator('#school canvas');
  const picture = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
  await canvas.focus();
  await page.waitForTimeout(300);
  const before = await picture();
  await page.waitForTimeout(300);
  expect(await picture()).toBe(before);
  await page.keyboard.press('ArrowRight');
  await expect.poll(picture).not.toBe(before);
});

test('lists use the Oxford comma', async ({ page }) => {
  await page.goto('/');
  const copy = (await page.content()) + JSON.stringify(prompts);
  expect(copy).not.toMatch(/, [\w’]+ (and|or) \w+/);
});

for (const [name, detail, href] of [
  ['Email', email, `mailto:${email}`],
  ['LinkedIn', 'williamparkuw', 'https://www.linkedin.com/in/williamparkuw/'],
  ['GitHub', 'williamhpark', 'https://github.com/williamhpark'],
] as const) {
  test(`${name} shows its detail on hover or keyboard focus`, async ({ page }) => {
    await page.goto('/#contact');
    const link = page.locator('.reveal', { hasText: name });
    const hidden = link.getByText(detail);
    await expect(link).toHaveAttribute('href', href);
    await expect(hidden).toHaveCSS('opacity', '0');
    await link.hover({ position: { x: 10, y: 10 } });
    await expect(hidden).toHaveCSS('opacity', '1');
    await page.mouse.move(0, 0);
    await expect(hidden).toHaveCSS('opacity', '0');
    await page.keyboard.press('Tab');
    await link.focus();
    await expect(hidden).toHaveCSS('opacity', '1');
  });
}

test('every contact link opens in a new tab', async ({ page }) => {
  await page.goto('/#contact');
  const links = page.locator('#contact .reveal');
  for (const n of [0, 1, 2]) {
    await expect(links.nth(n)).toHaveAttribute('target', '_blank');
    await expect(links.nth(n)).toHaveAttribute('rel', 'noopener');
  }
});

test('the message form explains what is missing', async ({ page }) => {
  await page.goto('/#contact');
  await expect(page.getByRole('link', { name: email })).toBeVisible();
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert')).toContainText('email address');
  await page.getByLabel('Your email').fill('a@b.co');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert')).toContainText('Write a message');
});

test('the agent winks when clicked, and then opens its eye again', async ({ page }) => {
  await page.goto('/');
  const wink = page.locator('#agent .wink');
  const open = page.locator('#agent .open');
  await expect(wink).toBeHidden();
  await page.getByRole('button', { name: 'Make the agent wink' }).click();
  await expect(wink).toBeVisible();
  await expect(open).toBeHidden();
  await expect(open).toBeVisible();
  await expect(wink).toBeHidden();
});

test('clearing the chat goes back to the beginning', async ({ page }) => {
  await page.goto('/#fun');
  await page.getByRole('button', { name: 'Clear chat' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#log p')).toHaveCount(1);
});

test('the guitar video only downloads when someone opens it, and closes again', async ({
  page,
}) => {
  const downloads: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp4')) downloads.push(request.url());
  });
  await page.goto('/#fun');
  await page.waitForTimeout(300);
  expect(downloads).toEqual([]);

  const viewer = page.getByRole('dialog', { name: 'William playing the guitar' });
  await page.getByRole('link', { name: 'Watch me play' }).click();
  await expect(viewer).toBeVisible();
  await expect.poll(() => downloads.length).toBeGreaterThan(0);
  const box = (await viewer.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);

  await page.getByRole('button', { name: 'Close' }).click();
  await expect(viewer).toBeHidden();
  await expect(page.locator('#video video')).toHaveJSProperty('paused', true);

  await page.getByRole('link', { name: 'Watch me play' }).click();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
});

test('the guitar video stays silent for someone who muted the site', async ({ page }) => {
  await page.goto('/#fun');
  const muted = () => page.locator('#video video').evaluate((v: HTMLVideoElement) => v.muted);
  await page.getByRole('link', { name: 'Watch me play' }).click();
  expect(await muted()).toBe(false);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Sound' }).click();
  await page.getByRole('link', { name: 'Watch me play' }).click();
  expect(await muted()).toBe(true);
});

test('every answer is readable without JavaScript', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('http://localhost:4321/');
  for (const heading of Object.values(headings))
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
});
