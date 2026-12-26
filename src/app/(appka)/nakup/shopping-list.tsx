"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { content } from "@/domain/content";
import { bratislavaDate, formatDayMonth } from "@/domain/dates";
import { DEPARTMENT_LABEL, formatAmount, formatPacks, plural } from "@/domain/labels";
import { boughtAmount, CUSTOM_PREFIX, shoppingNeeds, shoppingRows, type ShoppingRow } from "@/domain/shopping";
import { DEPARTMENTS } from "@/domain/types";
import { estimatePrice, formatEuro, SOURCE_LABEL, STORE_LABEL, type PriceEstimate } from "@/prices/estimate";
import { RowSheet } from "./row-sheet";
import { useShopping } from "./use-shopping";

type Mode = "obchod" | "doma";
const noSubscription = () => () => {};
const planFromUrl = () => new URLSearchParams(window.location.search).get("plan");

export function ShoppingList() {
  const { store, state } = useShopping();
  const urlPlan = useSyncExternalStore(noSubscription, planFromUrl, () => null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("obchod");
  const [detail, setDetail] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { snapshot, phase } = state;
  const title = <h1 className="text-4xl font-extrabold tracking-tight">Nákup</h1>;

  if (phase === "signed-out" || phase === "no-household" || phase === "unavailable" || !snapshot) {
    const message = {
      "signed-out": { text: "Prihlásenie vypršalo. Neodoslané zmeny ostali v telefóne a odošlú sa po prihlásení.", href: "/prihlasenie?next=/nakup", label: "Prihlásiť sa" },
      "no-household": { text: "Najprv si založ domácnosť, zoznam potom vznikne sám.", href: "/vitajte", label: "Založiť domácnosť" },
      unavailable: { text: "Zoznam v tomto telefóne ešte nie je uložený. Otvor ho raz s pripojením, potom bude fungovať aj bez neho.", href: "/nakup", label: "Skúsiť znova" },
      loading: null, ready: null,
    }[phase];
    return (
      <div className="flex flex-col gap-5">
        {title}
        {message ? <><p className="text-lg">{message.text}</p><a className="tlacidlo hlavne" href={message.href}>{message.label}</a></> : <p role="status" className="text-tlmeny">Načítavam zoznam…</p>}
      </div>
    );
  }

  const today = bratislavaDate(new Date());
  const plans = snapshot.plans.filter((p) => p.endDate >= today);
  const wanted = chosen ?? urlPlan;
  // Bez voľby: posledný potvrdený týždeň, lebo naň sa ide nakupovať.
  const plan = plans.find((p) => p.id === wanted) ?? plans.filter((p) => p.confirmed).at(-1) ?? plans[0];
  if (!plan) {
    return (
      <div className="flex flex-col gap-5">
        {title}
        <p className="text-lg">Zoznam vznikne z plánu jedál. Zatiaľ žiadny nemáte.</p>
        <Link className="tlacidlo hlavne" href="/tyzden">Navrhnúť týždeň</Link>
      </div>
    );
  }

  const states = store.itemStates(plan.id);
  const rows = shoppingRows(shoppingNeeds(plan.entries, content), states);
  const prices = new Map(rows.flatMap((row) => {
    if (!row.need) return [];
    const amount = row.status === "todo" ? row.remaining : row.need.needed;
    const price = estimatePrice({ ingredientId: row.key, amount, wholePacksAmount: row.packs * row.need.packSize }, snapshot.offers, snapshot.manualPrices, snapshot.stores, today);
    return price ? [[row.key, price] as const] : [];
  }));
  const toBuy = rows.filter((r) => r.status !== "atHome");
  const priced = toBuy.flatMap((r) => prices.get(r.key) ?? []);
  const todo = rows.filter((r) => r.status === "todo");
  const bought = rows.filter((r) => r.status === "bought");
  const atHome = rows.filter((r) => r.status === "atHome");

  const toggle = (row: ShoppingRow) => {
    if (row.status === "atHome") return void store.change(plan.id, row.key, { field: "atHome", value: false });
    if (mode === "doma" && row.status === "todo") return void store.change(plan.id, row.key, { field: "atHome", value: true });
    const already = states.get(row.key)?.bought ?? 0;
    void store.change(plan.id, row.key, { field: "bought", value: row.status === "bought" ? 0 : boughtAmount(row.need, already) });
  };
  const addCustom = () => {
    const name = draft.trim().slice(0, 80);
    if (!name) return;
    void store.change(plan.id, CUSTOM_PREFIX + crypto.randomUUID(), { field: "bought", value: 0, name });
    setDraft("");
    input.current?.focus();
  };

  const group = (key: string, label: string, items: ShoppingRow[]) => items.length > 0 && (
    <section key={key} aria-label={label}>
      <h2 className="sticky top-0 z-10 -mx-4 bg-papier px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 text-lg font-bold">{label}</h2>
      <ul className="divide-y divide-linka rounded-2xl border-[1.5px] border-linka bg-plocha">
        {items.map((row) => <Row key={row.key} row={row} price={prices.get(row.key)} showPrices={priced.length > 0} home={mode === "doma"} onToggle={() => toggle(row)} onDetail={() => setDetail(row.key)} />)}
      </ul>
    </section>
  );
  const open = rows.find((r) => r.key === detail);
  const waiting = state.pending.length;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          {title}
          <span className="text-tlmeny" data-testid="stav">{todo.length === 0 ? "Všetko máte" : `ostáva ${todo.length} z ${toBuy.length}`}</span>
        </div>
        {plans.length > 1 ? (
          <div role="group" aria-label="Výber týždňa" className="grid grid-cols-2 gap-1 rounded-2xl bg-linka p-1">
            {plans.slice(0, 2).map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === plan.id} onClick={() => setChosen(p.id)} className={`min-h-11 rounded-xl ${p.id === plan.id ? "bg-plocha font-bold" : "text-tlmeny"}`}>
                {formatDayMonth(p.startDate)} až {formatDayMonth(p.endDate)}
              </button>
            ))}
          </div>
        ) : <p className="text-tlmeny">Na {formatDayMonth(plan.startDate)} až {formatDayMonth(plan.endDate)}</p>}
        {priced.length > 0 && (
          <p><strong className="tabular-nums">{formatEuro(priced.reduce((sum, p) => sum + p.cents, 0))}</strong> za {priced.length} z {plural(toBuy.length, "položky", "položiek", "položiek")}</p>
        )}
        <p role="status" className="rounded-2xl bg-cvikla-jemna px-4 py-3 empty:hidden" data-testid="pripojenie">
          {state.offline ? `Bez pripojenia. Zoznam funguje ďalej${waiting > 0 ? `, ${plural(waiting, "zmena sa odošle", "zmeny sa odošlú", "zmien sa odošle")} neskôr` : ""}.` : null}
        </p>
        {state.notice && (
          <p role="alert" className="flex items-center gap-2 rounded-2xl bg-cvikla-jemna py-1 pl-4 font-bold">
            <span className="flex-1">{state.notice}</span>
            <button type="button" className="ikonove" aria-label="Zavrieť oznam" onClick={store.dismissNotice}><Icon name="zavriet" /></button>
          </p>
        )}
        <div role="group" aria-label="Čo robí ťuknutie" className="grid grid-cols-2 gap-1 rounded-2xl bg-linka p-1">
          {([["doma", "Čo máme doma"], ["obchod", "V obchode"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={`min-h-12 rounded-xl ${mode === value ? "bg-plocha font-bold" : "text-tlmeny"}`}>{label}</button>
          ))}
        </div>
        {mode === "doma" && <p className="text-tlmeny">Prejdi kuchyňu a ťukni na to, čo už máte. V obchode to potom nebude zavadzať.</p>}
      </header>

      {DEPARTMENTS.filter((d) => d !== "spajza").map((d) => group(d, DEPARTMENT_LABEL[d], todo.filter((r) => r.department === d)))}
      {group("vlastne", "Vlastné položky", todo.filter((r) => r.department === "vlastne"))}
      {group("spajza", DEPARTMENT_LABEL.spajza, todo.filter((r) => r.department === "spajza"))}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addCustom(); }}>
        <input ref={input} className="pole flex-1" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Pridať vlastnú položku" aria-label="Vlastná položka" maxLength={80} enterKeyHint="done" autoComplete="off" />
        <button className="ikonove h-13 w-13 bg-cvikla text-na-cvikle" aria-label="Pridať položku"><Icon name="plus" /></button>
      </form>

      {group("kosik", `V košíku (${bought.length})`, bought)}
      {group("doma", `Máme doma (${atHome.length})`, atHome)}

      {open && (
        <RowSheet key={open.key} row={open} price={prices.get(open.key)} snapshot={snapshot} online={!state.offline} onClose={() => setDetail(null)}
          onHome={(value) => void store.change(plan.id, open.key, { field: "atHome", value })}
          onDelete={() => { setDetail(null); void store.change(plan.id, open.key, { field: "deleted", value: true }); }}
          onPriceSaved={() => store.sync()} />
      )}
    </div>
  );
}

