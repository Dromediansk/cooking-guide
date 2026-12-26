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
