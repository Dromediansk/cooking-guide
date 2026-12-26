import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUserId, requireHousehold } from "@/server/household";
import { MemberForm } from "./member-form";

export const metadata = { title: "Člen domácnosti" };

export default async function MemberPage({ params, searchParams }: PageProps<"/domacnost/clen/[id]">) {
  const [{ id }, { ja }, household, me] = await Promise.all([params, searchParams, requireHousehold(), currentUserId()]);
  const isNew = id === "novy";
  const member = household.members.find((m) => m.id === id);
  if (!isNew && !member) notFound();
  const forMe = isNew && ja === "1";
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">{member?.name ?? (forMe ? "Povedz nám o sebe" : "Nový člen")}</h1>
      {isNew && !forMe && <p className="text-tlmeny">Účet nepotrebuje. Ak ho neskôr pozveš, pri prijatí pozvánky si vyberie svoje meno.</p>}
      <MemberForm member={member} forMe={forMe} canRemove={!!member && member.userId !== me} />
      {!forMe && <Link href="/domacnost" className="tlacidlo text-tlmeny">Späť bez uloženia</Link>}
    </div>
  );
}
