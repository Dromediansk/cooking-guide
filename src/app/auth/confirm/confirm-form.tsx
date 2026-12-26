"use client";

import Link from "next/link";
import { useActionState } from "react";
import { verifyLink } from "@/app/actions/auth";
import { FormMessage, Submit } from "@/components/submit";

/** A button instead of an automatic step: mail filters open links in advance and would use up the token. */
export function ConfirmForm({ tokenHash, next }: { tokenHash: string; next: string }) {
  const [state, action] = useActionState(verifyLink, tokenHash ? null : { error: "Odkaz nie je celý." });
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      {state?.error
        ? <Link className="btn btn-primary" href={`/sign-in?next=${encodeURIComponent(next)}`}>Poslať nový odkaz</Link>
        : <Submit pending="Prihlasujem…">Prihlásiť sa</Submit>}
    </form>
  );
}
