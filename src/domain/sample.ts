import type { Schedule } from "./schedule";
import { SLOTS, type Member } from "./types";

/** Ukážková domácnosť zo zadania. Používajú ju testy aj `npm run db:demo`. */
export const SAMPLE_MEMBERS: Member[] = [
  { id: "a", name: "Miška", diet: "pescetarian", allergies: [], disliked: [], proteinGoalG: 130 },
  { id: "b", name: "Janka", diet: "pescetarian", allergies: [], disliked: [], proteinGoalG: null },
];

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
export const SAMPLE_SCHEDULE: Schedule = {
  attendance: WEEKDAYS.flatMap((weekday) => [
    ...SLOTS.map((slot) => ({ memberId: "a", weekday, slot })),
    { memberId: "b", weekday, slot: "obed" as const },
  ]),
  // Víkendové obedy a piatková večera.
  freeSlots: [{ weekday: 6, slot: "obed" }, { weekday: 7, slot: "obed" }, { weekday: 5, slot: "vecera" }],
};
