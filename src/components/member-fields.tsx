import { DIET_LABEL, SLOT_LABEL } from "@/domain/labels";
import { INGREDIENT_ALLERGY_PREFIX } from "@/domain/meals";
import { ALLERGENS, SLOTS, type Diet, type Member } from "@/domain/types";
import { Choice } from "./choice";
import { Icon } from "./icons";
import { IngredientPicker } from "./ingredient-picker";

const DIET_HINT: Record<Diet, string> = {
  omnivore: "Aj mäso", pescetarian: "Bez mäsa, s rybami", vegetarian: "Bez mäsa a rýb", vegan: "Nič živočíšne",
};
const DIET_ORDER: Diet[] = ["omnivore", "pescetarian", "vegetarian", "vegan"];

export function MemberFields({ member, withSlots, nameLabel = "Meno" }: { member?: Member; withSlots: boolean; nameLabel?: string }) {
  const allergies = member?.allergies ?? [];
  const euAllergies = allergies.filter((a) => !a.startsWith(INGREDIENT_ALLERGY_PREFIX));
  const ingredientAllergies = allergies.filter((a) => a.startsWith(INGREDIENT_ALLERGY_PREFIX)).map((a) => a.slice(INGREDIENT_ALLERGY_PREFIX.length));
  return (
    <>
      <label className="flex flex-col gap-1 font-bold">
        {nameLabel}
        <input className="field font-normal" name="name" defaultValue={member?.name} maxLength={40} required autoComplete="off" />
      </label>

      <fieldset>
        <legend className="mb-2 font-bold">Čo jedáva</legend>
        <div className="grid grid-cols-2 gap-2">
          {DIET_ORDER.map((d) => <Choice key={d} name="diet" value={d} label={DIET_LABEL[d]} hint={DIET_HINT[d]} defaultChecked={(member?.diet ?? "omnivore") === d} />)}
        </div>
      </fieldset>

      {withSlots && (
        <fieldset>
          <legend className="mb-2 font-bold">Ktoré jedlá máme plánovať</legend>
          <div className="grid grid-cols-2 gap-2">
            {SLOTS.map((s) => <Choice key={s} type="checkbox" name="slots" value={s} label={SLOT_LABEL[s]} defaultChecked compact />)}
          </div>
          <p className="mt-2 text-sm text-muted">Platí pre každý deň. Jednotlivé dni doladíš v časti Domácnosť.</p>
        </fieldset>
      )}

      <label className="flex flex-col gap-1 font-bold">
        Bielkoviny na deň (g)
        <input className="field font-normal" type="number" name="protein" inputMode="numeric" min={20} max={400} defaultValue={member ? member.proteinGoalG ?? "" : ""} placeholder="Nechaj prázdne, ak cieľ nemáš" />
        <span className="text-sm font-normal text-muted">Zvyčajne 1,2 až 2 g na kilogram hmotnosti, napr. 70 kg = 85 až 140 g.</span>
      </label>

      {/* Open when there is something to see; otherwise it stays out of the way. */}
      <details open={allergies.length > 0} className="group rounded-2xl border-[1.5px] border-line bg-surface">
        <summary className="flex min-h-14 list-none items-center justify-between px-4 font-bold [&::-webkit-details-marker]:hidden">Alergie{allergies.length > 0 && ` (${allergies.length})`}<Icon name="viac" className="size-5 text-muted group-open:rotate-90" /></summary>
        <div className="flex flex-col gap-4 p-4 pt-0">
          <div className="grid grid-cols-2 gap-2">
            {ALLERGENS.map((a) => <Choice key={a} type="checkbox" name="allergies" value={a} label={a[0]!.toUpperCase() + a.slice(1)} defaultChecked={euAllergies.includes(a)} compact />)}
          </div>
          <IngredientPicker name="allergies" prefix={INGREDIENT_ALLERGY_PREFIX} label="Alergia na inú surovinu" initial={ingredientAllergies} />
          <p className="text-sm text-muted">Jedlá s týmito alergénmi nikdy nenavrhneme. Stopové množstvá nepoznáme, preto vždy skontroluj etiketu.</p>
        </div>
      </details>
      <details open={(member?.disliked.length ?? 0) > 0} className="group rounded-2xl border-[1.5px] border-line bg-surface">
        <summary className="flex min-h-14 list-none items-center justify-between px-4 font-bold [&::-webkit-details-marker]:hidden">Neobľúbené suroviny{member?.disliked.length ? ` (${member.disliked.length})` : ""}<Icon name="viac" className="size-5 text-muted group-open:rotate-90" /></summary>
        <div className="p-4 pt-0"><IngredientPicker name="disliked" label="Vyhľadaj surovinu" initial={member?.disliked ?? []} /></div>
      </details>
    </>
  );
}
