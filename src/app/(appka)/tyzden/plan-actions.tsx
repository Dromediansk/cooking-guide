"use client";

import { useState, useTransition } from "react";
import { confirmPlan, newPlan, regenerate } from "@/app/actions/plan";

export function NewPlanButton({ label, secondary = false }: { label: string; secondary?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div className="flex flex-col gap-2">
      <p role="alert" className="font-bold text-cvikla empty:hidden">{error}</p>
      <button className={`tlacidlo ${secondary ? "vedlajsie" : "hlavne"}`} disabled={pending} onClick={() => start(async () => setError((await newPlan())?.error))}>
        {pending ? "Vymýšľam…" : label}
      </button>
    </div>
  );
}

/** Stále na dosah palca, nad navigáciou. */
export function PlanActions({ planId, confirmed }: { planId: string; confirmed: boolean }) {
  const [regenerating, startRegenerate] = useTransition();
  const [confirming, startConfirm] = useTransition();
  const [error, setError] = useState<string>();
  const busy = regenerating || confirming;
  return (
    <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 rounded-2xl border-[1.5px] border-linka bg-plocha p-2">
      <p role="alert" className="px-2 font-bold text-cvikla empty:hidden">{error}</p>
      <div className="flex gap-2">
        <button className="tlacidlo vedlajsie px-4" disabled={busy} onClick={() => startRegenerate(async () => setError((await regenerate(planId))?.error))}>
          {regenerating ? "Vymýšľam…" : "Nový návrh"}
        </button>
        <button className="tlacidlo hlavne flex-1 px-3" disabled={busy} onClick={() => startConfirm(async () => setError((await confirmPlan(planId))?.error))}>
          {confirming ? "Otváram…" : confirmed ? "Otvoriť nákup" : "Potvrdiť a nakúpiť"}
        </button>
      </div>
    </div>
  );
}
