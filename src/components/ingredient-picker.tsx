"use client";

import { useState } from "react";
import { content } from "@/domain/content";
import { Icon } from "./icons";

const strip = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const ALL = [...content.ingredients].sort((a, b) => a.name.localeCompare(b.name, "sk"));

/** Searches ingredients regardless of diacritics. Selected ones go into the form as hidden fields. */
export function IngredientPicker({ name, label, prefix = "", initial }: { name: string; label: string; prefix?: string; initial: string[] }) {
  const [selected, setSelected] = useState(initial);
  const [query, setQuery] = useState("");
  const matches = query.trim() ? ALL.filter((i) => !selected.includes(i.id) && strip(i.name).includes(strip(query.trim()))).slice(0, 6) : [];
  return (
    <div className="flex flex-col gap-2">
      {selected.map((id) => <input key={id} type="hidden" name={name} value={prefix + id} />)}
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((id) => {
            const ingredient = content.ingredientById.get(id);
            return (
              <li key={id}>
                <button type="button" onClick={() => setSelected(selected.filter((x) => x !== id))} aria-label={`Odobrať ${ingredient?.name ?? id}`}
                  className="flex min-h-11 items-center gap-1.5 rounded-xl bg-beet-soft px-3 font-bold">
                  {ingredient?.name ?? id}<Icon name="zavriet" className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <label className="flex flex-col gap-1">
        {label}
        <input className="field" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="napr. losos" autoComplete="off"
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            // Enter in the search box must not submit the whole form.
            e.preventDefault();
            if (matches[0]) { setSelected([...selected, matches[0].id]); setQuery(""); }
          }} />
      </label>
      {query.trim() && (
        <ul className="flex flex-col overflow-hidden rounded-2xl border-[1.5px] border-line bg-surface">
          {matches.map((i) => (
            <li key={i.id} className="border-b border-line last:border-0">
              <button type="button" className="min-h-12 w-full px-4 text-left" onClick={() => { setSelected([...selected, i.id]); setQuery(""); }}>{i.name}</button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-4 py-3 text-muted">Takú surovinu v jedlách nepoužívame.</li>}
        </ul>
      )}
    </div>
  );
}
