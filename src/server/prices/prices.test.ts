import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fixture from "../../../tests/fixtures/ceny-slovensko.json";
import { content } from "@/domain/content";
import { cenySlovensko, parseItem } from "./ceny-slovensko";
import { politeGet, type HttpDeps } from "./http";
import { foodCategories, lidl, parsePage, parseProduct, parseValidity } from "./lidl";
import { matchOffers, rules } from "./match";
import { isAllowed } from "./robots";
import { enabledSources } from "./sources";
import type { RawOffer } from "./types";
import { normalizePack, packInName, parsePackText } from "./units";

const html = readFileSync("tests/fixtures/lidl.html", "utf8");
const TODAY = "2026-12-29";

describe("jednotky", () => {
  it("1 kg a 1000 g je to isté, neznáma jednotka nie je nič", () => {
    expect(normalizePack(1, "kg")).toEqual(normalizePack(1000, "g"));
    expect(normalizePack(1, "l")).toEqual(normalizePack(1000, "ml"));
    expect(normalizePack(0.28, "kg")).toEqual({ packAmount: 280, packUnit: "g" });
    expect(normalizePack(1, "t")).toBeNull();
    expect(normalizePack(0, "kg")).toBeNull();
  });
  it("prečíta texty z letáka", () => {
    expect(parsePackText("500 g balenie")).toEqual({ packAmount: 500, packUnit: "g", perWeight: false });
    expect(parsePackText("cena za 100 g")).toEqual({ packAmount: 100, packUnit: "g", perWeight: true });
    expect(parsePackText("30 kusov")).toEqual({ packAmount: 30, packUnit: "ks", perWeight: false });
    expect(parsePackText("0,75 l")).toMatchObject({ packAmount: 750, packUnit: "ml" });
    expect(parsePackText("4 x 125 g")).toMatchObject({ packAmount: 500 });
    for (const unclear of ["200 – 250 g", "rôzne druhy", ""]) expect(parsePackText(unclear)).toBeNull();
    expect(packInName("Cibuľa žltá 1,5kg")).toEqual({ packAmount: 1500, packUnit: "g" });
    expect(packInName("Mlieko 1,5%")).toBeNull();
  });
});

describe("cenyslovensko.sk", () => {
  const offers = fixture.content.flatMap((item) => parseItem(item, TODAY) ?? []);
  it("vezme najčastejšiu cenu našich obchodov a iné reťazce ignoruje", () => {
    expect(offers[0]).toMatchObject({ store: "lidl", priceCents: 65, packAmount: 500, packUnit: "g", observedOn: "2026-12-14" });
    expect(offers).toHaveLength(4);
  });
  it("akciu drží s platnosťou", () => {
    expect(offers[1]).toMatchObject({ store: "fresh", priceCents: 89, promoCents: 69, promoFrom: "2026-12-10", promoTo: "2026-12-16" });
  });
  it("protirečivú veľkosť pošle na kontrolu, voľný tovar na váhu", () => {
    const matched = matchOffers("ceny-slovensko", offers, content);
    expect(matched.find((m) => m.product_name.includes("1,5kg"))).toMatchObject({ match: "review" });
    // 1 kg cibule po 100 g = 10 kusov, platí sa podľa množstva.
    expect(matched.find((m) => m.product_name === "CIBUĽA VOĽNÁ")).toMatchObject({ match: "matched", ingredient_id: "cibula", pack_amount: 10, pack_unit: "ks", loose: true });
  });
  it("pri zmene formátu skončí chybou, nie prázdnym zoznamom", async () => {
    const get = async (url: string) => (url.includes("hierarchy") ? '[{"id":"1","categoryName":"X"}]' : '{"count":2,"content":[{"a":1},{"b":2}]}');
    await expect(cenySlovensko.fetchOffers({ get, today: TODAY, log: () => {} })).rejects.toThrow("zmenilo formát");
  });
});

