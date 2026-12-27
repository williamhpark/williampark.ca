export interface Message {
  email: string;
  note: string;
}

export function problemWith({ email, note }: Message): string {
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Add an email address so William can write back.';
  if (!note) return 'Write a message first.';
  return '';
}

export function mailto(to: string, { email, note }: Message): string {
  const subject = encodeURIComponent('Hello from williampark.ca');
  return `mailto:${to}?subject=${subject}&body=${encodeURIComponent(`${note}\n\nReply to: ${email}`)}`;
}

export async function send(endpoint: string, message: Message): Promise<boolean> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: message.email, message: message.note }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
