import Link from "next/link";
import { ProteinBar } from "@/components/protein-bar";
import { content } from "@/domain/content";
import { byDateAndSlot } from "@/domain/cooking";
import { addDays, dateRange, daysBetween, formatDayMonth, formatWeekday } from "@/domain/dates";
import { memberDayProtein } from "@/domain/protein";
import { PLAN_DAYS } from "@/domain/schedule";
import { currentUserId, requireHousehold } from "@/server/household";
import { loadFeedback, loadPlans, today as todayDate } from "@/server/planning";
import { entryView } from "@/server/views";
import { NewPlanButton, PlanActions } from "./plan-actions";
import { EntryRow } from "./entry-row";

export const metadata = { title: "Týždeň" };

export default async function WeekPage({ searchParams }: PageProps<"/tyzden">) {
  const household = await requireHousehold();
  const [plans, feedback, userId, { plan: wanted }] = await Promise.all([loadPlans(), loadFeedback(), currentUserId(), searchParams]);
  const today = todayDate();
  const plan = plans.find((p) => p.id === wanted) ?? plans[0];

  if (!plan) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-4xl font-extrabold tracking-tight">Nový týždeň</h1>
        <p className="text-lg">Navrhneme jedlá na 7 dní od dnes, do {formatDayMonth(addDays(today, PLAN_DAYS - 1))}. Čo sa vám nepozdáva, vymeníte jedným ťuknutím.</p>
        <NewPlanButton label="Navrhnúť týždeň" />
      </div>
    );
  }

  const votes = Object.fromEntries(feedback.rows.filter((r) => r.user_id === userId).map((r) => [r.meal_id, r.value]));
  const lastPlan = plans.at(-1)!;
  const canPlanNext = daysBetween(today, lastPlan.endDate) <= 2;
  // Minulé dni nech nezavadzajú, ale nech sa k nim dá dostať.
  const days = dateRange(plan.startDate, PLAN_DAYS);
  const renderDay = (date: string) => {
    const entries = plan.entries.filter((e) => e.date === date).sort(byDateAndSlot);
    const weekday = formatWeekday(date);
    return (
      <section key={date} aria-labelledby={`den-${date}`} className="flex flex-col gap-2">
        <h2 id={`den-${date}`} className="text-2xl font-bold">
          {date === today ? "Dnes" : weekday[0]!.toUpperCase() + weekday.slice(1)} <span className="text-lg font-normal text-tlmeny">{formatDayMonth(date)}</span>
        </h2>
        {household.members.filter((m) => m.proteinGoalG).map((m) => {
          const day = memberDayProtein(plan.entries, date, m, content);
          return day.totalG > 0 && <ProteinBar key={m.id} day={day} name={m.name} />;
        })}
        {entries.length === 0 ? <p className="text-tlmeny">V tento deň nikto neje doma.</p> : (
          <ul className="divide-y divide-linka rounded-2xl border-[1.5px] border-linka bg-plocha">
            {entries.map((e) => <EntryRow key={e.slot} entry={entryView(e, plan, household, votes, today)} />)}
          </ul>
        )}
      </section>
    );
  };
  const past = days.filter((d) => d < today);

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-3">
        <h1 className="text-4xl font-extrabold tracking-tight">{formatDayMonth(plan.startDate)} až {formatDayMonth(plan.endDate)}</h1>
        {plans.length > 1 && (
          <nav aria-label="Výber týždňa" className="grid grid-cols-2 gap-1 rounded-2xl bg-linka p-1">
            {plans.slice(0, 2).map((p) => (
              <Link key={p.id} href={`/tyzden?plan=${p.id}`} aria-current={p.id === plan.id ? "page" : undefined}
                className={`grid min-h-11 place-items-center rounded-xl ${p.id === plan.id ? "bg-plocha font-bold" : "text-tlmeny"}`}>
                {p.startDate <= today ? "Tento" : "Ďalší"}
              </Link>
            ))}
          </nav>
        )}
        {!plan.confirmed && <p className="text-tlmeny">Pozri si návrh. Čo sa nepozdáva, vymeň šípkami; čo chceš určite, zamkni.</p>}
      </header>
      {past.length > 0 && (
        <details>
          <summary className="min-h-11 content-center font-bold text-tlmeny">Minulé dni ({past.length})</summary>
          <div className="mt-3 flex flex-col gap-7">{past.map(renderDay)}</div>
        </details>
      )}
      {days.filter((d) => d >= today).map(renderDay)}
      {canPlanNext && plan.id === lastPlan.id && <NewPlanButton label="Navrhnúť ďalší týždeň" secondary />}
      <PlanActions planId={plan.id} confirmed={plan.confirmed} />
    </div>
  );
}
