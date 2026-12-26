const paths = {
  today: "M4 11h16M4 11a8 8 0 0 0 16 0M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3",
  week: "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4",
  shopping: "M4 9h16l-1.6 9.2a2 2 0 0 1-2 1.8H7.600a2 2 0 0 1-2-1.800L4 9ZM8 9l3-5M16 9l-3-5",
  household: "M4 11.500 12 5l8 6.500V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1v-7.500Z",
  vymenit: "M4 9h13l-3.500-3.500M20 15H7l3.500 3.500",
  zamok: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z",
  odomknute: "M7 11V8a5 5 0 0 1 9.600-2M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z",
  palec: "M7 11v9H4v-9h3Zm0 0 4-7c1.500 0 2.500 1 2.500 2.500V10H18a2 2 0 0 1 2 2.300l-1 6A2 2 0 0 1 17 20H7",
  hotovo: "M5 12.500 10 17.500 19 7",
  zavriet: "M6 6l12 12M18 6 6 18",
  viac: "M9 5l7 7-7 7",
  plus: "M12 5v14M5 12h14",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, className = "size-6" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  );
}
