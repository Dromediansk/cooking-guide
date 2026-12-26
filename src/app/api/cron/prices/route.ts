import { createHash, timingSafeEqual } from "node:crypto";
import { content } from "@/domain/content";
import { priceAdmin } from "@/server/prices/admin";
import { refreshAll } from "@/server/prices/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const digest = (text: string) => createHash("sha256").update(text).digest();

/** Volá Vercel Cron raz denne s hlavičkou Authorization: Bearer CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = priceAdmin();
  if (!admin) return Response.json({ error: "chýba SUPABASE_SECRET_KEY" }, { status: 503 });
  return Response.json({ results: await refreshAll(admin, content) });
}
