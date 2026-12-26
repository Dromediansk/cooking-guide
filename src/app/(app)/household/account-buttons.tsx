"use client";

import { useState, useTransition } from "react";
import { leaveHousehold } from "@/app/actions/household";
import { browserClient } from "@/lib/supabase/browser";
import { clearLocalData, countPending } from "@/lib/shopping/local";

export function SignOutButton() {
  const [pending, start] = useTransition();
  const [unsent, setUnsent] = useState(0);
  const signOut = (force: boolean) => start(async () => {
    const waiting = await countPending();
    if (waiting > 0 && !force) return setUnsent(waiting);
    await browserClient().auth.signOut({ scope: "local" });
    await clearLocalData();
    // A full page load also discards the data in memory; client-side navigation would keep it.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/sign-in");
  });
  return (
    <div className="flex flex-col gap-2">
      {unsent > 0 && <p role="alert">Zmeny v nákupe, ktoré sa ešte neodoslali: <strong>{unsent}</strong>. Odhlásením by sa stratili. Pripoj sa a otvor Nákup, alebo sa odhlás aj tak.</p>}
      <button type="button" className="btn btn-secondary" disabled={pending} onClick={() => signOut(unsent > 0)}>{unsent > 0 ? "Odhlásiť sa aj tak" : "Odhlásiť sa"}</button>
    </div>
  );
}

export function LeaveButton({ last }: { last: boolean }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  if (!asking) return <button type="button" className="btn text-muted" onClick={() => setAsking(true)}>Opustiť domácnosť</button>;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-beet-soft p-4">
      <p>{last ? "Nikto iný tu nemá účet, preto sa domácnosť aj so všetkými plánmi natrvalo zmaže." : "Stratíš prístup k plánom aj nákupu. Vrátiť sa dá len cez novú pozvánku."}</p>
      <p role="alert" className="font-bold text-beet empty:hidden">{error}</p>
      <button type="button" className="btn btn-primary" disabled={pending} onClick={() => start(async () => { await clearLocalData(); setError((await leaveHousehold())?.error); })}>
        {last ? "Zmazať domácnosť" : "Opustiť domácnosť"}
      </button>
      <button type="button" className="btn" onClick={() => setAsking(false)}>Zostať</button>
    </div>
  );
}
