import Link from "next/link";
import { Icon } from "@/components/icons";
import { MealFactsLine, Preparation, Rating, Warnings } from "@/components/meal-details";
import { MealPhoto, MealThumb } from "@/components/meal-photo";
import { ProteinBar } from "@/components/protein-bar";
import { content } from "@/domain/content";
import { byDateAndSlot } from "@/domain/cooking";
import { formatDayMonth, formatLongDate } from "@/domain/dates";
import { SLOT_LABEL } from "@/domain/labels";
import { memberDayProtein } from "@/domain/protein";
import type { Slot } from "@/domain/types";
import { currentUserId, requireHousehold } from "@/server/household";
import { loadFeedback, loadPlans, today as todayDate } from "@/server/planning";
import { entryView } from "@/server/views";

export const metadata = { title: "Dnes" };

/** Do ktorej hodiny je chod ešte pred nami. */
const UNTIL: Record<Slot, number> = { ranajky: 10, obed: 14, snack: 17, vecera: 24 };

export default async function TodayPage() {
  const household = await requireHousehold();
  const [plans, feedback, userId] = await Promise.all([loadPlans(), loadFeedback(), currentUserId()]);
  const today = todayDate();
  const plan = plans.find((p) => p.startDate <= today && today <= p.endDate);
  const title = formatLongDate(today);
  const heading = <h1 className="text-4xl font-extrabold tracking-tight">{title[0]!.toUpperCase() + title.slice(1)}</h1>;

  if (!plan) {
    const next = plans[0];
    return (
      <div className="flex flex-col gap-5">
        {heading}
        <p className="text-lg">{next ? `Najbližší plán začína ${formatDayMonth(next.startDate)}.` : "Na dnes ešte nič nie je naplánované."}</p>
        <Link className="tlacidlo hlavne" href="/tyzden">{next ? "Pozrieť týždeň" : "Navrhnúť týždeň"}</Link>
      </div>
    );
  }

  const votes = Object.fromEntries(feedback.rows.filter((r) => r.user_id === userId).map((r) => [r.meal_id, r.value]));
  const entries = plan.entries.filter((e) => e.date === today).sort(byDateAndSlot).map((e) => entryView(e, plan, household, votes, today));
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", timeZone: "Europe/Bratislava" }).format(new Date()));
  const upcoming = entries.find((e) => e.meal && hour < UNTIL[e.slot]);
  const people = household.members.map((m) => ({ member: m, day: memberDayProtein(plan.entries, today, m, content) })).filter((p) => p.day.totalG > 0);

  return (
    <div className="flex flex-col gap-6">
      {heading}
      {people.length > 0 && (
        <div className="flex flex-col gap-3">
          {people.map(({ member, day }) => <ProteinBar key={member.id} day={day} name={member.name} large={people.length === 1} />)}
        </div>
      )}
      {entries.length === 0 && <p className="text-lg">Dnes nikto neje doma. V Domácnosti sa dá nastaviť, kto kedy je.</p>}
      <div className="flex flex-col gap-3">
        {entries.map((e) => {
          const { meal } = e;
          if (!meal) {
            return (
              <section key={e.slot} className="rounded-2xl border-[1.5px] border-dashed border-linka px-4 py-3">
                <h2 className="text-lg font-bold">{SLOT_LABEL[e.slot]}</h2>
                <p className="text-tlmeny">{e.free ? "Jeme vonku." : e.emptyReason}</p>
              </section>
            );
          }
          return (
            <details key={e.slot} open={e === upcoming} className="group rounded-2xl border-[1.5px] border-linka bg-plocha open:border-cvikla">
              <summary className="flex list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden"><MealThumb meal={meal} /></span>
                <span className="flex flex-1 flex-col">
                  <span className="text-sm text-tlmeny">{SLOT_LABEL[e.slot]}, {e.eaters.join(" a ")}</span>
                  <span className="font-nadpis text-xl leading-tight font-bold">{meal.name}</span>
                </span>
                <span className="font-bold tabular-nums text-horcica-text">{meal.proteinG} g</span>
                <Icon name="viac" className="size-5 text-tlmeny group-open:rotate-90" />
              </summary>
              <div className="flex flex-col gap-4 px-4 pb-4">
                <Warnings meal={meal} />
                <MealPhoto meal={meal} />
                <MealFactsLine meal={meal} />
                <Preparation meal={meal} />
                <Rating mealId={meal.id} vote={meal.vote} />
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
