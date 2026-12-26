"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/dnes", label: "Dnes", icon: "dnes" },
  { href: "/tyzden", label: "Týždeň", icon: "tyzden" },
  { href: "/nakup", label: "Nákup", icon: "nakup" },
  { href: "/domacnost", label: "Domácnosť", icon: "domacnost" },
];

export function Nav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Hlavná navigácia" className="fixed inset-x-0 bottom-0 z-20 border-t border-linka bg-plocha pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-xl">
        {ITEMS.map(({ href, label, icon }) => {
          const active = pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-sm ${active ? "font-bold text-cvikla" : "text-tlmeny"}`}>
                <Icon name={icon} className="size-7" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
