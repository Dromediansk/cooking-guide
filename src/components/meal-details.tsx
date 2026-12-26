"use client";

import { useOptimistic, useTransition } from "react";
import { rate } from "@/app/actions/plan";
import { plural } from "@/domain/labels";
import type { MealView } from "@/server/views";
import { Icon } from "./icons";

export function Warnings({ meal }: { meal: MealView }) {
  if (meal.danger.length === 0 && meal.dislikes.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1">
      {meal.danger.map((d) => <li key={d} className="rounded-xl bg-cvikla px-3 py-2 font-bold text-na-cvikle">{d} Vymeň toto jedlo.</li>)}
      {meal.dislikes.map((d) => <li key={d} className="rounded-xl bg-cvikla-jemna px-3 py-2">{d}</li>)}
    </ul>
  );
}

export function MealFactsLine({ meal }: { meal: MealView }) {
  const time = meal.leftoverFrom ? "už navarené" : `${meal.activeMin} min práce${meal.passiveMin ? `, ${meal.passiveMin} min počká` : ""}`;
  return (
    <p className="text-tlmeny">
      <strong className="text-horcica-text">{meal.approximate && "asi "}{meal.proteinG} g bielkovín</strong> na osobu, {time}
    </p>
  );
}

export function Preparation({ meal }: { meal: MealView }) {
  if (meal.leftoverFrom) {
    return <p className="rounded-2xl bg-kopor-jemny px-4 py-3">Navarené {meal.leftoverFrom === "dnes" ? "už dnes" : `v ${accusative(meal.leftoverFrom)}`}. Stačí vybrať z chladničky, prípadne zohriať.</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      {meal.alsoFor.length > 0 && <p className="rounded-2xl bg-kopor-jemny px-4 py-3">Navar rovno {plural(meal.portions, "porciu", "porcie", "porcií")}, bude aj na {meal.alsoFor.map(accusative).join(" a ")}.</p>}
      <ol className="flex flex-col gap-3">
        {meal.steps.map((step, i) => (
          <li key={step} className="flex gap-3 text-lg leading-snug">
            <span aria-hidden className="grid size-7 flex-none place-items-center rounded-full bg-cvikla-jemna text-base font-bold text-cvikla">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
      <div>
        <h3 className="mb-1 font-bold">Suroviny na {plural(meal.portions, "porciu", "porcie", "porcií")}</h3>
        <ul>
          {meal.ingredients.map((i) => (
            <li key={i.name} className="flex justify-between gap-4 border-b border-linka py-1.5 last:border-0"><span>{i.name}</span><span className="tabular-nums text-tlmeny">{i.amount}</span></li>
          ))}
        </ul>
        <p className="mt-2 text-tlmeny">Jedna porcia má asi {meal.kcal} kcal.</p>
      </div>
      <Source source={meal.source} />
    </div>
  );
}

function Source({ source }: { source: MealView["source"] }) {
  if (source.kind === "zadanie") return <p className="text-tlmeny">Vlastné jedlo bez overeného zdroja. Množstvá sú odhad.</p>;
  return (
    <div className="text-tlmeny">
      <h3 className="font-bold text-atrament">Zdroj receptu</h3>
      <p>
        <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">{source.title}</a>
        <br />{source.site}, {source.author ?? "autor neuvedený"}
      </p>
      {source.changes && <p className="mt-1">Čo je u nás inak: {source.changes}</p>}
    </div>
  );
}

const ACCUSATIVE: Record<string, string> = { streda: "stredu", sobota: "sobotu", nedeľa: "nedeľu" };
const accusative = (day: string) => ACCUSATIVE[day] ?? day;

export function Rating({ mealId, vote }: { mealId: string; vote: -1 | 0 | 1 }) {
  const [current, setCurrent] = useOptimistic(vote);
  const [, start] = useTransition();
  const button = (value: -1 | 1, label: string) => (
    <button type="button" aria-pressed={current === value} aria-label={label}
      onClick={() => start(async () => {
        const next = current === value ? 0 : value;
        setCurrent(next);
        await rate(mealId, next);
      })}
      className={`ikonove border-[1.5px] ${current === value ? "border-cvikla bg-cvikla-jemna text-cvikla" : "border-linka"}`}>
      <Icon name="palec" className={value === -1 ? "size-6 rotate-180" : "size-6"} />
    </button>
  );
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-tlmeny">{current === 1 ? "Budeme ho dávať častejšie." : current === -1 ? "Už ho nenavrhneme, ak bude z čoho vybrať." : "Chutí vám toto jedlo?"}</span>
      <span className="flex gap-2">{button(1, "Chutí")}{button(-1, "Nechutí")}</span>
    </div>
  );
}
