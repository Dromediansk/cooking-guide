import { cenySlovensko } from "./ceny-slovensko";
import { lidl } from "./lidl";
import type { PriceSource } from "./types";

export const ALL_SOURCES: PriceSource[] = [cenySlovensko, lidl];

/** PRICE_SOURCES="ceny-slovensko,lidl". Empty or not set = everything off. */
export function enabledSources(config = process.env.PRICE_SOURCES ?? ""): PriceSource[] {
  const wanted = config.split(",").map((s) => s.trim()).filter(Boolean);
  const unknown = wanted.filter((id) => !ALL_SOURCES.some((s) => s.id === id));
  if (unknown.length > 0) console.warn(`PRICE_SOURCES: unknown source ${unknown.join(", ")}`);
  return ALL_SOURCES.filter((s) => wanted.includes(s.id));
}
