export type ActionState = { error?: string; ok?: string } | null;

const MESSAGES: Record<string, string> = {
  already_in_household: "Už si v inej domácnosti. Najprv ju opusti v časti Domácnosť.",
  invite_invalid: "Pozvánka už neplatí. Popros o novú.",
  member_taken: "Tohto člena si už medzitým vybral niekto iný. Vyber iného.",
  no_household: "Nie si v žiadnej domácnosti.",
};

export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String(error.message) : "";
  if (MESSAGES[message]) return MESSAGES[message];
  console.error(error);
  return "Nepodarilo sa to uložiť. Skús to znova.";
}
