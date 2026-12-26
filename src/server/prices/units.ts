import type { RawOffer } from "./types";

type Pack = Pick<RawOffer, "packAmount" | "packUnit">;
const FACTORS: Record<string, [number, Pack["packUnit"]]> = {
  kg: [1000, "g"], g: [1, "g"], l: [1000, "ml"], ml: [1, "ml"], ks: [1, "ks"], kus: [1, "ks"], kusy: [1, "ks"], kusov: [1, "ks"],
};

/** 1 kg and 1000 g are the same. An unknown unit = null, never a guess. */
export function normalizePack(amount: number, unit: string): Pack | null {
  const factor = FACTORS[unit.trim().toLowerCase()];
  if (!factor || !(amount > 0)) return null;
  return { packAmount: Math.round(amount * factor[0] * 1000) / 1000, packUnit: factor[1] };
}

const number = (text: string) => Number(text.replace(",", "."));

/** "500 g balenie", "30 kusov", "0,75 l", "cena za 1 kg". Multipacks such as "4 x 125 g" are added up; ranges are not read. */
export function parsePackText(text: string): (Pack & { perWeight: boolean }) | null {
  const match = text.toLowerCase().match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:,\d+)?)\s*(kg|g|ml|l|kusov|kusy|kus|ks)(?![a-zá-ž])/);
  // "200 – 250 g" has no unambiguous size.
  if (!match || /\d\s*[-–/]\s*\d/.test(text)) return null;
  const pack = normalizePack((match[1] ? Number(match[1]) : 1) * number(match[2]!), match[3]!);
  return pack && { ...pack, perWeight: /cena za/i.test(text) && pack.packUnit !== "ks" };
}

/** The size stated in the product name, e.g. "Cibuľa žltá 1,5kg". */
export function packInName(name: string): Pack | null {
  const matches = [...name.toLowerCase().matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|ks)(?![a-zá-ž])/g)];
  if (matches.length !== 1) return null;
  return normalizePack(number(matches[0]![1]!), matches[0]![2]!);
}

export const toCents = (price: number | null | undefined) =>
  typeof price === "number" && Number.isFinite(price) && price > 0 ? Math.round(price * 100) : null;
