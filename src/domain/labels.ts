import type { Department, Diet, Slot, Unit } from "./types";

export const SLOT_LABEL: Record<Slot, string> = { ranajky: "Raňajky", obed: "Obed", snack: "Snack", vecera: "Večera" };
/** Genitive plural: "z 12 obedov". */
export const SLOT_OF_MANY: Record<Slot, string> = { ranajky: "raňajok", obed: "obedov", snack: "snackov", vecera: "večerí" };

export const DIET_LABEL: Record<Diet, string> = {
  omnivore: "Všetko", pescetarian: "Pescetariánska", vegetarian: "Vegetariánska", vegan: "Vegánska",
};

export const DEPARTMENT_LABEL: Record<Department, string> = {
  zelenina: "Ovocie a zelenina", pecivo: "Pečivo", chladene: "Chladené", "maso-ryby": "Mäso a ryby",
  mrazene: "Mrazené", trvanlive: "Trvanlivé", konzervy: "Konzervy a omáčky", spajza: "Skontroluj doma",
};

const number = new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 2 });
export function formatAmount(amount: number, unit: Unit): string {
  if (unit === "g" && amount >= 1000) return `${number.format(amount / 1000)} kg`;
  if (unit === "ml" && amount >= 1000) return `${number.format(amount / 1000)} l`;
  return `${number.format(amount)} ${unit}`;
}

/** "3 ks", "2 kg", "2 × kelímok 400 g". */
export function formatPacks(packs: number, pack: { size: number; label: string }, unit: Unit): string {
  if (pack.label === "ks") return `${packs} ks`;
  if (pack.label === "kg" || pack.label === "liter") return formatAmount(packs * pack.size, unit);
  // For cans and packs sold by the piece, the size is already in the name.
  const size = unit === "ks" || /\d/.test(pack.label) ? "" : ` ${formatAmount(pack.size, unit)}`;
  return `${packs} × ${pack.label}${size}`;
}

/** 1 jedlo, 2 jedlá, 5 jedál (Slovak plural forms). */
export const plural = (n: number, one: string, few: string, many: string) =>
  `${number.format(n)} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
