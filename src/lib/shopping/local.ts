import { openDB, type DBSchema } from "idb";
import type { PendingOp, Snapshot } from "./types";

interface Schema extends DBSchema {
  snapshot: { key: "current"; value: Snapshot };
  ops: { key: number; value: Omit<PendingOp, "id"> & { id?: number } };
}

const open = () => openDB<Schema>("jedalnicek", 1, {
  upgrade(db) {
    db.createObjectStore("snapshot");
    db.createObjectStore("ops", { keyPath: "id", autoIncrement: true });
  },
});
let connection: ReturnType<typeof open> | null = null;
const db = () => (connection ??= open().catch((error) => {
  connection = null;
  throw error;
}));

export const readSnapshot = async () => (await db()).get("snapshot", "current");
export async function writeSnapshot(snapshot: Snapshot): Promise<void> {
  await (await db()).put("snapshot", snapshot, "current");
}
export const readOps = async () => (await (await db()).getAll("ops")) as PendingOp[];
export const addOp = async (op: Omit<PendingOp, "id">) => (await db()).add("ops", op);

export async function removeOps(ids: number[]) {
  const tx = (await db()).transaction("ops", "readwrite");
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}
/** How many changes have not reached the server yet. */
export const countPending = async () => (await db()).count("ops").catch(() => 0);

/** On sign-out, so that no household data stays on the device. */
export async function clearLocalData() {
  try {
    const tx = (await db()).transaction(["snapshot", "ops"], "readwrite");
    await Promise.all([tx.objectStore("snapshot").clear(), tx.objectStore("ops").clear(), tx.done]);
  } catch (error) {
    console.warn("Could not delete local data:", error);
  }
}
