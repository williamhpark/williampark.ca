import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

const env = loadEnv('production', process.cwd(), 'PUBLIC_');
const endpoint = env['PUBLIC_FORM_ENDPOINT'];
const formOrigins = endpoint ? ` ${new URL(endpoint).origin} https://dns.google` : '';
const visits = env['PUBLIC_VISITS_ENDPOINT'];
const visitOrigin = visits ? ` ${new URL(visits).origin}` : '';
const turnstile = env['PUBLIC_TURNSTILE_SITE_KEY'] ? ['https://challenges.cloudflare.com'] : [];

export default defineConfig({
  site: 'https://www.williampark.ca',
  vite: { build: { assetsInlineLimit: 0 } },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `connect-src 'self'${formOrigins}${visitOrigin}`,
        "img-src 'self' data:",
        `frame-src ${turnstile[0] ?? "'none'"}`,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ],
      scriptDirective: { resources: ["'self'", ...turnstile] },
    },
  },
});
