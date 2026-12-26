import type { ItemField, ItemOp, ItemState } from "@/domain/shopping";
import { withPendingOps } from "@/domain/shopping";
import * as defaultLocal from "./local";
import { OfflineError, type PendingOp, type ShoppingApi, type Snapshot } from "./types";

export interface ShoppingState {
  phase: "loading" | "ready" | "signed-out" | "no-household" | "unavailable";
  snapshot: Snapshot | null;
  pending: PendingOp[];
  offline: boolean;
  /** Niečo, čo má človek vedieť, napr. že týždeň medzitým zmizol. */
  notice: string | null;
}
export const INITIAL_STATE: ShoppingState = { phase: "loading", snapshot: null, pending: [], offline: false, notice: null };

type Change = { field: ItemField; value: number | boolean; name?: string };
const TS = { bought: "boughtTs", atHome: "atHomeTs", deleted: "deletedTs" } as const;
const RETRY_MS = [3_000, 8_000, 20_000, 60_000];

/** Zo stavov servera vyberie pre každé pole novší. Neskoro doručená správa tak nič nevráti späť. */
function newer(a: ItemState | undefined, b: ItemState): ItemState {
  if (!a) return b;
  const pick = (ts: "boughtTs" | "atHomeTs" | "deletedTs") => ((a[ts] ?? "") > (b[ts] ?? "") ? a : b);
  const [bought, atHome, deleted] = [pick("boughtTs"), pick("atHomeTs"), pick("deletedTs")];
  return {
    key: b.key, name: b.name ?? a.name, bought: bought.bought, boughtTs: bought.boughtTs,
    atHome: atHome.atHome, atHomeTs: atHome.atHomeTs, deleted: deleted.deleted, deletedTs: deleted.deletedTs,
  };
}
const mergeItems = (old: ItemState[] = [], incoming: ItemState[]) => {
  const map = new Map(old.map((i) => [i.key, i]));
  for (const item of incoming) map.set(item.key, newer(map.get(item.key), item));
  return [...map.values()];
};

/**
 * Nákup, ktorý žije v zariadení. Ťuknutie sa hneď uloží lokálne a zobrazí,
 * na server odíde, keď je sieť. Zobrazený stav = stav servera + neodoslané zmeny.
 */
export class ShoppingStore {
  private state = INITIAL_STATE;
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private again = false;
  private failures = 0;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private unsubscribe: (() => void) | null = null;
  private subscribedTo: string | null = null;
  private memoryId = -1;
  private stopped = false;

  constructor(private api: ShoppingApi, private local: Pick<typeof defaultLocal, "readSnapshot" | "writeSnapshot" | "readOps" | "addOp" | "removeOps" | "clearLocalData"> = defaultLocal, private now = () => Date.now()) {}

