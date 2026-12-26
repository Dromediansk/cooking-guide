"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveSchedule } from "@/app/actions/household";
import { Icon } from "@/components/icons";
import { SLOT_LABEL } from "@/domain/labels";
import type { Schedule } from "@/domain/schedule";
import { SLOTS, type Slot } from "@/domain/types";

const DAYS = ["Po", "Ut", "St", "Št", "Pi", "So", "Ne"];
const DAY_NAMES = ["pondelok", "utorok", "streda", "štvrtok", "piatok", "sobota", "nedeľa"];
const FREE = "vonku";

/** Najprv vyber osobu (alebo „Jeme vonku“), potom ťukaj na políčka. Jedna mriežka namiesto formulára pre každý deň. */
export function ScheduleEditor({ members, schedule }: { members: { id: string; name: string }[]; schedule: Schedule }) {
  const key = (who: string, weekday: number, slot: Slot) => `${who}|${weekday}|${slot}`;
  const [who, setWho] = useState(members[0]?.id ?? FREE);
  const [marked, setMarked] = useState(() => new Set([
    ...schedule.attendance.map((a) => key(a.memberId, a.weekday, a.slot)),
    ...schedule.freeSlots.map((f) => key(FREE, f.weekday, f.slot)),
  ]));
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const setAll = (keys: string[], on: boolean) => setMarked((old) => {
    const next = new Set(old);
    for (const k of keys) if (on) next.add(k); else next.delete(k);
    return next;
  });
  const save = () => start(async () => {
    const all = [...marked].map((k) => {
      const [person, weekday, slot] = k.split("|") as [string, string, Slot];
      return { person, weekday: Number(weekday), slot };
    });
    const result = await saveSchedule({
      attendance: all.filter((a) => a.person !== FREE).map((a) => ({ member_id: a.person, weekday: a.weekday, slot: a.slot })),
      free: all.filter((a) => a.person === FREE).map(({ weekday, slot }) => ({ weekday, slot })),
    });
    setError(result?.error);
  });

  return (
    <div className="flex flex-col gap-5">
      <div role="radiogroup" aria-label="Koho nastavuješ" className="flex flex-wrap gap-2">
        {[...members, { id: FREE, name: "Jeme vonku" }].map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={who === m.id} onClick={() => setWho(m.id)}
            className={`min-h-12 rounded-2xl border-[1.5px] px-4 font-bold ${who === m.id ? "border-cvikla bg-cvikla text-na-cvikle" : "border-linka bg-plocha"}`}>{m.name}</button>
        ))}
      </div>
      <p className="text-tlmeny">{who === FREE ? "Označ jedlá, ktoré nemáme plánovať pre nikoho." : "Označ jedlá, ktoré má táto osoba jesť podľa plánu."}</p>
      <table className="w-full table-fixed border-separate border-spacing-1.5">
        <thead>
          <tr>
            <td className="w-9" />
            {SLOTS.map((slot) => {
              const column = DAYS.map((_, d) => key(who, d + 1, slot));
              const full = column.every((k) => marked.has(k));
              return (
                <th key={slot} scope="col" className="p-0">
                  <button type="button" className="min-h-11 w-full text-sm" onClick={() => setAll(column, !full)} aria-label={`${SLOT_LABEL[slot]}: ${full ? "zrušiť" : "označiť"} celý týždeň`}>{SLOT_LABEL[slot]}</button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day, d) => (
            <tr key={day}>
              <th scope="row" className="text-left">{day}</th>
              {SLOTS.map((slot) => {
                const k = key(who, d + 1, slot);
                const on = marked.has(k);
                const out = who !== FREE && marked.has(key(FREE, d + 1, slot));
                return (
                  <td key={slot} className="p-0">
                    <button type="button" aria-pressed={on} onClick={() => setAll([k], !on)} aria-label={`${DAY_NAMES[d]}, ${SLOT_LABEL[slot].toLowerCase()}${out ? ", jete vonku" : ""}`}
                      className={`grid h-12 w-full place-items-center rounded-xl border-[1.5px] text-sm ${out ? "border-dashed border-linka text-tlmeny" : on ? "border-cvikla bg-cvikla-jemna text-cvikla" : "border-linka bg-plocha"}`}>
                      {out ? "vonku" : on && <Icon name="hotovo" />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p role="alert" className="font-bold text-cvikla empty:hidden">{error}</p>
      <button type="button" className="tlacidlo hlavne" onClick={save} disabled={pending}>{pending ? "Ukladám a prepočítavam plán…" : "Uložiť rozvrh"}</button>
      <Link href="/domacnost" className="tlacidlo text-tlmeny">Späť bez uloženia</Link>
    </div>
  );
}
