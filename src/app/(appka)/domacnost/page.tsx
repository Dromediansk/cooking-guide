import Link from "next/link";
import { Icon } from "@/components/icons";
import { DIET_LABEL, plural } from "@/domain/labels";
import { INGREDIENT_ALLERGY_PREFIX } from "@/domain/meals";
import { content } from "@/domain/content";
import { currentUserId, requireHousehold, type HouseholdMember } from "@/server/household";
import { InviteButton } from "./invite-button";
import { LeaveButton, SignOutButton } from "./account-buttons";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Domácnosť" };

const allergyName = (a: string) =>
  a.startsWith(INGREDIENT_ALLERGY_PREFIX) ? content.ingredientById.get(a.slice(INGREDIENT_ALLERGY_PREFIX.length))?.name.toLowerCase() ?? a : a;
const summary = (m: HouseholdMember) => [
  DIET_LABEL[m.diet], m.proteinGoalG && `${m.proteinGoalG} g bielkovín`, m.allergies.length > 0 && `alergia: ${m.allergies.map(allergyName).join(", ")}`,
].filter(Boolean).join(", ");

export default async function HouseholdPage() {
  const [household, me] = await Promise.all([requireHousehold(), currentUserId()]);
  const free = household.schedule.freeSlots.length;
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-4xl font-extrabold tracking-tight">{household.name}</h1>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Kto u nás je</h2>
        <ul className="divide-y divide-linka rounded-2xl border-[1.5px] border-linka bg-plocha">
          {household.members.map((m) => (
            <li key={m.id}>
              <Link href={`/domacnost/clen/${m.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2">
                <span className="flex flex-1 flex-col">
                  <span className="text-lg font-bold">{m.name}{m.userId === me && <span className="font-normal text-tlmeny"> (ty)</span>}</span>
                  <span className="text-tlmeny">{summary(m)}</span>
                </span>
                <Icon name="viac" className="size-5 text-tlmeny" />
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/domacnost/clen/novy" className="tlacidlo vedlajsie"><Icon name="plus" />Pridať člena</Link>
        <InviteButton />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Kto kedy je</h2>
        <p className="text-tlmeny">Opakuje sa každý týždeň. {free > 0 ? `${plural(free, "jedlo je voľné", "jedlá sú voľné", "jedál je voľných")}, vtedy jete vonku.` : "Žiadne jedlo nie je voľné."}</p>
        <Link href="/domacnost/rozvrh" className="tlacidlo vedlajsie">Upraviť rozvrh</Link>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">Nastavenia</h2>
        <SettingsForm household={{ name: household.name, maxActiveMin: household.maxActiveMin, stores: household.stores }} />
      </section>

      <section className="flex flex-col gap-3 border-t border-linka pt-6">
        <SignOutButton />
        <LeaveButton last={household.members.filter((m) => m.userId).length <= 1} />
      </section>
    </div>
  );
}
