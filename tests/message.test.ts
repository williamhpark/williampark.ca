import { afterEach, expect, it, vi } from 'vitest';
import { mailto, problemWith, send } from '../src/scripts/message';

afterEach(() => vi.unstubAllGlobals());

it('asks for a usable email, then a message', () => {
  expect(problemWith({ email: 'nope', note: 'Hi' })).toContain('email');
  expect(problemWith({ email: 'a@b.co', note: '' })).toContain('message');
  expect(problemWith({ email: 'a@b.co', note: 'Hi' })).toBe('');
});

it('keeps special characters in the email link', () => {
  const link = new URL(mailto('w@example.com', { email: 'a+b@c.co', note: 'Q&A?\nThanks' }));
  expect(link.searchParams.get('body')).toBe('Q&A?\nThanks\n\nReply to: a+b@c.co');
});

it('reports failure instead of throwing', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  expect(await send('https://example.com', { email: 'a@b.co', note: 'Hi' })).toBe(false);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  expect(await send('https://example.com', { email: 'a@b.co', note: 'Hi' })).toBe(false);
});
