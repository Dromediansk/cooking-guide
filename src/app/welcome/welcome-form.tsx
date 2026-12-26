"use client";

import { useActionState } from "react";
import { createHousehold } from "@/app/actions/household";
import { MemberFields } from "@/components/member-fields";
import { FormMessage, Submit } from "@/components/submit";
import { keepValues } from "@/lib/keep-values";

export function WelcomeForm() {
  const [state, action, pending] = useActionState(createHousehold, null);
  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-5">
      <MemberFields withSlots nameLabel="Tvoje meno" />
      <label className="flex flex-col gap-1 font-bold">
        Názov domácnosti
        <input className="field font-normal" name="household" maxLength={60} placeholder="napr. Domov" autoComplete="off" />
      </label>
      <FormMessage state={state} />
      <Submit busy={pending} pending="Vymýšľam týždeň…">Navrhnúť prvý týždeň</Submit>
    </form>
  );
}
