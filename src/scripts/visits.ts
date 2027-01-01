const endpoint = import.meta.env.PUBLIC_VISITS_ENDPOINT;
const AUTOMATED = '153';

function count(details: Record<string, string>) {
  if (!endpoint) return;
  const query = new URLSearchParams({
    ...details,
    s: String(screen.width),
    b: navigator.webdriver ? AUTOMATED : '0',
    rnd: Math.random().toString(36).slice(2),
  });
  fetch(`${endpoint}?${query}`, { mode: 'no-cors', keepalive: true }).catch(() => {});
}

export const countVisit = () =>
  count({
    p: location.pathname,
    t: document.title,
    r: document.referrer,
    q: location.search,
  });

export const countEvent = (name: string) => count({ p: name, e: 'true' });

export function countClicks() {
  document.addEventListener('click', ({ target }) => {
    const pressed = (target as Element).closest<HTMLElement>(
      '[data-prompt], #stage button, #stage a[id]',
    );
    if (!pressed) return;
    const { prompt } = pressed.dataset;
    if (prompt) countEvent(`question: ${prompt}`);
    else countEvent(`${pressed.matches('a') ? 'link' : 'button'}: ${pressed.id}`);
  });
}
