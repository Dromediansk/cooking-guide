import { describe, expect, it } from "vitest";
import { estimatePrice, type Offer } from "./estimate";

const offer = (over: Partial<Offer> = {}): Offer => ({
  source: "ceny-slovensko", store: "lidl", productName: "X", ingredientId: "vlocky", packAmount: 500, loose: false, priceCents: 65,
  promoCents: null, loyaltyCents: null, promoFrom: null, promoTo: null, observedOn: "2026-12-14", ...over,
});
const need = { ingredientId: "vlocky", amount: 700, wholePacksAmount: 1000 };
const price = (offers: Offer[], today = "2026-12-20", stores: ("lidl" | "fresh")[] = ["lidl", "fresh"]) => estimatePrice(need, offers, [], stores, today);

describe("cena položky", () => {
  it("počíta celé balenia obchodu, na váhu presné množstvo", () => {
    expect(price([offer()])?.cents).toBe(130);
    expect(price([offer({ packAmount: 400 })])?.cents).toBe(130);
    expect(price([offer({ packAmount: 1000, loose: true, priceCents: 200 })])?.cents).toBe(200);
  });
  it("neznáma cena je null, nikdy nula", () => {
    expect(price([])).toBeNull();
    expect(price([offer({ ingredientId: "ine" })])).toBeNull();
    expect(price([offer({ priceCents: null })])).toBeNull();
  });
  it("akcia platí len počas svojej platnosti, vrátane krajných dní", () => {
    const promo = offer({ promoCents: 40, promoFrom: "2026-12-18", promoTo: "2026-12-20" });
    expect(price([promo], "2026-12-17")).toMatchObject({ cents: 130, promoUntil: null });
    expect(price([promo], "2026-12-18")).toMatchObject({ cents: 80, promoUntil: "2026-12-20" });
    expect(price([promo], "2026-12-20")).toMatchObject({ cents: 80 });
    expect(price([promo], "2026-12-21")).toMatchObject({ cents: 130, promoUntil: null });
    // Leták bez bežnej ceny po skončení nepovie nič.
    expect(price([{ ...promo, priceCents: null }], "2026-12-21")).toBeNull();
  });
  it("Lidl Plus nikdy nie je hlavná cena", () => {
    const loyal = offer({ promoCents: 60, loyaltyCents: 50, promoFrom: "2026-12-18", promoTo: "2026-12-20" });
    expect(price([loyal])).toMatchObject({ cents: 120, loyaltyCents: 100 });
    expect(price([offer({ priceCents: null, loyaltyCents: 50, promoFrom: "2026-12-18", promoTo: "2026-12-20" })])).toBeNull();
  });
  it("neporovnáva obchody, berie prvý, ktorý cenu má", () => {
    const both = [offer({ priceCents: 90 }), offer({ store: "fresh", priceCents: 50 })];
    expect(price(both)?.store).toBe("lidl");
    expect(price(both, undefined, ["fresh", "lidl"])?.store).toBe("fresh");
    expect(price([both[1]!])?.store).toBe("fresh");
    expect(price([both[1]!], undefined, ["lidl"])).toBeNull();
  });
  it("starú cenu nepoužije, ručná má prednosť", () => {
    expect(price([offer()], "2027-02-01")).toBeNull();
    const manual = { ingredientId: "vlocky", store: "fresh" as const, priceCents: 99, packAmount: 500, observedOn: "2026-12-01" };
    expect(estimatePrice(need, [offer()], [manual], ["lidl"], "2026-12-20")).toMatchObject({ cents: 198, source: "rucna", store: "fresh" });
  });
});
