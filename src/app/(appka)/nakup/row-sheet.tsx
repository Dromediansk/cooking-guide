"use client";

import { useState, useTransition } from "react";
import { Sheet } from "@/components/sheet";
import { content } from "@/domain/content";
import { formatDayMonth, formatWeekday } from "@/domain/dates";
import { formatAmount, plural, SLOT_LABEL } from "@/domain/labels";
import type { ShoppingRow } from "@/domain/shopping";
import { saveManualPrice } from "@/lib/shopping/api";
import type { Snapshot } from "@/lib/shopping/types";
import { STORE_LABEL, type PriceEstimate, type Store } from "@/prices/estimate";
import { PriceNote } from "./shopping-list";

export function RowSheet({ row, price, snapshot, online, onClose, onHome, onDelete, onPriceSaved }: {
  row: ShoppingRow; price?: PriceEstimate; snapshot: Snapshot; online: boolean;
  onClose: () => void; onHome: (value: boolean) => void; onDelete: () => void; onPriceSaved: () => Promise<void>;
}) {
  const { need } = row;
  const manual = snapshot.manualPrices.find((m) => m.ingredientId === row.key);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const save = (form: FormData) => {
    const cents = Math.round(Number(String(form.get("price")).replace(",", ".").replace(/[\s€]/g, "")) * 100);
    if (!Number.isInteger(cents) || cents < 1 || cents > 100_000) return setError("Zadaj cenu v eurách, napr. 1,29.");
    start(async () => {
      const ok = await saveManualPrice(snapshot.householdId, { ingredientId: row.key, store: form.get("store") as Store, priceCents: cents, packAmount: need!.packSize });
      if (!ok) return setError("Cenu sa nepodarilo uložiť. Skús to s pripojením.");
      setError(undefined);
      await onPriceSaved();
    });
  };
  const remove = () => start(async () => {
    if (!(await saveManualPrice(snapshot.householdId, { ingredientId: row.key, remove: true }))) return setError("Cenu sa nepodarilo zmazať.");
    await onPriceSaved();
  });

  return (
    <Sheet title={row.name} onClose={onClose}>
      {need && (
        <div>
          <p>Na plán treba presne <strong>{formatAmount(need.needed, need.unit)}</strong>:</p>
          <ul className="mt-2">
            {need.uses.map((u) => (
              <li key={u.date + u.slot} className="flex justify-between gap-4 border-b border-linka py-1.5 last:border-0">
                <span>{content.mealById.get(u.mealId)?.name}<span className="block text-sm text-tlmeny">{formatWeekday(u.date)} {formatDayMonth(u.date)}, {SLOT_LABEL[u.slot].toLowerCase()}, {plural(u.portions, "porcia", "porcie", "porcií")}</span></span>
                <span className="whitespace-nowrap tabular-nums">{formatAmount(u.amount, need.unit)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {need && <p>{price ? <><PriceNote price={price} />{price.productName && <span className="block text-sm text-tlmeny">{price.productName}</span>}</> : "Cena chýba."}</p>}
      <button type="button" className="tlacidlo vedlajsie" onClick={() => { onHome(row.status !== "atHome"); onClose(); }}>{row.status === "atHome" ? "Predsa kúpiť" : "Toto máme doma"}</button>
      {!need && <button type="button" className="tlacidlo vedlajsie" onClick={onDelete}>Zmazať položku</button>}
      {need && (
        <details>
          <summary className="min-h-11 content-center font-bold">{manual ? "Upraviť vlastnú cenu" : "Zadať vlastnú cenu"}</summary>
          <form action={save} className="flex flex-col gap-3 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">Cena za {need.packLabel}
                <input className="pole" name="price" inputMode="decimal" placeholder="1,29" defaultValue={manual ? (manual.priceCents / 100).toFixed(2).replace(".", ",") : ""} required />
              </label>
              <label className="flex flex-col justify-end gap-1">Obchod
                <select className="pole" name="store" defaultValue={manual?.store ?? snapshot.stores[0]}>
                  {Object.entries(STORE_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            </div>
            <p className="text-sm text-tlmeny">Platí iba pre vašu domácnosť a má prednosť pred stiahnutou cenou.{!online && " Uložiť sa dá len s pripojením."}</p>
            <button className="tlacidlo hlavne" disabled={pending || !online}>{pending ? "Ukladám…" : "Uložiť cenu"}</button>
            {manual && <button type="button" className="tlacidlo" disabled={pending || !online} onClick={remove}>Zmazať vlastnú cenu</button>}
          </form>
        </details>
      )}
      <p role="alert" className="font-bold text-cvikla empty:hidden">{error}</p>
    </Sheet>
  );
}
