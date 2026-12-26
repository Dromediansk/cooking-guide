"use client";

import { useActionState, useState } from "react";
import { sendLogin, verifyCode } from "@/app/actions/auth";
import { FormMessage, Submit } from "@/components/submit";

export function LoginForm({ next }: { next: string }) {
  const [sent, send] = useActionState(sendLogin, null);
  const [checked, check] = useActionState(verifyCode, null);
  const [again, setAgain] = useState<string | null>(null);

  if (sent?.sentTo && again !== sent.sentTo) {
    return (
      <form action={check} className="flex flex-col gap-4">
        <h2 className="text-2xl font-bold">Pozri si e-mail</h2>
        <p>Na <strong className="break-all">{sent.sentTo}</strong> sme poslali odkaz. Ťukni naň, alebo sem opíš kód zo správy.</p>
        <input type="hidden" name="email" value={sent.sentTo} />
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1 font-bold">
          Kód z e-mailu
          <input className="field text-center text-2xl tracking-[0.3em]" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} required />
        </label>
        <FormMessage state={checked} />
        <Submit pending="Overujem…">Prihlásiť sa kódom</Submit>
        <button type="button" className="btn text-muted" onClick={() => setAgain(sent.sentTo!)}>Zmeniť e-mail alebo poslať znova</button>
      </form>
    );
  }
  return (
    // After "poslať znova" for the same address, the user must get back to the code.
    <form action={(form) => { setAgain(null); send(form); }} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1 font-bold">
        Tvoj e-mail
        <input className="field" type="email" name="email" autoComplete="email" inputMode="email" defaultValue={again ?? ""} required />
      </label>
      <FormMessage state={sent?.error ? sent : null} />
      <Submit pending="Posielam…">Poslať prihlasovací odkaz</Submit>
      <p className="text-sm text-muted">Bez hesla. Nový účet sa vytvorí sám.</p>
    </form>
  );
}
