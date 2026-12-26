import { addDays, bratislavaDate } from "@/domain/dates";
import type { ItemState } from "@/domain/shopping";
import type { Slot } from "@/domain/types";
import type { Store } from "@/prices/estimate";
import { browserClient } from "../supabase/browser";
import type { Tables } from "../supabase/database.types";
import { OfflineError, type ShoppingApi } from "./types";

// The same time format from the database and the browser, so that it can be compared as text.
const iso = (ts: string | null) => (ts === null ? null : new Date(ts).toISOString());
const toItem = (r: Tables<"shopping_items">): ItemState => ({
  key: r.key, name: r.name, bought: Number(r.bought), atHome: r.at_home, deleted: r.deleted,
  boughtTs: iso(r.bought_ts), atHomeTs: iso(r.at_home_ts), deletedTs: iso(r.deleted_ts),
});

/** A network, server or sign-in outage is worth retrying; a data error is not. */
const temporary = (status: number) => status === 0 || status === 401 || status === 403 || status === 408 || status === 429 || status >= 500;

function check<T>(result: { data: T | null; error: { message: string } | null; status: number }): T {
  if (!result.error) return result.data as T;
  if (temporary(result.status)) throw new OfflineError(result.error.message);
  throw new Error(result.error.message);
}
/** Prices are an extra: when they fail, the list keeps working. */
const optional = <T,>(result: { data: T[] | null; error: unknown }): T[] => (result.error ? [] : result.data ?? []);

export const supabaseApi: ShoppingApi = {
  async currentUser() {
    return (await browserClient().auth.getSession()).data.session?.user.id ?? null;
  },

  async load() {
    const supabase = browserClient();
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (!session) {
      if (sessionError?.name === "AuthRetryableFetchError" || !navigator.onLine) throw new OfflineError("Prihlásenie sa nedá obnoviť bez siete");
      return "signed-out";
    }
    const since = addDays(bratislavaDate(new Date()), -6);
    const [household, plans, offers, manual] = await Promise.all([
      supabase.from("households").select("id, stores").maybeSingle(),
      supabase.from("plans").select("id, start_date, confirmed_at, plan_entries(date, slot, meal_id, eater_ids, locked, free, empty_reason), shopping_items(*)").gte("start_date", since).order("start_date"),
      supabase.from("price_offers").select("*").eq("match", "matched"),
      supabase.from("manual_prices").select("*"),
    ]);
    const home = check<{ id: string; stores: string[] } | null>(household);
    if (!home) return "no-household";
    const rows = check(plans);
    return {
      userId: session.user.id, householdId: home.id, stores: home.stores as Store[],
      plans: rows.map((p) => ({
        id: p.id, startDate: p.start_date, endDate: addDays(p.start_date, 6), confirmed: p.confirmed_at !== null,
        entries: p.plan_entries.map((e) => ({
          date: e.date, slot: e.slot as Slot, mealId: e.meal_id, eaterIds: e.eater_ids, locked: e.locked, free: e.free, emptyReason: e.empty_reason,
        })),
      })),
      items: Object.fromEntries(rows.map((p) => [p.id, p.shopping_items.map(toItem)])),
      offers: optional(offers).flatMap((o) => o.ingredient_id === null ? [] : [{
        source: o.source, store: o.store as Store, productName: o.product_name, ingredientId: o.ingredient_id, packAmount: Number(o.pack_amount),
        loose: o.loose, priceCents: o.price_cents, promoCents: o.promo_cents, loyaltyCents: o.loyalty_cents,
        promoFrom: o.promo_from, promoTo: o.promo_to, observedOn: o.observed_on,
      }]),
      manualPrices: optional(manual).map((m) => ({
        ingredientId: m.ingredient_id, store: m.store as Store, priceCents: m.price_cents, packAmount: Number(m.pack_amount), observedOn: m.observed_on,
      })),
    };
  },

  async apply(planId, ops) {
    const { data, error, status } = await browserClient().rpc("apply_shopping_ops", { p_plan: planId, p_ops: ops });
    if (!error) return data.map(toItem);
    if (error.message === "plan_not_found") return "gone";
    if (temporary(status)) throw new OfflineError(error.message);
    console.error("Server odmietol zmeny:", error);
    return "rejected";
  },

  subscribe(householdId, on) {
    const supabase = browserClient();
    const filter = `household_id=eq.${householdId}`;
    const channel = supabase.channel(`shopping:${householdId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shopping_items", filter }, ({ new: row }) => {
        if ("plan_id" in row) on.item(row.plan_id as string, toItem(row as Tables<"shopping_items">));
      })
      // The plan version grows with every change to the meals.
      .on("postgres_changes", { event: "*", schema: "public", table: "plans", filter }, () => on.stale())
      // "SUBSCRIBED" arrives before the database starts sending changes. Only this message means nothing will be missed;
      // whatever changed until then (including during a connection outage) must be fetched.
      .on("system", {}, (message: { extension?: string; status?: string; message?: string }) => {
        if (message.extension !== "postgres_changes") return;
        if (message.status === "ok") on.stale();
        else console.warn("Live changes are not working, the list refreshes on an interval:", message.message);
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  },
};

export async function saveManualPrice(householdId: string, price: { ingredientId: string; store: Store; priceCents: number; packAmount: number } | { ingredientId: string; remove: true }): Promise<boolean> {
  const table = browserClient().from("manual_prices");
  const { error } = "remove" in price
    ? await table.delete().eq("household_id", householdId).eq("ingredient_id", price.ingredientId)
    : await table.upsert({
      household_id: householdId, ingredient_id: price.ingredientId, store: price.store, price_cents: price.priceCents,
      pack_amount: price.packAmount, observed_on: bratislavaDate(new Date()),
    });
  return !error;
}
