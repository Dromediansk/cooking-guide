/** Downloads prices now. Also useful from home when a server blocks Vercel's network. `--force` downloads again even on the same day. */
import { content } from "../src/domain/content";
import { priceAdmin } from "../src/server/prices/admin";
import { refreshAll } from "../src/server/prices/refresh";
import { enabledSources } from "../src/server/prices/sources";

const admin = priceAdmin();
if (!admin) throw new Error("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY is missing.");
if (enabledSources().length === 0) console.log("All sources are off (PRICE_SOURCES).");
const results = await refreshAll(admin, content, { force: process.argv.includes("--force") });
if (results.some((r) => r.status === "failed")) process.exitCode = 1;
