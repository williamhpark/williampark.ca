# williampark.ca

William's personal website: a static Astro page with a scripted chat. There is no AI model behind it.

- Run `npm run check` before saying anything is done, and show the result. For visual changes, look at a phone and a desktop screenshot too.
- Prompts and their answers live in `src/data/prompts.ts`. Each `id` matches a `<section>` in `src/pages/index.astro`.
- `src/scripts/agent.ts` runs the chat. Each interactive picture is a `Scene` (see `canvas.ts`).
- Every answer must be readable without JavaScript, and motion must respect `prefers-reduced-motion`.
- Leave out code comments unless the code can’t explain itself, for example why an obvious fix is wrong.
- Keep the copy plain and friendly, and use the Oxford comma. Say nothing about Uber beyond infrastructure work.
- Open a pull request for changes, usually with one commit. Commit messages and PR titles follow Conventional Commits. William merges.
- When William corrects something, add a test or lint rule for it if one can catch it.
- The security policy in `astro.config.mjs` blocks inline styles and outside requests. Don't loosen it with `unsafe-inline`; add a specific origin if one is needed.
- Don't mention the 1Password plugins on the site.
