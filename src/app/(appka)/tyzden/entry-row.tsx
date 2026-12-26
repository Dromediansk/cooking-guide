"use client";

import { useState, useTransition } from "react";
import { eatOut, lock, swap } from "@/app/actions/plan";
import type { ActionState } from "@/app/actions/result";
import { Icon } from "@/components/icons";
import { MealFactsLine, Preparation, Rating, Warnings } from "@/components/meal-details";
import { MealPhoto, MealThumb } from "@/components/meal-photo";
import { Sheet } from "@/components/sheet";
import { SLOT_LABEL } from "@/domain/labels";
import type { EntryView } from "@/server/views";

export function EntryRow({ entry }: { entry: EntryView }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const { meal } = entry;
  const place = { planId: entry.planId, date: entry.date, slot: entry.slot };
  const run = (action: () => Promise<ActionState>) => start(async () => setError((await action())?.error));
  const slot = SLOT_LABEL[entry.slot];

  return (
    <li className={pending ? "opacity-60" : ""} aria-busy={pending} data-slot={entry.slot} data-date={entry.date}>
      <div className="flex items-center pr-1">
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-18 flex-1 items-center gap-3 py-2 pr-2 pl-4 text-left">
          {meal && <MealThumb meal={meal} />}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm text-tlmeny">{slot}{meal?.leftoverFrom && ", už navarené"}</span>
            {meal ? <span className="text-lg leading-tight font-bold" data-testid="jedlo">{meal.name}</span>
              : <span className="leading-tight text-tlmeny">{entry.free ? "Jeme vonku" : entry.emptyReason}</span>}
            {meal && meal.danger.length > 0 && <span className="font-bold text-cvikla">{meal.danger[0]}</span>}
          </span>
        </button>
        {entry.editable && meal && (
          <button type="button" className={`ikonove ${entry.locked ? "bg-cvikla-jemna text-cvikla" : ""}`} aria-pressed={entry.locked} disabled={pending}
            aria-label={`Zamknúť ${slot.toLowerCase()}: ${meal.name}`} onClick={() => run(() => lock(place, !entry.locked))}>
            <Icon name={entry.locked ? "zamok" : "odomknute"} />
          </button>
        )}
        {entry.editable && !entry.free && !entry.locked && meal && (
          <button type="button" className="ikonove" disabled={pending} aria-label={`Vymeniť ${slot.toLowerCase()}: ${meal.name}`} onClick={() => run(() => swap(place))}>
            <Icon name="vymenit" />
          </button>
        )}
      </div>
      <p role="alert" className="px-4 pb-3 font-bold text-cvikla empty:hidden">{error}</p>
      {open && (
        <Sheet title={meal?.name ?? slot} onClose={() => setOpen(false)}>
          {meal && (
            <>
              <Warnings meal={meal} />
              <MealPhoto meal={meal} />
              <div>
                <MealFactsLine meal={meal} />
                <p className="text-tlmeny">Jedia: {entry.eaters.join(", ")}</p>
              </div>
              <Preparation meal={meal} />
              <Rating mealId={meal.id} vote={meal.vote} />
            </>
          )}
          {!meal && <p>{entry.free ? "Na toto jedlo nevaríme ani nenakupujeme." : `${entry.emptyReason} Pomôže zmeniť, kto toto jedlo je, alebo zvýšiť časový limit v Domácnosti.`}</p>}
          {entry.editable && (
            <button type="button" className="tlacidlo vedlajsie" disabled={pending} onClick={() => { setOpen(false); run(() => eatOut(place, !entry.free)); }}>
              {entry.free ? "Predsa jeme doma" : "Tentoraz jeme vonku"}
            </button>
          )}
        </Sheet>
      )}
    </li>
  );
}
