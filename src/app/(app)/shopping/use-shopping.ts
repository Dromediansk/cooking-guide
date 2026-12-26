"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { supabaseApi } from "@/lib/shopping/api";
import { INITIAL_STATE, ShoppingStore } from "@/lib/shopping/store";

/** A safety net in case the live connection silently fails. */
const REFRESH_MS = 20_000;

export function useShopping() {
  const [store] = useState(() => new ShoppingStore(supabaseApi));
  const state = useSyncExternalStore(store.subscribe, store.getState, () => INITIAL_STATE);
  useEffect(() => {
    void store.start();
    const wake = () => { if (document.visibilityState === "visible") void store.sync(); };
    const timer = setInterval(wake, REFRESH_MS);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      store.stop();
    };
  }, [store]);
  return { store, state };
}
