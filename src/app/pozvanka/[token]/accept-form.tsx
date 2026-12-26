"use client";

import { useActionState } from "react";
import { acceptInvite } from "@/app/actions/household";
import { Choice } from "@/components/choice";
import { FormMessage, Submit } from "@/components/submit";

export function AcceptForm({ token, members }: { token: string; members: { id: string; name: string }[] }) {
  const [state, action] = useActionState(acceptInvite, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      {members.length === 0 ? <input type="hidden" name="member" value="novy" /> : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-bold">Kto si?</legend>
          {members.map((m) => <Choice key={m.id} name="member" value={m.id} label={m.name} />)}
          <Choice name="member" value="novy" label="Nie som v zozname" />
        </fieldset>
      )}
      <FormMessage state={state} />
      <Submit pending="Pridávam…">Pridať sa</Submit>
    </form>
  );
}
