import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** The library keeps a single instance in the browser. */
export const browserClient = () => createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
