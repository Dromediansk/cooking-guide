# Jedálniček

PWA, ktorá domácnosti raz za týždeň navrhne, čo jesť a čo kúpiť. Ľudia návrh iba potvrdia alebo niečo vymenia.

Čo appka robí a podľa akých pravidiel (anglicky): [docs/business](docs/business/README.md). Ako je appka postavená: [docs/plan.md](docs/plan.md). Prečo je to tak: [docs/decisions.md](docs/decisions.md).

## Spustenie na počítači

Treba Node 22 alebo novší a spustený Docker.

```sh
npm install
npm run db:start     # lokálny Supabase, prvýkrát sťahuje niekoľko minút
npm run db:env       # vytvorí .env.local s lokálnymi kľúčmi
npm run dev          # http://localhost:3200
```

Prihlasovacie e-maily nikam neodchádzajú, nájdeš ich na <http://127.0.0.1:54524>.

`npm run db:demo` vytvorí ukážkovú domácnosť. Účet je `ukazka@example.test`, odkaz na prihlásenie príde do tej istej lokálnej schránky.

Offline režim funguje iba v produkčnom zostavení: `npm run build && npm start`.

Supabase spúšťaj vždy cez `npm run db -- <príkaz>`, nie cez `npx supabase`. Skript má pripnutú verziu. Iná verzia po `db reset` ticho pokazí živé odškrtávanie.

## Testy

| Príkaz | Čo overí | Čo potrebuje |
|---|---|---|
| `npm run check` | typy, lint a testy logiky (generátor, zoznam, offline fronta, ceny) | nič |
| `npm run test:db` | izolácia domácností, pozvánky, ukladanie, obnova cien | `db:start`, `db:env` |
| `npm run test:e2e` | celá appka v mobilnom prehliadači vrátane dvoch zariadení a offline režimu | to isté a raz `npx playwright install chromium-headless-shell` |

## Nasadenie

### 1. Supabase

