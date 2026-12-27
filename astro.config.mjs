import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

const endpoint = loadEnv('production', process.cwd(), 'PUBLIC_')['PUBLIC_FORM_ENDPOINT'];
const formOrigins = endpoint ? ` ${new URL(endpoint).origin} https://dns.google` : '';

export default defineConfig({
  site: 'https://williampark.ca',
  vite: { build: { assetsInlineLimit: 0 } },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        `connect-src 'self'${formOrigins}`,
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ],
    },
  },
});
