"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/safe-next";
import { serverClient } from "@/lib/supabase/server";
import type { ActionState } from "./result";

export type LoginState = { sentTo?: string; error?: string } | null;

/** The address in the email. Derived automatically on Vercel; SITE_URL is needed only with a custom domain. */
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
    // The email template appends &token_hash=… to the address, so there must be at least one parameter here.
    options: { emailRedirectTo: `${site()}/auth/confirm?next=${encodeURIComponent(safeNext(form.get("next")))}` },
  });
  if (error) {
    console.error("Sign-in email:", error.code, error.message);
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
