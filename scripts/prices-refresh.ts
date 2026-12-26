/** Stiahne ceny teraz. Hodí sa aj doma, keď server blokuje sieť Vercelu. `--force` stiahne znova aj v ten istý deň. */
import { content } from "../src/domain/content";
import { priceAdmin } from "../src/server/prices/admin";
import { refreshAll } from "../src/server/prices/refresh";
import { enabledSources } from "../src/server/prices/sources";

const admin = priceAdmin();
if (!admin) throw new Error("Chýba NEXT_PUBLIC_SUPABASE_URL alebo SUPABASE_SECRET_KEY.");
if (enabledSources().length === 0) console.log("Všetky zdroje sú vypnuté (PRICE_SOURCES).");
const results = await refreshAll(admin, content, { force: process.argv.includes("--force") });
if (results.some((r) => r.status === "failed")) process.exitCode = 1;
