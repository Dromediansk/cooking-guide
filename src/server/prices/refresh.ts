import type { SupabaseClient } from "@supabase/supabase-js";
import type { Content } from "@/domain/content";
import { bratislavaDate } from "@/domain/dates";
import type { Database, Json } from "@/lib/supabase/database.types";
import { politeGet, realHttp, type HttpDeps } from "./http";
import { matchOffers } from "./match";
import { ALL_SOURCES, enabledSources } from "./sources";
import type { PriceSource } from "./types";

export interface RefreshResult {
  source: string;
  status: "ok" | "failed" | "skipped";
  message: string;
}
/** Beh, ktorý sa za tento čas neohlásil, spadol. */
const STUCK_MS = 15 * 60_000;

type Admin = SupabaseClient<Database>;
interface Options { http?: HttpDeps; now?: Date; force?: boolean; log?: (m: string) => void }

/** Stiahne jeden zdroj najviac raz denne. Chyba nikdy nezmaže posledné platné dáta. */
export async function refreshSource(
  source: PriceSource, admin: Admin, content: Content,
  { http = realHttp, now = new Date(), force = false, log = console.log }: Options = {},
): Promise<RefreshResult> {
  const say = (message: string) => log(`[${source.id}] ${message}`);
  const done = (status: RefreshResult["status"], message: string): RefreshResult => {
    say(message);
    return { source: source.id, status, message };
  };
  const today = bratislavaDate(now);
  const { data: last, error: lastError } = await admin.from("price_runs").select("started_at, status").eq("source", source.id).order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (lastError) return done("failed", `databáza: ${lastError.message}`);
  if (last && !force) {
    const age = now.getTime() - Date.parse(last.started_at);
    // Aj po chybe čakáme do zajtra, aby sme blokujúci server neobťažovali.
    if (last.status !== "running" && bratislavaDate(new Date(last.started_at)) === today) return done("skipped", "dnes už bežalo");
    if (last.status === "running" && age < STUCK_MS) return done("skipped", "práve beží");
  }
  const { data: run, error: runError } = await admin.from("price_runs").insert({ source: source.id, started_at: now.toISOString() }).select("id").single();
  if (runError) return done("failed", `databáza: ${runError.message}`);

  const finish = async (status: "ok" | "failed", message: string, offers: number | null) => {
    await admin.from("price_runs").update({ status, message: message.slice(0, 500), offers, finished_at: new Date().toISOString() }).eq("id", run.id);
    return done(status, message);
  };
  try {
    const raw = await source.fetchOffers({ get: politeGet(source, http, say), today, log: say });
    const matched = matchOffers(source.id, raw, content);
    const { error } = await admin.rpc("replace_price_offers", { p_source: source.id, p_offers: matched as unknown as Json });
    if (error) throw new Error(`uloženie: ${error.message}`);
    const certain = matched.filter((m) => m.match === "matched").length;
    return await finish("ok", `stiahnutých ${raw.length}, spárovaných ${certain}, na kontrolu ${matched.length - certain}`, certain);
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : "";
    return finish("failed", `${error instanceof Error ? error.message : String(error)}${cause}. Ostávajú posledné platné dáta.`, null);
  }
}

/** Vypnutý zdroj z appky zmizne aj so svojimi cenami, zapnuté sa stiahnu. */
export async function refreshAll(admin: Admin, content: Content, options: Options = {}, enabled = enabledSources(), all = ALL_SOURCES): Promise<RefreshResult[]> {
  const off = all.filter((s) => !enabled.includes(s)).map((s) => s.id);
  if (off.length > 0) {
    const { error } = await admin.from("price_offers").delete().in("source", off);
    if (error) console.warn("Ceny vypnutých zdrojov sa nepodarilo zmazať:", error.message);
  }
  // Zdroje sú rôzne servery, môžu bežať naraz; v rámci zdroja ide jedna požiadavka za druhou.
  return Promise.all(enabled.map((source) => refreshSource(source, admin, content, options)));
}
