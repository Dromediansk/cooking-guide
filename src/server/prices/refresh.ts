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
/** A run that has not reported within this time has crashed. */
const STUCK_MS = 15 * 60_000;

type Admin = SupabaseClient<Database>;
interface Options { http?: HttpDeps; now?: Date; force?: boolean; log?: (m: string) => void }

/** Downloads one source at most once a day. An error never deletes the last valid data. */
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
  if (lastError) return done("failed", `database: ${lastError.message}`);
  if (last && !force) {
    const age = now.getTime() - Date.parse(last.started_at);
    // Even after an error we wait until tomorrow, so as not to bother a server that blocks us.
    if (last.status !== "running" && bratislavaDate(new Date(last.started_at)) === today) return done("skipped", "already ran today");
    if (last.status === "running" && age < STUCK_MS) return done("skipped", "already running");
  }
  const { data: run, error: runError } = await admin.from("price_runs").insert({ source: source.id, started_at: now.toISOString() }).select("id").single();
  if (runError) return done("failed", `database: ${runError.message}`);

  const finish = async (status: "ok" | "failed", message: string, offers: number | null) => {
    await admin.from("price_runs").update({ status, message: message.slice(0, 500), offers, finished_at: new Date().toISOString() }).eq("id", run.id);
    return done(status, message);
  };
  try {
    const raw = await source.fetchOffers({ get: politeGet(source, http, say), today, log: say });
    const matched = matchOffers(source.id, raw, content);
    const { error } = await admin.rpc("replace_price_offers", { p_source: source.id, p_offers: matched as unknown as Json });
    if (error) throw new Error(`saving: ${error.message}`);
    const certain = matched.filter((m) => m.match === "matched").length;
    return await finish("ok", `downloaded ${raw.length}, matched ${certain}, to review ${matched.length - certain}`, certain);
  } catch (error) {
    const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : "";
    return finish("failed", `${error instanceof Error ? error.message : String(error)}${cause}. The last valid data stays.`, null);
  }
}

/** A source that is off disappears from the app together with its prices; the ones that are on are downloaded. */
export async function refreshAll(admin: Admin, content: Content, options: Options = {}, enabled = enabledSources(), all = ALL_SOURCES): Promise<RefreshResult[]> {
  const off = all.filter((s) => !enabled.includes(s)).map((s) => s.id);
  if (off.length > 0) {
    const { error } = await admin.from("price_offers").delete().in("source", off);
    if (error) console.warn("Could not delete the prices of sources that are off:", error.message);
  }
  // The sources are different servers and can run in parallel; within a source, requests go one after another.
  return Promise.all(enabled.map((source) => refreshSource(source, admin, content, options)));
}
