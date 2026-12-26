import type { Content } from "./content";
import { byDateAndSlot } from "./cooking";
import { DEPARTMENTS, type Department, type PlanEntry, type Slot, type Unit } from "./types";

export interface ShoppingNeed {
  ingredientId: string;
  name: string;
  department: Department;
  unit: Unit;
  /** Exactly what the plan needs. */
  needed: number;
  packSize: number;
  packLabel: string;
  uses: { date: string; slot: Slot; mealId: string; portions: number; amount: number }[];
}

/** Removes errors such as 0.1 + 0.2 from sums. */
const clean = (n: number) => Math.round(n * 1e6) / 1e6;
export const packsFor = (amount: number, packSize: number) => Math.ceil(clean(amount / packSize));

/** Amount = the sum over meals: portion × number of people at that meal. */
export function shoppingNeeds(entries: PlanEntry[], content: Content): ShoppingNeed[] {
  const needs = new Map<string, ShoppingNeed>();
  for (const entry of [...entries].sort(byDateAndSlot)) {
    const meal = !entry.free && entry.mealId ? content.mealById.get(entry.mealId) : undefined;
    const portions = entry.eaterIds.length;
    if (!meal || portions === 0) continue;
    for (const { id, amount } of meal.ingredients) {
      const ingredient = content.ingredientById.get(id)!;
      const need = needs.get(id) ?? {
        ingredientId: id, name: ingredient.name, department: ingredient.department, unit: ingredient.unit,
        needed: 0, packSize: ingredient.pack.size, packLabel: ingredient.pack.label, uses: [],
      };
      need.needed = clean(need.needed + amount * portions);
      need.uses.push({ date: entry.date, slot: entry.slot, mealId: meal.id, portions, amount: clean(amount * portions) });
      needs.set(id, need);
    }
  }
  return [...needs.values()].sort((a, b) =>
    DEPARTMENTS.indexOf(a.department) - DEPARTMENTS.indexOf(b.department) || a.name.localeCompare(b.name, "sk"));
}

/** The stored state of one item. `key` is an ingredient id or `vlastna:<uuid>`. */
export interface ItemState {
  key: string;
  /** Only for a custom item. */
  name: string | null;
  /** How much of the needed amount is bought, in the ingredient's unit. Custom item: 0 or 1. */
  bought: number;
  atHome: boolean;
  deleted: boolean;
  boughtTs: string | null;
  atHomeTs: string | null;
  deletedTs: string | null;
}

export type ItemField = "bought" | "atHome" | "deleted";
/** One change to an item. Times are ISO in UTC, so they can be compared as text. */
export type ItemOp = { key: string; ts: string; name?: string } & (
  | { field: "bought"; value: number }
  | { field: "atHome"; value: boolean }
  | { field: "deleted"; value: boolean }
);

const emptyState = (key: string): ItemState => ({
  key, name: null, bought: 0, atHome: false, deleted: false, boughtTs: null, atHomeTs: null, deletedTs: null,
});

/** The newer change to a field wins. The database function `apply_shopping_ops` has the same rule. */
export function applyOp(state: ItemState | undefined, op: ItemOp): ItemState {
  const base = state ?? emptyState(op.key);
  const named = op.name && !base.name ? { ...base, name: op.name } : base;
  const tsField = `${op.field}Ts` as const;
  const last = named[tsField];
  if (last !== null && last > op.ts) return named;
  return { ...named, [op.field]: op.value, [tsField]: op.ts };
}

/** The server state with the changes not yet sent applied on top. */
export function withPendingOps(server: ItemState[], pending: ItemOp[]): Map<string, ItemState> {
  const states = new Map(server.map((s) => [s.key, s]));
  for (const op of pending) states.set(op.key, applyOp(states.get(op.key), op));
  return states;
}

export interface ShoppingRow {
  key: string;
  name: string;
  department: Department | "vlastne";
  need: ShoppingNeed | null;
  /** How much is left to buy; 0 once checked off. */
  remaining: number;
  packs: number;
  /** Partly bought, and the plan has grown since. */
  topUp: boolean;
  status: "todo" | "bought" | "atHome";
}

export const CUSTOM_PREFIX = "vlastna:";

export function shoppingRows(needs: ShoppingNeed[], states: ReadonlyMap<string, ItemState>): ShoppingRow[] {
  const rows = needs.map((need): ShoppingRow => {
    const state = states.get(need.ingredientId);
    const bought = state?.bought ?? 0;
    const remaining = clean(Math.max(0, need.needed - bought));
    const status = state?.atHome ? "atHome" : remaining === 0 ? "bought" : "todo";
    const shown = remaining === 0 ? need.needed : remaining;
    return {
      key: need.ingredientId, name: need.name, department: need.department, need, remaining,
      packs: packsFor(shown, need.packSize), topUp: status === "todo" && bought > 0, status,
    };
  });
  const custom = [...states.values()]
    .filter((s) => s.key.startsWith(CUSTOM_PREFIX) && !s.deleted && s.name)
    .sort((a, b) => a.name!.localeCompare(b.name!, "sk"))
    .map((s): ShoppingRow => ({
      key: s.key, name: s.name!, department: "vlastne", need: null, remaining: s.bought > 0 ? 0 : 1, packs: 1, topUp: false,
      status: s.atHome ? "atHome" : s.bought > 0 ? "bought" : "todo",
    }));
  return [...rows, ...custom];
}

/** How much to record as bought: whole packs, because that is what you really take home. */
export const boughtAmount = (need: ShoppingNeed | null, alreadyBought: number) =>
  need ? clean(alreadyBought + packsFor(Math.max(0, need.needed - alreadyBought), need.packSize) * need.packSize) : 1;
