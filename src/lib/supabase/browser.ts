import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Knižnica drží v prehliadači jedinú inštanciu. */
export const browserClient = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
