# Rozhodnutia

Pri nejasnosti vyhralo riešenie, pri ktorom používateľ rozhoduje menej.

## Plánovanie
- **Týždeň je 7 dní od dňa vytvorenia**, nie pondelok – nedeľa. Nový používateľ má vždy celý týždeň a „Dnes“ hneď funguje. Ďalší plán nadväzuje deň po skončení predošlého.
- **1 človek = 1 porcia.** Porcie sa podľa osoby neškálujú; k cieľu bielkovín sa dostávame výberom jedál.
- **Cieľ bielkovín sa kráti podľa toho, čo appka plánuje** (raňajky 25 %, obed 35 %, večera 30 %, snack 10 %). Kto je len na obede, má cieľ 35 % dňa.
- **Neobľúbená surovina** nie je tvrdé pravidlo (zadanie ju tam neuvádza), ale má takú pokutu, že sa použije, len ak nič iné nevyhovuje. V detaile jedla je upozornenie.
- **Alergia** je jeden zo 14 alergénov EÚ alebo konkrétna surovina (napr. banán). Oboje je tvrdé pravidlo.
- **Trvanlivosť `keepsDays`** = počet dní vrátane dňa varenia. 2 = dnes a zajtra.
- **Zmena členov, rozvrhu alebo limitu** hneď prekontroluje dnešok a budúce dni plánov. Čo vyhovuje, ostáva; čo už nevyhovuje (aj zamknuté), sa vymení. Minulé dni sa nemenia.
- **„Jeme vonku“** sa dá nastaviť natrvalo v rozvrhu alebo jednorazovo pri jedle v týždni.
- **Soľ, čierne korenie a voda** sa v surovinách neuvádzajú. Olej, sójová omáčka a podobne áno, v časti „Skontroluj doma“.

## Nákup
- **Zmena plánu po nákupe:** pri odškrtnutí si pamätáme kúpené množstvo. Ak plán neskôr potrebuje viac, položka sa vráti len s chýbajúcim množstvom.
- **Konflikty:** pre každé pole (kúpené, máme doma, zmazané) vyhráva neskoršia zmena. Čas z budúcnosti sa oreže na čas servera.
- **Vlastné položky** patria k danému týždňu.

## Účty
- **Účet je v jednej domácnosti.** Netreba prepínač. Zmena = opustiť a prijať pozvánku.
- **Pozvánka** platí 7 dní a môže ju použiť viac ľudí. Nová pozvánka zruší starú. V databáze je len hash.
- **E-mail obsahuje odkaz aj 6-miestny kód.** Na iPhone sa odkaz otvorí v Safari, nie v nainštalovanej appke; kód to rieši.
- **Odkaz vedie na stránku s tlačidlom.** Firemné filtre pošty odkazy vopred otvárajú a jednorazový token by minuli.

## Obsah
- **Zdroj bielkovín: USDA FoodData Central** (SR Legacy a Foundation), pri každej surovine je ID záznamu. Kde USDA nemá zodpovedajúci výrobok (skyr, tofu, proteínový puding…), je hodnota z etikiet podobných výrobkov a `verified: false`. Appka ich označuje ako orientačné.
- **Alergény sú konzervatívne** (údené tofu má aj lepok kvôli sójovej omáčke, mrazené krevety siričitany). Stopové množstvá („môže obsahovať“) neevidujeme, appka na etiketu upozorňuje.

- **Recepty sa nevymýšľajú, preberajú sa.** Množstvá sú z receptov na weboch Vilgain a GymBeam, prepočítané na osobu. Každé jedlo má odkaz, autora (ak ho web uvádza) a poznámku, v čom sa líši. Postup je napísaný vlastnými slovami, texty ani fotky nekopírujeme.
- **Čo zdroj nezaručuje:** weby pri autoroch neuvádzajú, že by boli tréneri alebo výživoví poradcovia. GymBeam svoju hlavnú autorku opisuje ako autorku kuchárskych kníh a blogerku. Zdroj teda znamená „publikované na fitness webe“, nie „schválené trénerom“.
- **Šesť jedál zo zadania nemá zodpovedajúci recept** (`"kind": "zadanie"`): skyr s vločkami, tofu s edamame a ryžou, tortilly s krevetami, tortilly so sardinkami, údené tofu s hummusom a proteínový puding. Appka pri nich píše, že množstvá sú odhad.
- **Porcia** je 0,5 až 2 porcie zo zdroja, aby deň vyšiel na cieľ bielkovín. Násobok je v `source.portions`.
- **Kalórie** sú len jedno orientačné číslo v detaile jedla, vypočítané zo surovín. Nesčítavajú sa a nemajú cieľ, appka nie je počítadlo kalórií.
- **Uvarená ryža vydrží najviac 2 dni** vrátane dňa varenia a postup pripomína rýchle schladenie. Stráži to test.
- **Fotky sú ilustračné, s voľnou licenciou** (Wikimedia Commons, Openverse). Ukazujú podobné jedlo, nie presne náš recept, a appka to pri nich píše aj s autorom a licenciou. Fotky z webov s receptami sú chránené autorským právom a repozitár je verejný, preto ich nepreberáme. Zoznam autorov a licencií je v `content/photos.json`.
- **Fotky sú uložené u nás**, orezané na 960 × 600. Appka tak nezávisí od cudzieho servera a návštevu jedálnička nevidí nikto iný.

## Ceny
- **Neporovnávame obchody.** Ukáže sa cena z prvého obchodu domácnosti, ktorý ju má (predvolene Lidl, potom Fresh). Ručná cena má prednosť.
- **Akcia bez uvedenej platnosti** na lidl.sk platí iba v deň stiahnutia.
- **robots.txt:** pravidlá sa rešpektujú. `api.cenyslovensko.sk` na `/robots.txt` resetuje spojenie, takže pravidlá sa nedajú prečítať; keďže zdroj určilo zadanie, pokračujeme a zapíšeme to do výsledku behu. Pri lidl.sk nečitateľný robots.txt znamená nesťahovať.
- **Dáta sa vymieňajú po obchodoch.** Keď reťazec v daný deň nič nenahlási (26. 12. 2026 chýbal v štátnom zdroji celý Lidl), ostanú jeho posledné ceny s pôvodným dátumom. Bežná cena staršia ako 30 dní sa už nepoužije.
- **Vypnutý zdroj** (`PRICE_SOURCES`) príde pri najbližšom behu aj o svoje uložené ceny. Ručné ceny ostávajú.
- **Raz denne aj po chybe.** Neúspešný beh sa v ten deň sám neopakuje.
- **Riadok „cena chýba“** sa ukazuje, len keď je známa aspoň jedna cena. Pri vypnutých cenách by bol pri každej položke.

## Technika
- **Živé zmeny majú poistku:** otvorený Nákup sa obnoví aj každých 20 sekúnd, lebo živé spojenie môže ticho zlyhať.
- **TypeScript 6**, nie 7: Next.js a eslint-config-next 7 zatiaľ nepodporujú.
- **Supabase CLI 2.114.0** spúšťané cez `npx`, porty 5452x, aby nekolidovalo s inými lokálnymi projektmi.
