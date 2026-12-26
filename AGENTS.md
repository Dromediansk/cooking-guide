<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Business rules

What the app must do is documented in `docs/business/` (English). Before changing behaviour, read `docs/business/README.md`, `product.md` and the document for the area you are touching.

- Rules have IDs such as `PL-07`. Those marked **(hard)** must never be broken.
- When behaviour changes, update the rule, the code and the test in the same commit.
- `docs/business/open-questions.md` lists known bugs and undecided questions. Do not decide the latter yourself.
- `docs/business/glossary.md` maps English terms to the Slovak interface and code names.

## Commands

- `npm run check` - typecheck, lint and unit tests; needs no services
- `npm run test:db` - database tests; needs Docker, `npm run db:start` and `npm run db:env`
- `npm run test:e2e` - builds, then runs Playwright on port 3210; same needs as `test:db`, plus `npx playwright install chromium-headless-shell` once
- `npx playwright test e2e/<file>` - runs one spec against the existing build; run `npm run build` first if code changed
- `npm run content:check` - run after editing anything in `content/`
- `npm run db -- <command>` - always use this, never `npx supabase`; other versions silently break live check-off after `db reset`
- `npm run db:reset` - applies all migrations but **wipes local data**

## Gotchas

- E2E runs the production build, so it cannot catch bugs caused by Strict Mode running effects twice. Check those in `npm run dev` (port 3200).
- Offline mode works only in a production build: `npm run build && npm start`.
- Local sign-in emails are at http://127.0.0.1:54524.
- Never edit a deployed migration; add a new one, then regenerate `database.types.ts` (command in `README.md`).
- Never change a deployed meal `id`; saved plans refer to it.

## Conventions

- Write all code, comments, docs, tests, commit messages and pull requests in English, including identifiers, file and folder names (so also URLs), test titles, logs and script output.
- Keep in Slovak whatever users see: UI text, messages shown to them, emails and the text in `content/`. Tests quote it as is.
- Do not rename stored Slovak values: slots (`obed`), departments, ingredient and meal ids, `vlastna:`/`surovina:` prefixes. Saved data refers to them. Files named after an id keep it (`public/meals/<mealId>.webp`), and so does the source `ceny-slovensko`, a website name.
- Keep the redirects from the old Slovak URLs in `next.config.ts` and the manifest `id` `/dnes`; sent links and installed apps depend on them.
