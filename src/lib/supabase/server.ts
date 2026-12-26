import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Database } from "./database.types";
import { assertSupabaseEnv, SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Klient s právami prihláseného používateľa. Všetko prechádza cez RLS. */
export const serverClient = cache(async () => {
  assertSupabaseEnv();
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        try {
          for (const { name, value, options } of all) store.set(name, value, options);
        } catch {
          // V serverovom komponente sa cookies nastaviť nedajú; obnovu prihlásenia robí proxy.ts.
        }
      },
    },
  });
});
