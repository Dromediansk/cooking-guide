import { describe, expect, it } from "vitest";
import { estimatePrice, type Offer } from "./estimate";

const offer = (over: Partial<Offer> = {}): Offer => ({
  source: "ceny-slovensko", store: "lidl", productName: "X", ingredientId: "vlocky", packAmount: 500, loose: false, priceCents: 65,
  promoCents: null, loyaltyCents: null, promoFrom: null, promoTo: null, observedOn: "2026-12-14", ...over,
});
const need = { ingredientId: "vlocky", amount: 700, wholePacksAmount: 1000 };
const price = (offers: Offer[], today = "2026-12-20", stores: ("lidl" | "fresh")[] = ["lidl", "fresh"]) => estimatePrice(need, offers, [], stores, today);

describe("item price", () => {
  it("counts whole shop packs, or the exact amount when sold by weight", () => {
    expect(price([offer()])?.cents).toBe(130);
    expect(price([offer({ packAmount: 400 })])?.cents).toBe(130);
    expect(price([offer({ packAmount: 1000, loose: true, priceCents: 200 })])?.cents).toBe(200);
  });
  it("an unknown price is null, never zero", () => {
    expect(price([])).toBeNull();
    expect(price([offer({ ingredientId: "ine" })])).toBeNull();
    expect(price([offer({ priceCents: null })])).toBeNull();
  });
  it("a promotion applies only while valid, including the first and last day", () => {
    const promo = offer({ promoCents: 40, promoFrom: "2026-12-18", promoTo: "2026-12-20" });
    expect(price([promo], "2026-12-17")).toMatchObject({ cents: 130, promoUntil: null });
    expect(price([promo], "2026-12-18")).toMatchObject({ cents: 80, promoUntil: "2026-12-20" });
    expect(price([promo], "2026-12-20")).toMatchObject({ cents: 80 });
    expect(price([promo], "2026-12-21")).toMatchObject({ cents: 130, promoUntil: null });
    // A flyer without a regular price says nothing once it ends.
    expect(price([{ ...promo, priceCents: null }], "2026-12-21")).toBeNull();
  });
  it("Lidl Plus is never the main price", () => {
    const loyal = offer({ promoCents: 60, loyaltyCents: 50, promoFrom: "2026-12-18", promoTo: "2026-12-20" });
    expect(price([loyal])).toMatchObject({ cents: 120, loyaltyCents: 100 });
    expect(price([offer({ priceCents: null, loyaltyCents: 50, promoFrom: "2026-12-18", promoTo: "2026-12-20" })])).toBeNull();
  });
  it("does not compare shops, takes the first one that has a price", () => {
    const both = [offer({ priceCents: 90 }), offer({ store: "fresh", priceCents: 50 })];
    expect(price(both)?.store).toBe("lidl");
    expect(price(both, undefined, ["fresh", "lidl"])?.store).toBe("fresh");
    expect(price([both[1]!])?.store).toBe("fresh");
    expect(price([both[1]!], undefined, ["lidl"])).toBeNull();
  });
  it("does not use an old price, and a manual one takes precedence", () => {
    expect(price([offer()], "2027-02-01")).toBeNull();
    const manual = { ingredientId: "vlocky", store: "fresh" as const, priceCents: 99, packAmount: 500, observedOn: "2026-12-01" };
    expect(estimatePrice(need, [offer()], [manual], ["lidl"], "2026-12-20")).toMatchObject({ cents: 198, source: "rucna", store: "fresh" });
  });
});
