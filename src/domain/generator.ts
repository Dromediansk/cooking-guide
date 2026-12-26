import type { Content } from "./content";
import { byDateAndSlot, cookings } from "./cooking";
import { SLOT_OF_MANY } from "./labels";
import { dislikesIn, hardViolations, mealFacts, type Violation } from "./meals";
import { SLOT_SHARE } from "./protein";
import { seededRandom } from "./random";
import type { Meal, Member, PlanEntry, Slot } from "./types";

export interface SlotRequest {
  date: string;
  slot: Slot;
  eaterIds: string[];
  /** Jeme vonku. */
  free: boolean;
  /**
   * Čo je na mieste teraz.
   * - `frozen`: minulosť, nikdy sa nemení ani nekontroluje
   * - `locked`: zostáva, ak neporušuje tvrdé pravidlo
   * - `keep`: zostáva, ak neporušuje tvrdé pravidlo, ale nie je zamknuté (oprava plánu po zmene domácnosti)
   */
  current?: { mealId: string | null; mode: "frozen" | "locked" | "keep" };
}

export interface GeneratorInput {
  slots: SlotRequest[];
  members: Member[];
  maxActiveMin: number;
  /** Súčet palcov domácnosti pre jedlo. */
  feedback: Readonly<Record<string, number>>;
  /** Suroviny, ktoré sú v akcii počas plánu. Bez modulu cien prázdne. */
  promoIngredientIds: readonly string[];
  /** Jedlá, ktoré boli nedávno; pri rovnakej kvalite dostanú prednosť iné. */
  recentMealIds: readonly string[];
}

// Váhy mäkkých pravidiel. Čím vyššia, tým dôležitejšie.
const COST = {
  dislike: 1000,
  thumbDown: 40,
  thumbUp: 2,
  repeatCooking: 6,
  repeatLight: 1.5,
  sameMealSameDay: 12,
  sameProteinSameDay: 2.5,
  proteinSourceOverused: 1,
  recent: 1,
  activeMinute: 0.12,
  distinctIngredient: 0.5,
  perishableWaste: 1.2,
  promo: 0.8,
  jitter: 1.5,
} as const;

const SEARCH_STEPS = 5000;
const START_THRESHOLD = 6;

function violationCounts(violations: Violation[], into: Map<string, number>) {
  const labels = new Set(violations.map((v) =>
    v.kind === "diet" ? `nevyhovuje diéte (${v.member.name})`
    : v.kind === "allergy" ? `obsahuje ${v.what} (alergia: ${v.member.name})`
    : "trvá dlhšie, než je váš limit prípravy"));
  for (const label of labels) into.set(label, (into.get(label) ?? 0) + 1);
}

/** Jedlá, ktoré smú na miesto. Ak žiadne, tak aj zrozumiteľný dôvod. */
export function candidatesFor(
  slot: Slot, eaters: Member[], maxActiveMin: number, content: Content,
): { meals: Meal[]; reason: string | null } {
  const inSlot = content.meals.filter((m) => m.slots.includes(slot));
  const blocked = new Map<string, number>();
  const meals = inSlot.filter((meal) => {
    const violations = hardViolations(meal, mealFacts(meal, content), eaters, maxActiveMin, content);
    violationCounts(violations, blocked);
    return violations.length === 0;
  });
  if (meals.length > 0) return { meals, reason: null };
  const why = [...blocked].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([label, n]) => `${n}× ${label}`);
  return { meals, reason: `Z ${inSlot.length} ${SLOT_OF_MANY[slot]} nevyhovuje žiadne: ${why.join(", ")}.` };
}

/** Odchýlka od cieľa: do −10 % / +23 % mierna, ďalej prudko rastie. */
function proteinCost(totalG: number, targetG: number): number {
  const d = (totalG - targetG) / targetG;
  if (d < 0) return 100 * d * d + (d < -0.1 ? 10 + 200 * (-d - 0.1) : 0);
  return 40 * d * d + (d > 0.23 ? 5 + 100 * (d - 0.23) : 0);
}

