import type { ItemOp, ItemState } from "@/domain/shopping";
import type { PlanEntry } from "@/domain/types";
import type { ManualPrice, Offer, Store } from "@/prices/estimate";

export interface ShoppingPlan {
  id: string;
  startDate: string;
  endDate: string;
  confirmed: boolean;
  entries: PlanEntry[];
}
/** Všetko, čo treba na zobrazenie nákupu bez siete. */
export interface Snapshot {
  userId: string;
  householdId: string;
  stores: Store[];
  plans: ShoppingPlan[];
  items: Record<string, ItemState[]>;
  offers: Offer[];
  manualPrices: ManualPrice[];
}
export interface PendingOp {
  id: number;
  userId: string;
  planId: string;
  op: ItemOp;
}

export class OfflineError extends Error {}
export type LoadResult = Snapshot | "signed-out" | "no-household";

/** Rozhranie servera, aby sa synchronizácia dala testovať bez siete. */
export interface ShoppingApi {
  /** Kto je v zariadení prihlásený, bez čakania na sieť. */
  currentUser(): Promise<string | null>;
  /** Pri výpadku siete vyhodí OfflineError. */
  load(): Promise<LoadResult>;
  /** Vráti stav zo servera, `gone` ak týždeň už neexistuje, `rejected` ak zmeny server natrvalo odmietol. */
  apply(planId: string, ops: ItemOp[]): Promise<ItemState[] | "gone" | "rejected">;
  subscribe(householdId: string, on: { item(planId: string, item: ItemState): void; stale(): void }): () => void;
}
