import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { applyOp, type ItemOp, type ItemState } from "@/domain/shopping";
import * as local from "./local";
import { ShoppingStore } from "./store";
import { OfflineError, type ShoppingApi, type Snapshot } from "./types";

const PLAN = "p1";
/** An in-memory server with the same rule as the database; the network can be switched off. */
class FakeServer {
  items = new Map<string, ItemState>();
  online = true;
  userId = "u1";
  planGone = false;
  received: ItemOp[] = [];
  private listeners = new Set<(planId: string, item: ItemState) => void>();
  /** Loses the reply: the change is written, but the device never learns about it. */
  loseNextReply = false;

  api(): ShoppingApi {
    const net = async () => { await Promise.resolve(); if (!this.online) throw new OfflineError("no network"); };
    return {
      currentUser: async () => this.userId,
      load: async (): Promise<Snapshot> => {
        await net();
        return {
          userId: this.userId, householdId: `h-${this.userId}`, stores: [], offers: [], manualPrices: [],
          plans: [{ id: PLAN, startDate: "2026-12-28", endDate: "2027-01-03", confirmed: true, entries: [] }],
          items: { [PLAN]: [...this.items.values()] },
        };
      },
      apply: async (planId, ops) => {
        await net();
        if (this.planGone) return "gone";
        this.received.push(...ops);
        for (const op of ops) this.items.set(op.key, applyOp(this.items.get(op.key), op));
        const changed = [...new Set(ops.map((o) => o.key))].map((k) => this.items.get(k)!);
        for (const item of changed) for (const l of this.listeners) l(planId, item);
        if (this.loseNextReply) { this.loseNextReply = false; throw new OfflineError("the reply was lost"); }
        return changed;
      },
      subscribe: (_, on) => {
        this.listeners.add(on.item);
        return () => void this.listeners.delete(on.item);
      },
    };
  }
}
/** A second device with its own storage. */
const memoryLocal = () => {
  let snapshot: Snapshot | undefined;
  let next = 1;
  const ops = new Map<number, Parameters<typeof local.addOp>[0]>();
  return {
    readSnapshot: async () => snapshot, writeSnapshot: async (s: Snapshot) => { snapshot = s; },
    readOps: async () => [...ops].map(([id, op]) => ({ ...op, id })), addOp: async (op: Parameters<typeof local.addOp>[0]) => { ops.set(next, op); return next++; },
    removeOps: async (ids: number[]) => { for (const id of ids) ops.delete(id); }, clearLocalData: async () => { ops.clear(); snapshot = undefined; },
  };
};
const bought = (store: ShoppingStore, key: string) => store.itemStates(PLAN).get(key)?.bought ?? 0;

let server: FakeServer;
beforeEach(async () => {
  await local.clearLocalData();
  server = new FakeServer();
});

