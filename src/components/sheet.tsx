"use client";

import { useEffect, useRef } from "react";
import { Icon } from "./icons";

/** A panel at the bottom of the screen, within thumb's reach. Closed by Esc, a tap outside or the cross. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      // The close event arrives late. In Strict Mode the effect closes the panel and reopens it at once, so the event must then be ignored.
      onClose={() => { if (!ref.current?.open) onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl bg-surface text-ink"
    >
      <div className="flex flex-col gap-5 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-3">
          <h2 className="pt-2 text-2xl font-bold">{title}</h2>
          <button type="button" className="btn-icon -mr-2" onClick={onClose} aria-label="Zavrieť"><Icon name="zavriet" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
