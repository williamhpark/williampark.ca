const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(widget: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | undefined;

function load() {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve(window.turnstile!);
    script.onerror = () => {
      loading = undefined;
      reject(new Error('Turnstile did not load'));
    };
    document.head.append(script);
  });
  return loading;
}

export async function humanToken(
  container: HTMLElement,
  siteKey: string,
): Promise<string | undefined> {
  let turnstile: Turnstile | undefined;
  let widget: string | undefined;
  try {
    turnstile = await load();
    return await new Promise<string>((resolve, reject) => {
      widget = turnstile!.render(container, {
        sitekey: siteKey,
        theme: 'light',
        size: 'flexible',
        appearance: 'interaction-only',
        retry: 'never',
        callback: resolve,
        'before-interactive-callback': () => container.scrollIntoView({ block: 'nearest' }),
        'error-callback': reject,
        'unsupported-callback': reject,
      });
    });
  } catch {
    return undefined;
  } finally {
    if (widget) turnstile?.remove(widget);
  }
}
