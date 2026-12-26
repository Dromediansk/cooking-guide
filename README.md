# Jedálniček

A PWA that proposes once a week what a household should eat and buy. People just confirm the proposal or swap something.

What the app does and by which rules: [docs/business](docs/business/README.md). How it is built: [docs/plan.md](docs/plan.md). Why it is built that way: [docs/decisions.md](docs/decisions.md).

The interface is in Slovak; code, comments, tests and documentation are in English.

## Running locally

You need Node 22 or newer and Docker running.

```sh
npm install
npm run db:start     # local Supabase, the first run downloads for several minutes
npm run db:env       # creates .env.local with local keys
npm run dev          # http://localhost:3200
```

Sign-in emails are not sent anywhere; find them at <http://127.0.0.1:54524>.

`npm run db:demo` creates a sample household. The account is `ukazka@example.test`; the sign-in link arrives in the same local mailbox.

Offline mode works only in a production build: `npm run build && npm start`.

Always run Supabase through `npm run db -- <command>`, not `npx supabase`. The script pins the version. After `db reset`, a different version silently breaks live check-off.

## Tests

| Command | What it checks | What it needs |
|---|---|---|
| `npm run check` | types, lint and logic tests (generator, list, offline queue, prices) | nothing |
| `npm run test:db` | household isolation, invites, saving, price refresh | `db:start`, `db:env` |
| `npm run test:e2e` | the whole app in a mobile browser, including two devices and offline mode | the same, plus `npx playwright install chromium-headless-shell` once |

## Deployment

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com), in an EU region (e.g. Frankfurt).
2. Upload the database:
   ```sh
   npm run db -- login
   npm run db -- link --project-ref <project ref>
   npm run db -- db push
   ```
3. Authentication → URL Configuration: set **Site URL** to the app's address and add `https://<app address>/**` to **Redirect URLs**.
4. Authentication → Email Templates: paste the contents of `supabase/templates/magic_link.html` into both **Magic Link** and **Confirm signup**. Without this the sign-in link will not work.
5. Authentication → Sign In / Providers → Email: code length 6.
6. Authentication → SMTP Settings: set your own mail sender. The built-in one is only for trying things out and has strict limits.

### 2. Vercel

1. Push the repository to GitHub and import it in Vercel.
2. Set the environment variables:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | project address from Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable key |
| `SUPABASE_SECRET_KEY` | secret key, only for prices |
| `CRON_SECRET` | output of `openssl rand -hex 32` |
| `PRICE_SOURCES` | `ceny-slovensko,lidl`, or empty |
| `SITE_URL` | only with a custom domain |

3. After deploying, sign in and add the app to your phone's home screen. On iPhone, sign in there with the code from the email; the link opens in Safari.

Vercel Cron downloads prices once a day (`vercel.json`). The results of the runs are in the `price_runs` table.

## Adding a meal

Names, steps and other text shown in the app are written in Slovak.

1. Add an entry to `content/meals.json`:
   ```json
   {
     "id": "tofu-s-ryzou",
     "name": "Tofu s ryžou",
     "slots": ["obed", "vecera"],
     "activeMin": 10,
     "passiveMin": 15,
     "keepsDays": 2,
     "ingredients": [{ "id": "tofu", "amount": 200 }, { "id": "ryza", "amount": 80 }],
     "steps": ["Uvar ryžu.", "Tofu opeč na panvici."],
     "source": {
       "kind": "recipe",
       "site": "Vilgain",
       "title": "Recipe title on the website",
       "author": "Author's name or null",
       "url": "https://…",
       "kcal": 527,
       "proteinG": 32,
       "portions": 1,
       "changes": "How ours differs from the source (in Slovak)."
     }
   }
   ```
   Amounts are for one portion, in the ingredient's unit. There are at most three steps. `activeMin` is the time a person spends working on it, `passiveMin` is waiting. `keepsDays` includes the cooking day; a meal with rice may have at most 2.

   `source` is required. Copy `kcal` and `proteinG` from the source for one of its portions; `portions` is how many of those make one of ours. Write the steps in your own words. `{ "kind": "requested" }` is only for meals without a source that you asked for yourselves; the app labels them as such.
2. If an ingredient is missing, add it to `content/ingredients.json`: department, pack, protein and calories per 100 g, allergens, diet and the source of the values. An unverified value has `"verified": false`.
3. Add a photo to `content/photos.json` and run `npm run content:photos`, which downloads it, crops it and saves it to `public/meals`:
   ```json
   {
     "mealId": "tofu-s-ryzou",
     "title": "Photo title",
     "author": "Author's name",
     "license": "CC BY 2.0",
     "licenseUrl": "https://creativecommons.org/licenses/by/2.0/",
     "url": "https://… photo page with the licence",
     "file": "https://… file, a width of 1280 px is enough",
     "crop": "centre"
   }
   ```
   Only CC0, CC BY, CC BY-SA and public domain works are allowed; find them on [Wikimedia Commons](https://commons.wikimedia.org) or [Openverse](https://openverse.org). Photos from Vilgain, GymBeam or Google do not belong here. The photo must not show an ingredient that is not in the meal and would conflict with a diet (meat on a vegetarian meal).
4. Run `npm run content:check`. It validates the data, prints the calculated protein and diet, and compares protein and calories with the source. These are never typed into a meal by hand.

Do not change a meal's id after deployment; saved plans refer to it.

## Prices

The app works fully without prices. Sources are switched on in `PRICE_SOURCES`.

```sh
npm run prices:refresh             # downloads prices, at most once a day
npm run prices:refresh -- --force  # even a second time on the same day
npm run prices:review              # uncertain matches, ingredients without a price, latest runs
```

When blocked or on an error, the download ends and the last valid prices stay. If a server refuses Vercel's network, do not work around it: leave the source on and occasionally run `prices:refresh` from home with `.env.local` pointing to the production database.

**Matching to ingredients** is in `content/price-rules.json`. `include`, `exclude` and `category` are regular expressions over the name in lowercase without diacritics; `types` are types from cenyslovensko.sk. The app uses only rules with `"certain": true`, and only when a product matches a single ingredient. Everything else is listed by `prices:review`.

### Adding a price source

1. Create a file in `src/server/prices/` that exports a `PriceSource` from `types.ts`. Download only through the provided `get`: it enforces robots.txt and pauses, and stops when blocked.
2. Return `RawOffer[]`. On an unexpected format throw an error, not an empty list.
3. Add it to `ALL_SOURCES` in `sources.ts`, its name to `SOURCE_LABEL` in `src/prices/estimate.ts` and its rules to `content/price-rules.json` (the schema in `match.ts` controls the allowed `source` values).
4. Add a small data sample of your own to `tests/fixtures` and a test to `prices.test.ts`.
5. Switch it on in `PRICE_SOURCES`.

A new shop also requires extending the `Store` type in `estimate.ts` and the `store` and `stores` checks in the database.

## Changing the database

Add a new file to `supabase/migrations` (do not change deployed ones), then:

```sh
npm run db:reset     # deletes local data and runs all migrations
npm run -s db -- gen types typescript --local --schema public > src/lib/supabase/database.types.ts
```
