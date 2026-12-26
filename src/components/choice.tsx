/** Veľká voľba na ťuknutie: jedna (radio) alebo viac (checkbox). */
export function Choice({ name, value, label, hint, type = "radio", defaultChecked, compact = false }: {
  name: string; value: string; label: string; hint?: string; type?: "radio" | "checkbox"; defaultChecked?: boolean; compact?: boolean;
}) {
  return (
    <label className={`flex items-center gap-3 rounded-2xl border-[1.5px] border-linka bg-plocha has-checked:border-cvikla has-checked:bg-cvikla-jemna has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-cvikla ${compact ? "min-h-12 px-3" : "min-h-14 px-4 py-2"}`}>
      <input type={type} name={name} value={value} defaultChecked={defaultChecked} className="size-5 flex-none accent-cvikla outline-none" />
      <span className="flex flex-col">
        <span className={compact ? "" : "font-bold"}>{label}</span>
        {hint && <span className="text-sm text-tlmeny">{hint}</span>}
      </span>
    </label>
  );
}
