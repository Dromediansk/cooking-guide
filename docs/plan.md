# Plán a dátový model

Appka raz týždenne navrhne domácnosti jedlá a nákup. Človek návrh potvrdí alebo ťukne na výmenu.

## Vrstvy

| Vrstva | Kde | Pravidlo |
|---|---|---|
| Obsah | `content/*.json` | Suroviny, jedlá, pravidlá párovania cien. Žiadny kód. |
| Doména | `src/domain` | Čisté funkcie: diéty, bielkoviny, generátor, nákupný zoznam, zlučovanie zmien. Bez databázy, UI a hodín. |
| Ceny | `src/server/prices` | Samostatný modul. Zvyšok appky číta len hotové riadky z databázy a zvládne aj ich absenciu. |
| Server | `src/server`, server actions | Načíta dáta používateľa cez RLS, zavolá doménu, uloží výsledok. |
| UI | `src/app`, `src/components` | Dnes, Týždeň, Nákup, Domácnosť. |
| Offline | `public/sw.js`, `src/lib/shopping` | Nákup beží z IndexedDB, zmeny idú do fronty a zosúladia sa. |

## Dátový model

```
households 1─* household_users (účet, najviac jedna domácnosť)
           1─* invites          (len hash tokenu, platnosť 7 dní)
           1─* members          (diéta, alergie, neobľúbené, cieľ bielkovín; účet je nepovinný)
           1─* attendance       (člen × deň v týždni × jedlo = je)
           1─* free_slots       (deň v týždni × jedlo = voľné)
           1─* plans            (7 dní od start_date, seed, verzia, potvrdené)
                 1─* plan_entries   (dátum × chod: jedlo, kto je, zámok, voľné, dôvod prázdneho miesta)
                 1─* shopping_items (len STAV: odškrtnuté/máme doma/vlastná položka)
           1─* feedback         (účet × jedlo = 👍/👎)
           1─* manual_prices    (cena zadaná domácnosťou)

price_offers, price_runs  (spoločné pre všetkých, zapisuje iba server)
```

- **Množstvá sa neukladajú.** Zoznam sa vždy počíta z `plan_entries`, preto sa nemôže rozísť s plánom.
  V databáze je iba stav: koľko z položky je kúpené a či je doma.
- **Varenie do zásoby sa neukladá.** Odvodí sa z plánu: ďalší výskyt jedla do jeho trvanlivosti je zvyšok z toho istého varenia.
- **Bielkoviny, alergény a diéta jedla sa neukladajú.** Počítajú sa zo surovín.

## Generátor

`generateWeek(vstup, seed)`:
1. Pre každé miesto vyradí jedlá, ktoré porušujú diétu, alergiu alebo časový limit. Nič nezostalo → prázdne miesto s dôvodom.
2. Hľadá najlacnejšiu kombináciu (náhodné zmeny so seedom, potom lokálne dolaďovanie) podľa bielkovín, spoločných surovín, pestrosti, spätnej väzby a akcií.
3. Výmena je tá istá cenová funkcia s jedným voľným miestom.

## Offline nákup

Každé ťuknutie = operácia s časom, hneď sa prejaví lokálne a uloží do fronty v IndexedDB. Databázová funkcia
`apply_shopping_ops` ju zlúči po jednotlivých poliach (novšia zmena vyhráva), takže poradie ani opakovanie nevadí.
Druhé zariadenie dostane zmenu cez Realtime.

## Poradie prác

1. Tento dokument. 2. Obsah, generátor, zoznam + testy. 3. Databáza, účty, obrazovky. 4. PWA a offline. 5. Ceny.
