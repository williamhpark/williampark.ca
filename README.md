# williampark.ca

My personal website. Ask the agent a question and the page changes to answer.

```sh
npm install
npx playwright install chromium
npm run dev
npm run check   # formatting, types, tests, build and browser tests
```

## Add a prompt

1. Add the question and answer to `src/data/prompts.ts`.
2. Add a section with the same `id` to `src/pages/index.astro`, and its colors to `src/styles/global.css`.
3. Add its heading to `tests/e2e/site.spec.ts`.

## Projects page

The projects page is switched off and holds placeholders. Run `npm run dev:projects` to see it. To launch it, set `PUBLIC_SHOW_PROJECTS` to `true` in Render. Replace the placeholders in `src/data/projects.ts` first.

## Messages

Set `PUBLIC_FORM_ENDPOINT` to a form service URL such as Formspree. Without it, the form opens the visitor's email app.

Cloudflare Turnstile keeps bots out. Turn it on in this order, so no real messages are refused in between:

1. Set `PUBLIC_TURNSTILE_SITE_KEY` to the site key in Render, and wait for the site to redeploy.
2. Paste the secret key into Formspree's CAPTCHA settings. It never goes in this repo or in Render.

## Visits

`PUBLIC_VISITS_ENDPOINT` in `render.yaml` points to [GoatCounter](https://www.goatcounter.com), which counts visits and clicks without cookies. Without it, nothing is counted. Never send it anything a visitor types.

## Deploy

Merging to `main` deploys the site once the GitHub checks pass. If they fail, the current site stays up.

`render.yaml` sets the site up on Render, including its security headers. Create it with New > Blueprint, because a site made by hand skips those headers.
