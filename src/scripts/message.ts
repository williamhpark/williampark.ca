export interface Message {
  email: string;
  note: string;
}

const DNS = 'https://dns.google/resolve';
const MX = 15;
const NO_SUCH_DOMAIN = 3;

const THROWAWAY = new Set([
  '10minutemail.com',
  'dispostable.com',
  'fakeinbox.com',
  'getnada.com',
  'guerrillamail.com',
  'maildrop.cc',
  'mailinator.com',
  'sharklasers.com',
  'temp-mail.org',
  'tempmail.com',
  'throwawaymail.com',
  'trashmail.com',
  'yopmail.com',
]);

const domainOf = (email: string) => email.slice(email.lastIndexOf('@') + 1).toLowerCase();

export function problemWith({ email, note }: Message): string {
  if (!email) return 'Add an email address so William can write back.';
  const name = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;
  const domain = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/i;
  const at = email.lastIndexOf('@');
  if (!name.test(email.slice(0, at)) || !domain.test(email.slice(at + 1)))
    return 'That email address doesn’t look right. Check it for typos.';
  if (THROWAWAY.has(domainOf(email)))
    return 'Use your own email address, not a temporary one, so William can write back.';
  if (!note) return 'Write a message first.';
  return '';
}

export async function acceptsEmail(email: string): Promise<boolean> {
  try {
    const response = await fetch(`${DNS}?type=MX&name=${encodeURIComponent(domainOf(email))}`, {
      signal: AbortSignal.timeout(3000),
    });
    const { Status, Answer = [] } = (await response.json()) as {
      Status?: number;
      Answer?: { type: number; data: string }[];
    };
    if (Status === NO_SUCH_DOMAIN) return false;
    if (Status !== 0) return true;
    // A lone "." means the domain says it takes no email.
    return Answer.some(({ type, data }) => type === MX && !/^\d+ \.$/.test(data));
  } catch {
    return true;
  }
}

export const cannotReceive = (email: string) =>
  `${domainOf(email)} doesn’t accept email. Check the address for typos.`;

export function mailto(to: string, { email, note }: Message): string {
  const subject = encodeURIComponent('Hello from williampark.ca');
  return `mailto:${to}?subject=${subject}&body=${encodeURIComponent(`${note}\n\nReply to: ${email}`)}`;
}

export async function send(endpoint: string, message: Message, token?: string): Promise<boolean> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        email: message.email,
        message: message.note,
        'cf-turnstile-response': token,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
