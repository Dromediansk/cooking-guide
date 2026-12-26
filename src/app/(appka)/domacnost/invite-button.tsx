"use client";

import { useState, useTransition } from "react";
import { createInvite } from "@/app/actions/household";

export function InviteButton() {
  const [link, setLink] = useState<{ url: string; until: string } | null>(null);
  const [message, setMessage] = useState<string>();
  const [pending, start] = useTransition();

  const create = () => start(async () => {
    const result = await createInvite();
    if ("error" in result) return setMessage(result.error);
    setMessage(undefined);
    setLink({
      url: `${window.location.origin}/pozvanka/${result.token}`,
      until: new Intl.DateTimeFormat("sk-SK", { day: "numeric", month: "long", timeZone: "Europe/Bratislava" }).format(new Date(result.expiresAt)),
    });
  });
  const share = async () => {
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({ title: "Jedálniček", text: "Pridaj sa k našej domácnosti v Jedálničku:", url: link.url });
      else {
        await navigator.clipboard.writeText(link.url);
        setMessage("Odkaz je skopírovaný.");
      }
    } catch (error) {
      // Zavretie ponuky zdieľania nie je chyba.
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Odkaz sa nepodarilo skopírovať, označ ho ručne.");
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {link ? (
        <>
          <label className="flex flex-col gap-1 font-bold">
            Pozvánka platí do {link.until}
            <input className="pole font-normal" readOnly value={link.url} onFocus={(e) => e.target.select()} />
          </label>
          <button type="button" className="tlacidlo hlavne" onClick={share}>Poslať pozvánku</button>
          <p className="text-sm text-tlmeny">Pridá sa každý, kto odkaz dostane. Vytvorením novej pozvánky táto prestane platiť.</p>
        </>
      ) : (
        <button type="button" className="tlacidlo vedlajsie" onClick={create} disabled={pending}>{pending ? "Vytváram…" : "Pozvať do domácnosti"}</button>
      )}
      <p role="status" className="font-bold empty:hidden">{message}</p>
    </div>
  );
}