/** Spoločná cenová funkcia generátora aj výmeny. Nižšia = lepší týždeň. */
function createScorer(entries: PlanEntry[], input: GeneratorInput, content: Content, seed: number) {
  const random = seededRandom(seed ^ 0x9e3779b9);
  const members = new Map(input.members.map((m) => [m.id, m]));
  const facts = new Map(content.meals.map((m) => [m.id, mealFacts(m, content)]));
  const jitter = new Map([...content.meals].sort((a, b) => (a.id < b.id ? -1 : 1)).map((m) => [m.id, random() * COST.jitter]));
  const promo = new Set(input.promoIngredientIds);
  const recent = new Set(input.recentMealIds);

  // Cieľ člena na deň sa počas hľadania nemení, mení sa iba obsah miest.
  const goals: { targetG: number; indexes: number[] }[] = [];
  for (const date of new Set(entries.map((e) => e.date))) {
    for (const member of input.members) {
      if (!member.proteinGoalG) continue;
      const indexes = entries.flatMap((e, i) => (e.date === date && !e.free && e.eaterIds.includes(member.id) ? [i] : []));
      const share = indexes.reduce((sum, i) => sum + SLOT_SHARE[entries[i]!.slot], 0);
      if (share > 0) goals.push({ targetG: member.proteinGoalG * share, indexes });
    }
  }

  // Cena jedla na konkrétnom mieste, nezávislá od zvyšku týždňa.
  const placeCosts = entries.map(() => new Map<string, number>());
  const placeCost = (index: number, mealId: string) => {
    const cached = placeCosts[index]!.get(mealId);
    if (cached !== undefined) return cached;
    const eaters = entries[index]!.eaterIds.flatMap((id) => members.get(id) ?? []);
    const thumbs = Math.max(-2, Math.min(2, input.feedback[mealId] ?? 0));
    const cost =
      dislikesIn(content.mealById.get(mealId)!, eaters).length * COST.dislike +
      (thumbs < 0 ? -thumbs * COST.thumbDown : -thumbs * COST.thumbUp) +
      (recent.has(mealId) ? COST.recent : 0) +
      jitter.get(mealId)!;
    placeCosts[index]!.set(mealId, cost);
    return cost;
  };

  return () => {
    let cost = 0;
    for (const { targetG, indexes } of goals) {
      let total = 0;
      for (const i of indexes) {
        const id = entries[i]!.mealId;
        if (id) total += facts.get(id)?.proteinG ?? 0;
      }
      cost += proteinCost(total, targetG);
    }

    const sourcesByDay = new Map<string, Set<string>>();
    const sourceCount = new Map<string, number>();
    entries.forEach((entry, index) => {
      const mealFact = entry.mealId ? facts.get(entry.mealId) : undefined;
      if (!entry.mealId || !mealFact) return;
      cost += placeCost(index, entry.mealId);
      const day = sourcesByDay.get(entry.date) ?? new Set<string>();
      if (day.has(`jedlo:${entry.mealId}`)) cost += COST.sameMealSameDay;
      day.add(`jedlo:${entry.mealId}`);
      if (day.has(mealFact.mainProteinId)) cost += COST.sameProteinSameDay;
      day.add(mealFact.mainProteinId);
      sourcesByDay.set(entry.date, day);
      if (entry.slot === "obed" || entry.slot === "vecera") {
        sourceCount.set(mealFact.mainProteinId, (sourceCount.get(mealFact.mainProteinId) ?? 0) + 1);
      }
    });
    for (const count of sourceCount.values()) if (count > 3) cost += (count - 3) * COST.proteinSourceOverused;

    const timesCooked = new Map<string, number>();
    const needed = new Map<string, number>();
    for (const cooking of cookings(entries, content)) {
      const meal = content.mealById.get(cooking.mealId)!;
      const before = timesCooked.get(meal.id) ?? 0;
      timesCooked.set(meal.id, before + 1);
      if (before > 0) {
        // Raňajky a snack sa bežne opakujú, dvakrát to isté na obed už menej.
        const light = cooking.entries.every((e) => e.slot === "ranajky" || e.slot === "snack");
        cost += light ? COST.repeatLight * before : COST.repeatCooking * before;
      }
      cost += meal.activeMin * COST.activeMinute;
      const portions = cooking.entries.reduce((sum, e) => sum + e.eaterIds.length, 0);
      for (const { id, amount } of meal.ingredients) {
        needed.set(id, (needed.get(id) ?? 0) + amount * portions);
        if (promo.has(id)) cost -= COST.promo;
      }
    }
    for (const [id, amount] of needed) {
      const ingredient = content.ingredientById.get(id)!;
      if (ingredient.pantry) continue;
      cost += COST.distinctIngredient;
      if (ingredient.perishable) {
        const packs = amount / ingredient.pack.size;
        cost += (Math.ceil(packs - 1e-9) - packs) * COST.perishableWaste;
      }
    }
    return cost;
  };
}

