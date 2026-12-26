import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Database } from "./database.types";
import { assertSupabaseEnv, SUPABASE_KEY, SUPABASE_URL } from "./env";

/** A client with the signed-in user's rights. Everything goes through RLS. */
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
          // Cookies cannot be set in a server component; proxy.ts takes care of refreshing the session.
        }
      },
    },
  });
});
