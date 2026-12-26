import { SLOT_LABEL } from "@/domain/labels";
import type { MemberDayProtein } from "@/domain/protein";

/**
 * Daily protein bar: each segment is one meal, the line is the goal.
 * Shows at a glance whether the day reaches the goal and which meal carries it.
 */
export function ProteinBar({ day, name, large = false }: { day: MemberDayProtein; name?: string; large?: boolean }) {
  const total = Math.round(day.totalG);
  const target = day.targetG === null ? null : Math.round(day.targetG);
  const scale = Math.max(day.totalG, (day.targetG ?? 0) * 1.2, 1);
  const parts = day.bySlot.map((s) => `${SLOT_LABEL[s.slot]} ${Math.round(s.proteinG)} g`).join(", ");
  return (
    <div>
      <div className={`flex items-baseline justify-between gap-3 ${large ? "text-lg" : "text-sm"}`}>
        <span className="text-muted">{name ? `${name}, bielkoviny` : "Bielkoviny"}</span>
        <span className="font-bold tabular-nums text-mustard-text">{target === null ? `${total} g` : `${total} z ${target} g`}</span>
      </div>
      <div className={`relative mt-1 flex gap-0.5 ${large ? "h-4" : "h-2"}`} role="img" aria-label={`${parts}. Spolu ${total} g${target === null ? "" : `, cieľ ${target} g`}.`}>
        {day.bySlot.map((s) => (
          <span key={s.slot} className="h-full rounded-[3px] bg-mustard" style={{ width: `${(s.proteinG / scale) * 100}%` }} />
        ))}
        {day.targetG !== null && (
          <span className="absolute -inset-y-1 w-0.5 rounded bg-ink" style={{ left: `${(day.targetG / scale) * 100}%` }} />
        )}
      </div>
    </div>
  );
}
