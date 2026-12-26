"use client";

import { useActionState } from "react";
import { saveHousehold } from "@/app/actions/household";
import { Choice } from "@/components/choice";
import { FormMessage, Submit } from "@/components/submit";
import { keepValues } from "@/lib/keep-values";

const TIMES = [10, 15, 20, 30];

export function SettingsForm({ household }: { household: { name: string; maxActiveMin: number; stores: string[] } }) {
  const [state, action, pending] = useActionState(saveHousehold, null);
  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1 font-bold">
        Názov domácnosti
        <input className="field font-normal" name="name" defaultValue={household.name} maxLength={60} required />
      </label>
      <label className="flex flex-col gap-1 font-bold">
        Najviac práce s jedným jedlom
        <select className="field font-normal" name="time" defaultValue={household.maxActiveMin}>
          {[...new Set([...TIMES, household.maxActiveMin])].sort((a, b) => a - b).map((t) => <option key={t} value={t}>{t} minút</option>)}
        </select>
        <span className="text-sm font-normal text-muted">Čas, keď sa jedlo len pečie alebo varí samo, sa neráta.</span>
      </label>
      <fieldset>
        <legend className="mb-2 font-bold">Kde nakupujete</legend>
        <div className="grid grid-cols-2 gap-2">
          <Choice type="checkbox" name="stores" value="lidl" label="Lidl" defaultChecked={household.stores.includes("lidl")} compact />
          <Choice type="checkbox" name="stores" value="fresh" label="Fresh" defaultChecked={household.stores.includes("fresh")} compact />
        </div>
      </fieldset>
      <FormMessage state={state} />
      <Submit busy={pending} className="btn-secondary">Uložiť nastavenia</Submit>
    </form>
  );
}
