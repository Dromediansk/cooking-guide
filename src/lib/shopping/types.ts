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
/** Everything needed to show the shopping list without a network. */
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

/** The server interface, so that synchronisation can be tested without a network. */
export interface ShoppingApi {
  /** Who is signed in on the device, without waiting for the network. */
  currentUser(): Promise<string | null>;
  /** Throws OfflineError when the network is down. */
  load(): Promise<LoadResult>;
  /** Returns the server state, `gone` if the week no longer exists, `rejected` if the server permanently refused the changes. */
  apply(planId: string, ops: ItemOp[]): Promise<ItemState[] | "gone" | "rejected">;
  subscribe(householdId: string, on: { item(planId: string, item: ItemState): void; stale(): void }): () => void;
}