describe("lidl.sk", () => {
  it("nájde len potravinové kategórie, každú raz", () => {
    expect(foodCategories(html)).toEqual(["/h/ovocie-a-zelenina/h10071012", "/h/ryby-a-morske-plody/h10071050"]);
  });
  it("prečíta ponuky, vynechá nepotraviny a Lidl Plus drží zvlášť", () => {
    const offers = parsePage(html).map((p) => parseProduct(p, TODAY));
    expect(offers[0]).toMatchObject({ name: "Banány", priceCents: 159, promoCents: 99, loyaltyCents: 69, promoFrom: "2026-12-28", promoTo: "2027-01-03", perWeight: true });
    // Bez uvedenej platnosti platí iba v deň stiahnutia.
    expect(offers[1]).toMatchObject({ promoFrom: TODAY, promoTo: TODAY });
    expect(offers[2]).toBe("skip");
    const matched = matchOffers("lidl", offers.filter((o): o is RawOffer => typeof o === "object" && o !== null), content);
    expect(matched.map((m) => [m.ingredient_id, m.match])).toEqual([["banan", "matched"], ["losos", "matched"], ["skyr", "review"]]);
  });
  it("platnosť správne prejde cez koniec roka", () => {
    expect(parseValidity("od 28.12. - 03.01.", "2026-12-26")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(parseValidity("od 28.12. - 03.01.", "2027-01-02")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(parseValidity("od 04.01. - 10.01.", "2026-12-30")).toEqual({ from: "2027-01-04", to: "2027-01-10" });
    expect(parseValidity("Iba v predajniach", TODAY)).toBeNull();
    expect(parseValidity("od 31.02. - 35.02.", TODAY)).toBeNull();
  });
  it("stránka bez ponúk je chyba", async () => {
    await expect(lidl.fetchOffers({ get: async () => "<html></html>", today: TODAY, log: () => {} })).rejects.toThrow("zmenil formát");
  });
});

describe("pravidlá párovania", () => {
  it("odkazujú na existujúce suroviny a platné výrazy", () => {
    for (const rule of rules) {
      expect(content.ingredientById.has(rule.ingredient), rule.ingredient).toBe(true);
      for (const pattern of [rule.include, rule.exclude, rule.category, rule.excludeCategory]) expect(() => new RegExp(pattern ?? "")).not.toThrow();
      expect(rule.types ?? rule.include, `${rule.ingredient} by sedelo na všetko`).toBeDefined();
      // Text sa porovnáva bez diakritiky, výraz s ňou by nikdy nesedel.
      expect(JSON.stringify([rule.include, rule.exclude, rule.category]).normalize("NFD")).not.toMatch(/\p{M}/u);
    }
  });
  const offer = (name: string, over: Partial<RawOffer> = {}): RawOffer => ({
    store: "lidl", productKey: name, name, type: null, category: "Potraviny/Ovocie a zelenina", packAmount: 200, packUnit: "g", perWeight: false,
    priceCents: null, promoCents: 100, loyaltyCents: null, promoFrom: TODAY, promoTo: TODAY, observedOn: TODAY, doubt: null, ...over,
  });
  const match = (name: string, over?: Partial<RawOffer>) => matchOffers("lidl", [offer(name, over)], content).map((m) => `${m.match}:${m.ingredient_id}`)[0];
  it("nezamení podobné výrobky", () => {
    expect(match("Údené tofu")).toBe("matched:tofu-udene");
    expect(match("Tofu natural")).toBe("matched:tofu");
    expect(match("Tofu marinované")).toBe("review:tofu");
    expect(match("Skyr natural")).toBe("matched:skyr");
    expect(match("Skyr vanilkový")).toBe("review:skyr");
    expect(match("Údený losos")).toBe("matched:losos-udeny");
    expect(match("Kuracie prsné rezne", { category: "Potraviny/Mrazené mäso" })).toBe("review:kuracie-prsia");
    expect(match("Kuracie prsné rezne", { category: "Potraviny/Mäso a hydina" })).toBe("matched:kuracie-prsia");
    expect(match("Čučoriedky")).toBe("review:cucoriedky");
    expect(match("Banánové chipsy")).toBeUndefined();
    expect(match("Paprika mix", { packUnit: "g" })).toBe("review:paprika");
  });
  it("ochutený nápoj nie je obyčajný, ani keď je názov skrátený", () => {
    const table = [{ ingredient: "mlieko", source: "ceny-slovensko" as const, types: ["cd"], exclude: "prichut|\\bvan|cokol|banan", certain: true }];
    const drink = (name: string) => matchOffers("ceny-slovensko", [offer(name, { type: "cd", packAmount: 1000, packUnit: "ml" })], content, table);
    expect(drink("NÁPOJ SÓJ. VAN. 1l")).toEqual([]);
    expect(drink("SÓJOVÝ NÁPOJ NATUR 1l")[0]).toMatchObject({ match: "matched", ingredient_id: "mlieko" });
  });
  it("čo sedí na dve suroviny, nepoužije", () => {
    const table = [{ ingredient: "tofu", source: "lidl" as const, include: "tofu", certain: true }, { ingredient: "hummus", source: "lidl" as const, include: "hummus", certain: true }];
    expect(matchOffers("lidl", [offer("Tofu s hummusom")], content, table)[0]).toMatchObject({ match: "review", note: expect.stringContaining("viac surovín") });
  });
});

describe("slušné sťahovanie", () => {
  const server = (routes: Record<string, () => Response>) => {
    const log: string[] = [];
    const http: HttpDeps = {
      fetch: (async (url: string) => { log.push(url); const r = routes[new URL(url).pathname]; if (!r) throw new TypeError("connection reset"); return r(); }) as unknown as typeof fetch,
      sleep: async (ms) => void log.push(`pauza ${ms}`),
    };
    return { http, log };
  };
  it("rešpektuje robots.txt vrátane zástupných znakov", () => {
    const robots = "User-agent: *\nDisallow: /user-api/*\nDisallow: *search?q=*\nDisallow: *?offset=*\nAllow: /user-api/verejne$\n\nUser-agent: ZlyBot\nDisallow: /";
    expect(isAllowed(robots, "JedalnicekBot", "/h/ovocie-a-zelenina/h10071012")).toBe(true);
    expect(isAllowed(robots, "JedalnicekBot", "/h/ovocie/h1?offset=12")).toBe(false);
    expect(isAllowed(robots, "JedalnicekBot", "/user-api/x")).toBe(false);
    expect(isAllowed(robots, "JedalnicekBot", "/user-api/verejne")).toBe(true);
    expect(isAllowed(robots, "ZlyBot", "/h/ovocie")).toBe(false);
  });
  it("medzi požiadavkami čaká a zakázanú adresu nestiahne", async () => {
    const { http, log } = server({ "/robots.txt": () => new Response("User-agent: *\nDisallow: /tajne"), "/a": () => new Response("A") });
    const get = politeGet(lidl, http, () => {});
    expect(await get("https://x.test/a")).toBe("A");
    await expect(get("https://x.test/tajne/1")).rejects.toThrow("nepovoľuje");
    expect(log).toEqual(["https://x.test/robots.txt", "pauza 2000", "https://x.test/a"]);
  });
  it("pri blokovaní skončí hneď, bez opakovania", async () => {
    const { http, log } = server({ "/robots.txt": () => new Response("", { status: 404 }), "/a": () => new Response("", { status: 403 }) });
    await expect(politeGet(lidl, http, () => {})("https://x.test/a")).rejects.toThrow("HTTP 403");
    expect(log.filter((l) => l.endsWith("/a"))).toHaveLength(1);
  });
  it("nečitateľný robots.txt zastaví lidl.sk, cenyslovensko.sk pokračuje", async () => {
    const { http } = server({ "/a": () => new Response("A") });
    await expect(politeGet(lidl, http, () => {})("https://x.test/a")).rejects.toThrow("robots.txt");
    expect(await politeGet(cenySlovensko, http, () => {})("https://x.test/a")).toBe("A");
    const refused = server({ "/robots.txt": () => new Response("", { status: 403 }), "/a": () => new Response("A") });
    await expect(politeGet(lidl, refused.http, () => {})("https://x.test/a")).rejects.toThrow("robots.txt");
  });
});

it("zdroje sa dajú vypnúť", () => {
  expect(enabledSources("")).toEqual([]);
  expect(enabledSources("lidl").map((s) => s.id)).toEqual(["lidl"]);
  expect(enabledSources("ceny-slovensko, lidl")).toHaveLength(2);
});