  getState = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  private set(patch: Partial<ShoppingState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  async start() {
    this.stopped = false;
    try {
      const [snapshot, pending] = await Promise.all([this.local.readSnapshot(), this.local.readOps()]);
      if (snapshot) this.set({ phase: "ready", snapshot, pending: pending.filter((p) => p.userId === snapshot.userId) });
    } catch (error) {
      console.warn("Lokálne úložisko nie je dostupné:", error);
    }
    await this.sync();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.subscribedTo = null;
  }

  dismissNotice = () => this.set({ notice: null });

  /** Stav položiek týždňa vrátane neodoslaných zmien. */
  itemStates(planId: string): Map<string, ItemState> {
    return withPendingOps(this.state.snapshot?.items[planId] ?? [], this.state.pending.filter((p) => p.planId === planId).map((p) => p.op));
  }

  async change(planId: string, key: string, change: Change) {
    const { snapshot } = this.state;
    if (!snapshot) return;
    // Zmena musí byť novšia než to, čo človek vidí, aj keď hodiny telefónu meškajú.
    const seen = this.itemStates(planId).get(key)?.[TS[change.field]];
    const ts = new Date(Math.max(this.now(), seen ? Date.parse(seen) + 1 : 0)).toISOString();
    const entry = { userId: snapshot.userId, planId, op: { key, ts, ...change } as ItemOp };
    const temporary: PendingOp = { ...entry, id: this.memoryId-- };
    // Najprv na obrazovku, až potom na disk: ťuknutie nesmie čakať.
    this.set({ pending: [...this.state.pending, temporary] });
    try {
      const id = await this.local.addOp(entry);
      if (this.state.pending.includes(temporary)) this.set({ pending: this.state.pending.map((p) => (p === temporary ? { ...p, id } : p)) });
      // Medzitým už odišla na server, z fronty na disku ju treba vyradiť.
      else await this.local.removeOps([id]);
    } catch (error) {
      console.warn("Zmena je len v pamäti, lokálne úložisko zlyhalo:", error);
    }
    await this.sync();
  }

  /** Odošle čakajúce zmeny a načíta stav. Naraz beží najviac jedna. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.syncOnce();
      } while (this.again && !this.state.offline);
    })().finally(() => { this.running = null; });
    return this.running;
  }

  private async syncOnce() {
    clearTimeout(this.retry);
    try {
      await this.flush();
      const loaded = await this.api.load();
      if (loaded === "signed-out" || loaded === "no-household") {
        // Neodoslané zmeny ostávajú v zariadení, kým sa človek znova neprihlási.
        this.set({ phase: loaded, offline: false });
        return;
      }
      const previous = this.state.snapshot;
      const same = previous?.userId === loaded.userId && previous.householdId === loaded.householdId;
      const items = Object.fromEntries(loaded.plans.map((p) => [p.id, same ? mergeItems(previous.items[p.id], loaded.items[p.id] ?? []) : loaded.items[p.id] ?? []]));
      const snapshot = { ...loaded, items };
      this.failures = 0;
      let { pending } = this.state;
      if (previous?.userId !== loaded.userId) {
        // Iný účet v tom istom zariadení: cudzie zmeny nikdy neposielať pod týmto účtom.
        pending = (await this.local.readOps().catch(() => [])).filter((p) => p.userId === loaded.userId);
        if (pending.length > 0) this.again = true;
      }
      this.set({ phase: "ready", snapshot, pending, offline: false });
      await this.persist();
      this.listen(loaded.householdId);
    } catch (error) {
      if (!(error instanceof OfflineError)) console.error("Synchronizácia nákupu:", error);
      this.set({ offline: true, phase: this.state.phase === "loading" ? "unavailable" : this.state.phase });
      if (this.stopped) return;
      this.retry = setTimeout(() => void this.sync(), RETRY_MS[Math.min(this.failures++, RETRY_MS.length - 1)]);
    }
  }

  private async flush() {
    if (this.state.pending.length === 0) return;
    // Zmeny patria účtu, ktorý ich urobil. Pod iným by ich server odmietol a stratili by sa.
    if ((await this.api.currentUser()) !== this.state.snapshot?.userId) return;
    while (this.state.snapshot && this.state.pending.length > 0) {
      const planId = this.state.pending[0]!.planId;
      const batch = this.state.pending.filter((p) => p.planId === planId).slice(0, 200);
      const result = await this.api.apply(planId, batch.map((p) => p.op));
      const { snapshot } = this.state;
      // Id sa mohlo medzitým zmeniť z dočasného na trvalé, preto sa porovnáva samotná zmena.
      const sent = new Set(batch.map((p) => p.op));
      const done = this.state.pending.filter((p) => sent.has(p.op));
      if (Array.isArray(result)) {
        this.set({
          pending: this.state.pending.filter((p) => !sent.has(p.op)),
          snapshot: snapshot && { ...snapshot, items: { ...snapshot.items, [planId]: mergeItems(snapshot.items[planId], result) } },
        });
      } else {
        this.set({
          pending: this.state.pending.filter((p) => !sent.has(p.op)),
          notice: result === "gone" ? "Týždeň, v ktorom si odškrtával/a, už neexistuje. Zmeny sa nedali uložiť."
            : `Server neprijal zmeny v nákupe (${batch.length}). Skontroluj odškrtnuté položky.`,
        });
      }
      // Najprv uložiť výsledok, až potom zahodiť z fronty: pád medzitým zmenu len zopakuje.
      await this.persist();
      await this.local.removeOps(done.map((p) => p.id).filter((id) => id > 0)).catch((e) => console.warn(e));
    }
  }

  private async persist() {
    if (this.state.snapshot) await this.local.writeSnapshot(this.state.snapshot).catch((e) => console.warn("Zoznam sa neuložil do zariadenia:", e));
  }

  private listen(householdId: string) {
    if (this.stopped || this.subscribedTo === householdId) return;
    this.unsubscribe?.();
    this.subscribedTo = householdId;
    this.unsubscribe = this.api.subscribe(householdId, {
      item: (planId, item) => {
        const { snapshot } = this.state;
        if (!snapshot) return;
        this.set({ snapshot: { ...snapshot, items: { ...snapshot.items, [planId]: mergeItems(snapshot.items[planId], [item]) } } });
        void this.persist();
      },
      stale: () => void this.sync(),
    });
  }
}
