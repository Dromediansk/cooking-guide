import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUserId, requireHousehold } from "@/server/household";
import { MemberForm } from "./member-form";

export const metadata = { title: "Člen domácnosti" };

export default async function MemberPage({ params, searchParams }: PageProps<"/household/member/[id]">) {
  const [{ id }, { me: meParam }, household, me] = await Promise.all([params, searchParams, requireHousehold(), currentUserId()]);
  const isNew = id === "new";
  const member = household.members.find((m) => m.id === id);
  if (!isNew && !member) notFound();
  const forMe = isNew && meParam === "1";
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-4xl font-extrabold tracking-tight">{member?.name ?? (forMe ? "Povedz nám o sebe" : "Nový člen")}</h1>
      {isNew && !forMe && <p className="text-muted">Účet nepotrebuje. Ak ho neskôr pozveš, pri prijatí pozvánky si vyberie svoje meno.</p>}
      <MemberForm member={member} forMe={forMe} canRemove={!!member && member.userId !== me} />
      {!forMe && <Link href="/household" className="btn text-muted">Späť bez uloženia</Link>}
    </div>
  );
}
