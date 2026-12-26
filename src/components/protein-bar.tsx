import { SLOT_LABEL } from "@/domain/labels";
import type { MemberDayProtein } from "@/domain/protein";

/**
 * Denný prúžok bielkovín: každý dielik je jedno jedlo, čiarka je cieľ.
 * Na prvý pohľad vidno, či deň dosiahne cieľ a ktoré jedlo ho ťahá.
 */
export function ProteinBar({ day, name, large = false }: { day: MemberDayProtein; name?: string; large?: boolean }) {
  const total = Math.round(day.totalG);
  const target = day.targetG === null ? null : Math.round(day.targetG);
  const scale = Math.max(day.totalG, (day.targetG ?? 0) * 1.2, 1);
  const parts = day.bySlot.map((s) => `${SLOT_LABEL[s.slot]} ${Math.round(s.proteinG)} g`).join(", ");
  return (
    <div>
      <div className={`flex items-baseline justify-between gap-3 ${large ? "text-lg" : "text-sm"}`}>
        <span className="text-tlmeny">{name ? `${name}, bielkoviny` : "Bielkoviny"}</span>
        <span className="font-bold tabular-nums text-horcica-text">{target === null ? `${total} g` : `${total} z ${target} g`}</span>
      </div>
      <div className={`relative mt-1 flex gap-0.5 ${large ? "h-4" : "h-2"}`} role="img" aria-label={`${parts}. Spolu ${total} g${target === null ? "" : `, cieľ ${target} g`}.`}>
        {day.bySlot.map((s) => (
          <span key={s.slot} className="h-full rounded-[3px] bg-horcica" style={{ width: `${(s.proteinG / scale) * 100}%` }} />
        ))}
        {day.targetG !== null && (
          <span className="absolute -inset-y-1 w-0.5 rounded bg-atrament" style={{ left: `${(day.targetG / scale) * 100}%` }} />
        )}
      </div>
    </div>
  );
}
