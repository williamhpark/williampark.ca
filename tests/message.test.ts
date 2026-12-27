import { afterEach, describe, expect, it, vi } from 'vitest';
import { acceptsEmail, mailto, problemWith, send } from '../src/scripts/message';

afterEach(() => vi.unstubAllGlobals());

const reply = (body: unknown) =>
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => body }));

describe('problemWith', () => {
  it.each([
    'nope',
    'a@b',
    '@b.co',
    'a b@c.co',
    'a@b..co',
    'a@-b.co',
    'a@b.c',
    'a..b@c.co',
    'a@@b.co',
  ])('rejects %s', (email) =>
    expect(problemWith({ email, note: 'Hi' })).toContain('doesn’t look right'),
  );

  it.each(['a@b.co', 'first.last+tag@mail.example.com', "o'neil@b.co"])('accepts %s', (email) =>
    expect(problemWith({ email, note: 'Hi' })).toBe(''),
  );

  it('asks for whatever is missing', () => {
    expect(problemWith({ email: '', note: 'Hi' })).toContain('Add an email address');
    expect(problemWith({ email: 'a@b.co', note: '' })).toContain('message');
  });

  it('rejects throwaway addresses', () => {
    expect(problemWith({ email: 'a@Mailinator.com', note: 'Hi' })).toContain('temporary');
  });
});

describe('acceptsEmail', () => {
  it('accepts a domain with a mail server, and sends only the domain', async () => {
    reply({ Status: 0, Answer: [{ type: 15, data: '10 mx.example.com.' }] });
    expect(await acceptsEmail('secret.name@Example.com')).toBe(true);
    const url = String(vi.mocked(fetch).mock.calls[0]![0]);
    expect(url).toContain('name=example.com');
    expect(url).not.toContain('secret');
  });

  it('rejects domains that do not exist, or take no email', async () => {
    reply({ Status: 3 });
    expect(await acceptsEmail('a@asdfqwer.co')).toBe(false);
    reply({ Status: 0 });
    expect(await acceptsEmail('a@no-mail.co')).toBe(false);
    reply({ Status: 0, Answer: [{ type: 15, data: '0 .' }] });
    expect(await acceptsEmail('a@example.com')).toBe(false);
  });

  it('gives the benefit of the doubt when the lookup fails', async () => {
    reply({ Status: 2 });
    expect(await acceptsEmail('a@b.co')).toBe(true);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await acceptsEmail('a@b.co')).toBe(true);
  });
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
