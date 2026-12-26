# Prices and promotions

An optional extra that estimates what the shopping will cost and nudges planning towards promotions. The rest of the app never depends on it.

## Principles

- **PR-01 (hard)** Everything else works fully when prices are switched off, missing or broken.
- **PR-02 (hard)** An unknown price is shown as "cena chýba", never as 0 €.
- **PR-03** We do not compare shops ([NG-07](product.md#what-we-do-not-build)). An item uses the first of the household's shops that has a price: Lidl, then Fresh.

## Sources

| Source | Covers | Used for |
|---|---|---|
| cenyslovensko.sk (state price comparison) | Lidl and Fresh, basic foods only | Regular and promotional prices |
| lidl.sk | Lidl's current food offers | Promotions, Lidl Plus prices, regular prices where shown |
| Manual entry | Anything a household types in | That household only |

- **PR-04** A manual price takes precedence over downloaded ones and is visible only to that household.
- **PR-05** Each downloaded source can be switched off in configuration. Its stored prices are removed at the next run; manual prices stay.

## Downloading responsibly

- **PR-06** Sources are downloaded on the server, automatically once a day, one request at a time with pauses.
- **PR-07 (hard)** When a source blocks us or fails, we stop. We never work around protection, and an automatic run does not try again the same day.
- **PR-08** After a failure, or when a shop reports nothing that day, its last valid prices stay, with their original date.
- **PR-09 (hard)** We follow robots.txt. The one known exception, an unreadable robots.txt on the cenyslovensko.sk API, is explained in [decisions.md](../decisions.md).

## Matching products to ingredients

- **PR-10** Products are matched through an explicit table of rules in `content/price-rules.json`, not by guessing.
- **PR-11 (hard)** An uncertain match is never used. It is listed for a person to review (`npm run prices:review`).
- **PR-12** When branches of a shop report different prices, the most common one is used.

## Showing prices

- **PR-13** Every price shows its shop, source and date.
- **PR-14** The total says how many items it covers, for example "18,40 € za 12 z 21 položiek". It includes bought items and leaves out those at home.
- **PR-15** A promotion counts only within its validity period, first and last day included. An offer with no stated dates counts only on the day we saw it.
- **PR-16** The Lidl Plus price is always shown separately, never as the main price or in the total.
- **PR-17** A downloaded regular price older than 30 days is not used.
- **PR-18** Packaged goods are priced per whole shop pack; loose goods by weight.
- **PR-19** Ingredients on promotion during the planned week get a slight preference ([PL-13](planning.md#what-makes-a-good-week)).

## Where it lives

| Rules | Code | Tests |
|---|---|---|
| PR-01 | `src/server/promo.ts`, `src/lib/shopping/api.ts` | `e2e/prices.spec.ts` |
| PR-02 to PR-04, PR-13 to PR-18 | `src/prices/estimate.ts`, `src/app/(app)/shopping` | `src/prices/estimate.test.ts`, `e2e/prices.spec.ts` |
| PR-05 to PR-09 | `src/server/prices/refresh.ts`, `http.ts`, `robots.ts`, `vercel.json` | `src/server/prices/prices.test.ts`, `tests/db/prices.test.ts` |
| PR-10 to PR-12 | `content/price-rules.json`, `src/server/prices/match.ts`, `ceny-slovensko.ts` | `src/server/prices/prices.test.ts` |
| PR-19 | `src/server/promo.ts` | `src/domain/generator.test.ts` |

To add a source, follow the steps in the [main README](../../README.md).