export function PriceNote({ price }: { price: PriceEstimate }) {
  return (
    <>
      <strong className="tabular-nums">{formatEuro(price.cents)}</strong>
      {price.promoUntil && <span className="font-bold text-cvikla"> akcia do {formatDayMonth(price.promoUntil)}</span>}
      <span> {STORE_LABEL[price.store]}, {SOURCE_LABEL[price.source] ?? price.source}, {formatDayMonth(price.observedOn)}</span>
      {price.loyaltyCents !== null && <span className="block">S Lidl Plus {formatEuro(price.loyaltyCents)}</span>}
    </>
  );
}

function Row({ row, price, showPrices, home, onToggle, onDetail }: { row: ShoppingRow; price?: PriceEstimate; showPrices: boolean; home: boolean; onToggle: () => void; onDetail: () => void }) {
  const done = row.status !== "todo";
  const { need } = row;
  return (
    <li className="flex items-stretch" data-key={row.key} data-status={row.status}>
      <button type="button" role="checkbox" aria-checked={done} onClick={onToggle} className="flex min-h-18 flex-1 items-center gap-4 py-2.5 pl-4 text-left">
        <span aria-hidden className={`grid size-8 flex-none place-items-center border-2 ${home || row.status === "atHome" ? "rounded-full" : "rounded-lg"} ${done ? "border-kopor bg-kopor text-plocha" : "border-tlmeny"}`}>
          {done && <Icon name="hotovo" className="size-6" />}
        </span>
        <span className="flex flex-col">
          <span className={`text-xl leading-tight ${done ? "text-tlmeny line-through" : "font-bold"}`}>{row.name}</span>
          {need && (
            <span className="text-tlmeny">
              <span className={done ? "" : "text-atrament"}>{row.topUp && "Dokúpiť "}{formatPacks(row.packs, { size: need.packSize, label: need.packLabel }, need.unit)}</span>
              {need.unit !== "ks" && !done && `, treba ${formatAmount(row.remaining, need.unit)}`}
            </span>
          )}
          {!done && need && showPrices && <span className="text-sm text-tlmeny">{price ? <PriceNote price={price} /> : "cena chýba"}</span>}
        </span>
      </button>
      <button type="button" onClick={onDetail} aria-label={`Podrobnosti: ${row.name}`} className="grid w-13 flex-none place-items-center text-tlmeny"><Icon name="viac" className="size-5" /></button>
    </li>
  );
}
