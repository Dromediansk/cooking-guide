import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { content } from "@/domain/content";
import { refreshAll, refreshSource } from "@/server/prices/refresh";
import type { PriceSource, RawOffer } from "@/server/prices/types";
import { admin, cleanup, newUser, sql } from "./helpers";

// Its own source name, so that the test does not overwrite prices that were really downloaded.
const id = `test-${randomUUID().slice(0, 8)}`;
afterAll(async () => {
  await sql.query("delete from public.price_offers where source = $1", [id]);
  await sql.query("delete from public.price_runs where source = $1", [id]);
  await cleanup();
});

it("a source outage keeps the last valid data and is not retried that day", async () => {
  const offer: RawOffer = {
    store: "lidl", productKey: "1", name: "Banány", type: null, category: null, packAmount: 1000, packUnit: "g", perWeight: true,
    priceCents: 159, promoCents: 99, loyaltyCents: 69, promoFrom: "2026-12-21", promoTo: "2026-12-27", observedOn: "2026-12-26", doubt: null,
  };
  let calls = 0;
  let broken = false;
  const source: PriceSource = { id, whenRobotsUnreadable: "stop", fetchOffers: async () => { calls++; if (broken) throw new Error("HTTP 403"); return [offer]; } };
  const run = (now: string) => refreshSource(source, admin as never, content, { now: new Date(now), log: () => {} });
  const stored = async () => (await sql.query("select product_name, promo_cents from public.price_offers where source = $1", [id])).rows;

  // A source with a test name has no rules, so the row is inserted directly.
  expect((await run("2026-12-26T05:00:00Z")).status).toBe("ok");
  const { error } = await admin.rpc("replace_price_offers", {
    p_source: id, p_offers: [{ store: "lidl", product_key: "1", product_name: "Banány", ingredient_id: "banan", match: "matched", pack_amount: 8.7, pack_unit: "ks", loose: true, price_cents: 159, promo_cents: 99, promo_from: "2026-12-21", promo_to: "2026-12-27", observed_on: "2026-12-26" }],
  });
  expect(error).toBeNull();
  expect((await run("2026-12-26T20:00:00Z")).status).toBe("skipped");
  expect(calls).toBe(1);

  broken = true;
  expect(await run("2026-12-27T05:00:00Z")).toMatchObject({ status: "failed", message: expect.stringContaining("HTTP 403") });
  expect(await stored()).toEqual([{ product_name: "Banány", promo_cents: 99 }]);
  expect((await run("2026-12-27T06:00:00Z")).status).toBe("skipped");
  expect(calls).toBe(2);

  // A shop that reported nothing today keeps its last prices.
  const fresh = { store: "fresh", product_key: "2", product_name: "Citróny", ingredient_id: "citron", match: "matched", pack_amount: 1, pack_unit: "ks", loose: false, price_cents: 30, observed_on: "2026-12-27" };
  await admin.rpc("replace_price_offers", { p_source: id, p_offers: [fresh] });
  expect(await stored()).toHaveLength(2);
  await admin.rpc("replace_price_offers", { p_source: id, p_offers: [{ ...fresh, product_name: "Citróny voľné" }] });
  expect((await stored()).map((o) => o.product_name).sort()).toEqual(["Banány", "Citróny voľné"]);

  const user = await newUser();
  const { data } = await user.client.from("price_offers").select("ingredient_id").eq("source", id);
  expect(data).toHaveLength(2);
  expect((await user.client.from("price_offers").insert({ ...fresh, source: id, product_key: "3" })).error).not.toBeNull();

  // A source that is off disappears with its prices, and nothing is downloaded.
  expect(await refreshAll(admin as never, content, { log: () => {} }, [], [source])).toEqual([]);
  expect(await stored()).toEqual([]);
  expect(calls).toBe(2);
});
