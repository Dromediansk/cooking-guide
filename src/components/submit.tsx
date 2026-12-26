"use client";

import { useFormStatus } from "react-dom";

/** `busy` is needed when the action is called outside `<form action>`. */
export function Submit({ children, pending: label = "Ukladám…", className = "btn-primary w-full", busy = false }: { children: React.ReactNode; pending?: string; className?: string; busy?: boolean }) {
  const status = useFormStatus();
  const pending = busy || status.pending;
  return <button className={`btn ${className}`} disabled={pending}>{pending ? label : children}</button>;
}

export function FormMessage({ state }: { state: { error?: string; ok?: string } | null }) {
  // The empty region is always on the page, otherwise a screen reader would not announce the change.
  return (
    <p role="status" className={`font-bold ${state?.error ? "text-beet" : "text-dill"} empty:hidden`}>{state?.error ?? state?.ok}</p>
  );
}
