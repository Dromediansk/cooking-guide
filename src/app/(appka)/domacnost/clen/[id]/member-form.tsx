"use client";

import { useActionState, useState, useTransition } from "react";
import { removeMember, saveMember } from "@/app/actions/household";
import { MemberFields } from "@/components/member-fields";
import { FormMessage, Submit } from "@/components/submit";
import type { Member } from "@/domain/types";
import { keepValues } from "@/lib/keep-values";

export function MemberForm({ member, forMe, canRemove }: { member?: Member; forMe: boolean; canRemove: boolean }) {
  const [state, action, pending] = useActionState(saveMember, null);
  const [asking, setAsking] = useState(false);
  const [removeError, setRemoveError] = useState<string>();
  const [removing, start] = useTransition();
  return (
    <>
      <form onSubmit={keepValues(action)} className="flex flex-col gap-5">
        {member && <input type="hidden" name="id" value={member.id} />}
        {forMe && <input type="hidden" name="me" value="1" />}
        <MemberFields member={member} withSlots={!member} />
        <FormMessage state={state} />
        <Submit busy={pending} pending="Ukladám a kontrolujem plán…">Uložiť</Submit>
      </form>
      {canRemove && member && (asking ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-cvikla-jemna p-4">
          <p>{member.name} zmizne z rozvrhu aj z ďalších dní plánu. Ak má účet, stratí prístup.</p>
          <p role="alert" className="font-bold text-cvikla empty:hidden">{removeError}</p>
          <button type="button" className="tlacidlo hlavne" disabled={removing} onClick={() => start(async () => setRemoveError((await removeMember(member.id))?.error))}>Odobrať: {member.name}</button>
          <button type="button" className="tlacidlo" onClick={() => setAsking(false)}>Nechať</button>
        </div>
      ) : <button type="button" className="tlacidlo text-tlmeny" onClick={() => setAsking(true)}>Odobrať z domácnosti</button>)}
    </>
  );
}
