"use client";

import { useFormStatus } from "react-dom";

/** `busy` treba, keď sa akcia volá mimo `<form action>`. */
export function Submit({ children, pending: label = "Ukladám…", className = "hlavne w-full", busy = false }: { children: React.ReactNode; pending?: string; className?: string; busy?: boolean }) {
  const status = useFormStatus();
  const pending = busy || status.pending;
  return <button className={`tlacidlo ${className}`} disabled={pending}>{pending ? label : children}</button>;
}

export function FormMessage({ state }: { state: { error?: string; ok?: string } | null }) {
  // Prázdna oblasť je na stránke vždy, inak čítačka obrazovky zmenu neohlási.
  return (
    <p role="status" className={`font-bold ${state?.error ? "text-cvikla" : "text-kopor"} empty:hidden`}>{state?.error ?? state?.ok}</p>
  );
}