/** Pripraví miesta a rozhodne, čo je pevné. */
function prepare(input: GeneratorInput, content: Content) {
  const members = new Map(input.members.map((m) => [m.id, m]));
  const entries: PlanEntry[] = [];
  const open: { index: number; meals: Meal[] }[] = [];
  for (const request of [...input.slots].sort(byDateAndSlot)) {
    const base = { date: request.date, slot: request.slot, eaterIds: [...request.eaterIds].sort(), emptyReason: null };
    const { current } = request;
    if (current?.mode === "frozen") {
      entries.push({ ...base, mealId: current.mealId, locked: false, free: request.free });
      continue;
    }
    if (request.free) {
      entries.push({ ...base, mealId: null, locked: false, free: true });
      continue;
    }
    if (base.eaterIds.length === 0) continue;
    const eaters = base.eaterIds.map((id) => {
      const member = members.get(id);
      if (!member) throw new Error(`Neznámy člen ${id}`);
      return member;
    });
    const { meals, reason } = candidatesFor(request.slot, eaters, input.maxActiveMin, content);
    if (meals.length === 0) {
      entries.push({ ...base, mealId: null, locked: false, free: false, emptyReason: reason });
      continue;
    }
    const kept = current?.mealId && meals.some((m) => m.id === current.mealId) ? current.mealId : null;
    entries.push({ ...base, mealId: kept, locked: kept !== null && current?.mode === "locked", free: false });
    if (!kept) open.push({ index: entries.length - 1, meals });
  }
  return { entries, open };
}

/**
 * Navrhne týždeň. Čistá funkcia: rovnaký vstup a seed dajú rovnaký výsledok.
 * Tvrdé pravidlá sú zaručené tým, že sa hľadá len medzi vyhovujúcimi jedlami.
 */
export function generateWeek(input: GeneratorInput, seed: number, content: Content): PlanEntry[] {
  const { entries, open } = prepare(input, content);
  if (open.length === 0) return entries;

  const random = seededRandom(seed);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)]!;
  for (const { index, meals } of open) entries[index]!.mealId = pick(meals).id;

  const score = createScorer(entries, input, content, seed);
  let cost = score();
  let best = cost;
  let bestIds = open.map(({ index }) => entries[index]!.mealId);

  // Prijímanie s klesajúcim prahom: na začiatku dovolí aj zhoršenie, aby neuviazlo.
  for (let step = 0; step < SEARCH_STEPS; step++) {
    const threshold = START_THRESHOLD * (1 - step / SEARCH_STEPS);
    const { index, meals } = pick(open);
    const entry = entries[index]!;
    const previous = entry.mealId;
    // Každý štvrtý pokus skúsi varenie do zásoby: rovnaké jedlo ako inde v týždni.
    const copied = random() < 0.25 ? pick(entries).mealId : null;
    entry.mealId = copied && meals.some((m) => m.id === copied) ? copied : pick(meals).id;
    if (entry.mealId === previous) continue;
    const next = score();
    if (next <= cost + threshold) {
      cost = next;
      if (cost < best) {
        best = cost;
        bestIds = open.map((o) => entries[o.index]!.mealId);
      }
    } else {
      entry.mealId = previous;
    }
  }
  open.forEach((o, i) => { entries[o.index]!.mealId = bestIds[i]!; });

  // Dolaďovanie: kým sa dá jednou výmenou zlepšiť, vymeň.
  for (let improved = true, pass = 0; improved && pass < 10; pass++) {
    improved = false;
    for (const { index, meals } of open) {
      const entry = entries[index]!;
      let bestId = entry.mealId;
      for (const meal of meals) {
        entry.mealId = meal.id;
        const next = score();
        if (next < best - 1e-9) {
          best = next;
          bestId = meal.id;
          improved = true;
        }
      }
      entry.mealId = bestId;
    }
  }
  return entries;
}

/**
 * Najlepšia náhrada pre jedno miesto, zvyšok týždňa sa nemení.
 * `seen` sú jedlá, ktoré používateľ na tomto mieste už odmietol; keď sa minú, začne sa odznova.
 */
export function swapMeal(
  entries: PlanEntry[], target: Pick<PlanEntry, "date" | "slot">, seen: readonly string[],
  input: Omit<GeneratorInput, "slots">, seed: number, content: Content,
): { mealId: string; seen: string[] } | null {
  const draft: PlanEntry[] = entries.map((e) => ({ ...e }));
  const entry = draft.find((e) => e.date === target.date && e.slot === target.slot);
  if (!entry) return null;
  const eaters = input.members.filter((m) => entry.eaterIds.includes(m.id));
  if (eaters.length !== entry.eaterIds.length) throw new Error("Neznámy člen v pláne");
  const meals = candidatesFor(entry.slot, eaters, input.maxActiveMin, content).meals.filter((m) => m.id !== entry.mealId);
  if (meals.length === 0) return null;

  const current = entry.mealId ? [entry.mealId] : [];
  const fresh = meals.filter((m) => !seen.includes(m.id));
  entry.free = false;
  const score = createScorer(draft, { ...input, slots: [] }, content, seed);
  let best: { id: string; cost: number } | null = null;
  for (const meal of fresh.length > 0 ? fresh : meals) {
    entry.mealId = meal.id;
    const cost = score();
    if (!best || cost < best.cost - 1e-9) best = { id: meal.id, cost };
  }
  return { mealId: best!.id, seen: fresh.length > 0 ? [...new Set([...seen, ...current])] : current };
}