1. Na [supabase.com](https://supabase.com) založ projekt, región EÚ (napr. Frankfurt).
2. Nahraj databázu:
   ```sh
   npm run db -- login
   npm run db -- link --project-ref <ref projektu>
   npm run db -- db push
   ```
3. Authentication → URL Configuration: do **Site URL** daj adresu appky, do **Redirect URLs** pridaj `https://<adresa appky>/**`.
4. Authentication → Email Templates: do **Magic Link** aj **Confirm signup** vlož obsah `supabase/templates/magic_link.html`. Bez toho prihlasovací odkaz nebude fungovať.
5. Authentication → Sign In / Providers → Email: dĺžka kódu 6.
6. Authentication → SMTP Settings: nastav vlastného odosielateľa pošty. Vstavaný je určený iba na skúšanie a má prísne limity.

### 2. Vercel

1. Nahraj repozitár na GitHub a importuj ho vo Verceli.
2. Nastav premenné prostredia:

| Premenná | Hodnota |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | adresa projektu zo Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | verejný kľúč |
| `SUPABASE_SECRET_KEY` | tajný kľúč, iba na ceny |
| `CRON_SECRET` | výstup `openssl rand -hex 32` |
| `PRICE_SOURCES` | `ceny-slovensko,lidl`, alebo prázdne |
| `SITE_URL` | iba pri vlastnej doméne |

3. Po nasadení sa prihlás a appku si v telefóne pridaj na plochu. Na iPhone sa v nej prihlasuj kódom z e-mailu, odkaz sa otvára v Safari.

Ceny sťahuje Vercel Cron raz denne (`vercel.json`). Výsledok behov je v tabuľke `price_runs`.

## Ako pridať jedlo

1. Do `content/meals.json` pridaj záznam:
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
       "kind": "recept",
       "site": "Vilgain",
       "title": "Názov receptu na webe",
       "author": "Meno autora alebo null",
       "url": "https://…",
       "kcal": 527,
       "proteinG": 32,
       "portions": 1,
       "changes": "V čom sa líšime od zdroja."
     }
   }
   ```
   Množstvá sú na jednu porciu v jednotke suroviny. Kroky sú najviac tri. `activeMin` je čas, keď pri tom človek stojí, `passiveMin` je čakanie. `keepsDays` ráta aj deň varenia, jedlo s ryžou smie mať najviac 2.

   `source` je povinný. `kcal` a `proteinG` opíš zo zdroja na jeho jednu porciu, `portions` je, koľko takých porcií je jedna naša. Postup napíš vlastnými slovami. `{ "kind": "zadanie" }` je len pre jedlá bez zdroja, ktoré ste si sami vyžiadali; appka ich tak aj označí.
2. Ak surovina chýba, pridaj ju do `content/ingredients.json`: oddelenie, balenie, bielkoviny a kalórie na 100 g, alergény, diéta a zdroj hodnôt. Neoverená hodnota má `"verified": false`.
3. Do `content/photos.json` pridaj fotku a spusti `npm run content:photos`, ktorý ju stiahne, oreže a uloží do `public/jedla`:
   ```json
   {
     "mealId": "tofu-s-ryzou",
     "title": "Názov fotky",
     "author": "Meno autora",
     "license": "CC BY 2.0",
     "licenseUrl": "https://creativecommons.org/licenses/by/2.0/",
     "url": "https://… stránka fotky s licenciou",
     "file": "https://… súbor, stačí šírka 1280 px",
     "crop": "centre"
   }
   ```
   Povolené sú len licencie CC0, CC BY, CC BY-SA a voľné diela, nájdeš ich na [Wikimedia Commons](https://commons.wikimedia.org) alebo [Openverse](https://openverse.org). Fotky z Vilgainu, GymBeamu ani z Googlu sem nepatria. Na fotke nesmie byť surovina, ktorá v jedle nie je a vadila by pri diéte (mäso pri vegetariánskom jedle).
4. Spusti `npm run content:check`. Skontroluje údaje a vypíše vypočítané bielkoviny a diétu a porovná bielkoviny aj kalórie so zdrojom. Tie sa do jedla nikdy nepíšu ručne.

Id jedla po nasadení nemeň, odkazujú naň uložené plány.

## Ceny

Appka funguje aj úplne bez cien. Zdroje sa zapínajú v `PRICE_SOURCES`.

```sh
npm run prices:refresh             # stiahne ceny, najviac raz denne
npm run prices:refresh -- --force  # aj druhýkrát v ten istý deň
npm run prices:review              # neisté zhody, suroviny bez ceny, posledné behy
```

Pri blokovaní alebo chybe sťahovanie skončí a ostanú posledné platné ceny. Ak niektorý server odmieta sieť Vercelu, neobchádzaj to: nechaj zdroj zapnutý a z domu občas spusti `prices:refresh` s `.env.local` nastaveným na produkčnú databázu.

**Párovanie so surovinami** je v `content/price-rules.json`. `include`, `exclude` a `category` sú regulárne výrazy nad názvom malými písmenami bez diakritiky, `types` sú druhy z cenyslovensko.sk. Appka použije iba pravidlá s `"certain": true` a iba keď produkt sedí na jednu surovinu. Všetko ostatné vypíše `prices:review`.

### Ako pridať zdroj cien

1. Vytvor súbor v `src/server/prices/`, ktorý exportuje `PriceSource` z `types.ts`. Sťahuj iba cez dodané `get`: stráži robots.txt, pauzy a zastaví sa pri blokovaní.
2. Vráť `RawOffer[]`. Pri nečakanom formáte vyhoď chybu, nie prázdny zoznam.
3. Pridaj ho do `ALL_SOURCES` v `sources.ts`, jeho názov do `SOURCE_LABEL` v `src/prices/estimate.ts` a pravidlá do `content/price-rules.json` (`source` povoľuje schéma v `match.ts`).
4. Pridaj malú vlastnú ukážku dát do `tests/fixtures` a test do `prices.test.ts`.
5. Zapni ho v `PRICE_SOURCES`.

Nový obchod navyše potrebuje rozšíriť typ `Store` v `estimate.ts` a kontroly `store` a `stores` v databáze.

## Zmena databázy

Pridaj nový súbor do `supabase/migrations` (nasadené nemeň) a potom:

```sh
npm run db:reset     # zmaže lokálne dáta a spustí všetky migrácie
npm run -s db -- gen types typescript --local --schema public > src/lib/supabase/database.types.ts
```
