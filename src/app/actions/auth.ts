"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/safe-next";
import { serverClient } from "@/lib/supabase/server";
import type { ActionState } from "./result";

export type LoginState = { sentTo?: string; error?: string } | null;

/** Adresa v e-maile. Na Verceli sa odvodí sama, SITE_URL treba len pri vlastnej doméne. */
function site() {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return process.env.SITE_URL?.replace(/\/$/, "") || (vercel ? `https://${vercel}` : "http://localhost:3200");
}

export async function sendLogin(_: LoginState, form: FormData): Promise<LoginState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "Skontroluj e-mail, takto nevyzerá správne." };
  const supabase = await serverClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    // Šablóna e-mailu za adresu pripojí &token_hash=…, preto tu musí byť aspoň jeden parameter.
    options: { emailRedirectTo: `${site()}/auth/potvrdit?next=${encodeURIComponent(safeNext(form.get("next")))}` },
  });
  if (error) {
    console.error("Prihlasovací e-mail:", error.code, error.message);
    return { error: error.status === 429 ? "Priveľa pokusov naraz. Počkaj minútu a skús to znova." : "E-mail sa nepodarilo odoslať. Skús to znova." };
  }
  return { sentTo: email.data };
}

export async function verifyCode(_: ActionState, form: FormData): Promise<ActionState> {
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) return { error: "Kód má 6 číslic." };
  const supabase = await serverClient();
  const { error } = await supabase.auth.verifyOtp({ email: String(form.get("email") ?? ""), token, type: "email" });
  if (error) return { error: "Kód nesedí alebo už vypršal. Skontroluj ho alebo si nechaj poslať nový." };
  redirect(safeNext(form.get("next")));
}

export async function verifyLink(_: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await serverClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: String(form.get("token_hash") ?? ""), type: "email" });
  if (error) return { error: "Odkaz už neplatí alebo bol použitý." };
  redirect(safeNext(form.get("next")));
}
