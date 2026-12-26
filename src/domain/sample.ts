import type { Schedule } from "./schedule";
import { SLOTS, type Member } from "./types";

/** The sample household from the original brief. Used by tests and by `npm run db:demo`. */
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
  // Weekend lunches and Friday dinner.
  freeSlots: [{ weekday: 6, slot: "obed" }, { weekday: 7, slot: "obed" }, { weekday: 5, slot: "vecera" }],
};
