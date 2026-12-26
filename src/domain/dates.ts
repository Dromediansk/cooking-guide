/** Dates are always YYYY-MM-DD strings, so that time zones cannot shift them. */
const DAY = 86_400_000;

const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso: string, days: number) => toIso(toMs(iso) + days * DAY);
export const daysBetween = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY);
export const dateRange = (start: string, days: number) => Array.from({ length: days }, (_, i) => addDays(start, i));

/** 1 = Monday, 7 = Sunday. */
export const isoWeekday = (iso: string) => ((new Date(toMs(iso)).getUTCDay() + 6) % 7) + 1;

export const isIsoDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(toMs(value)) && toIso(toMs(value)) === value;

const bratislava = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Bratislava", year: "numeric", month: "2-digit", day: "2-digit",
});
/** The date in Slovakia at the given moment. */
export const bratislavaDate = (at: Date) => bratislava.format(at);

const fmt = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("sk-SK", { ...options, timeZone: "UTC" });
  return (iso: string) => f.format(new Date(toMs(iso)));
};
export const formatWeekday = fmt({ weekday: "long" });
export const formatDayMonth = fmt({ day: "numeric", month: "numeric" });
export const formatLongDate = fmt({ weekday: "long", day: "numeric", month: "long" });