describe("shopping on the device", () => {
  it("changes made offline survive closing the app and are sent after reconnecting", async () => {
    const first = new ShoppingStore(server.api());
    await first.start();
    server.online = false;
    await first.change(PLAN, "tofu", { field: "bought", value: 200 });
    await first.change(PLAN, "ryza", { field: "atHome", value: true });
    expect(first.getState().offline).toBe(true);
    expect(bought(first, "tofu")).toBe(200);
    first.stop();
    expect(server.items.size).toBe(0);

    const reopened = new ShoppingStore(server.api());
    await reopened.start();
    expect(reopened.getState()).toMatchObject({ phase: "ready", offline: true });
    expect(bought(reopened, "tofu")).toBe(200);

    server.online = true;
    await reopened.sync();
    expect(reopened.getState()).toMatchObject({ offline: false, pending: [] });
    expect(await local.countPending()).toBe(0);
    expect(server.items.get("tofu")).toMatchObject({ bought: 200 });
    expect(server.items.get("ryza")).toMatchObject({ atHome: true });
    reopened.stop();
  });

  it("a check-off appears live on the other device", async () => {
    const [phone, tablet] = [new ShoppingStore(server.api()), new ShoppingStore(server.api(), memoryLocal())];
    await Promise.all([phone.start(), tablet.start()]);
    await phone.change(PLAN, "tofu", { field: "bought", value: 200 });
    expect(bought(tablet, "tofu")).toBe(200);
    phone.stop(); tablet.stop();
  });

  it("an older offline change does not overwrite a newer one from another device, and no other item is lost", async () => {
    let clock = Date.parse("2026-12-28T10:00:00Z");
    const [phone, tablet] = [new ShoppingStore(server.api(), local, () => clock), new ShoppingStore(server.api(), memoryLocal(), () => clock)];
    await Promise.all([phone.start(), tablet.start()]);
    server.online = false;
    await phone.change(PLAN, "tofu", { field: "bought", value: 200 });
    await phone.change(PLAN, "skyr", { field: "bought", value: 400 });
    server.online = true;
    clock += 60_000;
    await tablet.change(PLAN, "tofu", { field: "bought", value: 200 });
    clock += 1000;
    await tablet.change(PLAN, "tofu", { field: "bought", value: 0 });
    await phone.sync();
    for (const device of [phone, tablet]) {
      expect(bought(device, "tofu")).toBe(0);
      expect(bought(device, "skyr")).toBe(400);
    }
    phone.stop(); tablet.stop();
  });

  it("a phone with a slow clock can undo a check-off from another device", async () => {
    const [ahead, behind] = [new ShoppingStore(server.api(), memoryLocal(), () => 2_000_000), new ShoppingStore(server.api(), local, () => 1_000_000)];
    await Promise.all([ahead.start(), behind.start()]);
    await ahead.change(PLAN, "tofu", { field: "bought", value: 200 });
    await behind.change(PLAN, "tofu", { field: "bought", value: 0 });
    expect(bought(ahead, "tofu")).toBe(0);
    ahead.stop(); behind.stop();
  });

  it("a lost reply only repeats the change", async () => {
    const store = new ShoppingStore(server.api());
    await store.start();
    server.loseNextReply = true;
    await store.change(PLAN, "tofu", { field: "bought", value: 200 });
    expect(store.getState().pending).toHaveLength(1);
    await store.sync();
    expect(store.getState().pending).toHaveLength(0);
    expect(bought(store, "tofu")).toBe(200);
    store.stop();
  });

  it("fast tapping ends in the last state and empties the queue", async () => {
    const store = new ShoppingStore(server.api(), local, () => 5_000);
    await store.start();
    await Promise.all(Array.from({ length: 21 }, (_, i) => store.change(PLAN, "tofu", { field: "bought", value: i % 2 === 0 ? 200 : 0 })));
    await store.sync();
    expect(bought(store, "tofu")).toBe(200);
    expect(server.items.get("tofu")!.bought).toBe(200);
    expect(await local.countPending()).toBe(0);
    store.stop();
  });

  it("changes of one account are not sent under another", async () => {
    const first = new ShoppingStore(server.api());
    await first.start();
    server.online = false;
    await first.change(PLAN, "tofu", { field: "bought", value: 200 });
    first.stop();
    server.online = true;
    server.userId = "u2";
    const second = new ShoppingStore(server.api());
    // The account has changed, but the device only finds out when loading.
    await second.start();
    expect(second.getState().snapshot?.userId).toBe("u2");
    expect(server.received).toEqual([]);
    second.stop();
    // Once the original account returns, the change is delivered.
    server.userId = "u1";
    const back = new ShoppingStore(server.api());
    await back.start();
    await back.sync();
    expect(server.items.get("tofu")).toMatchObject({ bought: 200 });
    back.stop();
  });

  it("warns about a week that has disappeared and does not get stuck", async () => {
    const store = new ShoppingStore(server.api());
    await store.start();
    server.planGone = true;
    await store.change(PLAN, "tofu", { field: "bought", value: 200 });
    expect(store.getState().notice).toContain("už neexistuje");
    expect(store.getState().pending).toEqual([]);
    store.stop();
  });
});
