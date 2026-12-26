import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { loadHousehold } from "@/server/household";
import { AcceptForm } from "./accept-form";

export const metadata = { title: "Pozvánka", referrer: "no-referrer" };

export default async function InvitePage({ params }: PageProps<"/pozvanka/[token]">) {
  const { token } = await params;
  const supabase = await serverClient();
  const [{ data }, mine] = await Promise.all([supabase.rpc("preview_invite", { p_token: token }), loadHousehold()]);
  const invite = data as { household: string; members: { id: string; name: string }[] } | null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-10">
      {!invite ? (
        <>
          <h1 className="text-4xl font-extrabold tracking-tight">Pozvánka už neplatí</h1>
          <p>Pozvánky platia 7 dní a nová zruší starú. Popros o nový odkaz.</p>
          <Link className="tlacidlo vedlajsie" href="/dnes">Prejsť do appky</Link>
        </>
      ) : mine ? (
        <>
          <h1 className="text-4xl font-extrabold tracking-tight">Už si v domácnosti {mine.name}</h1>
          <p>Účet môže byť len v jednej. Ak chceš prejsť do domácnosti {invite.household}, najprv terajšiu opusti a potom otvor pozvánku znova.</p>
          <Link className="tlacidlo hlavne" href="/domacnost">Otvoriť Domácnosť</Link>
        </>
      ) : (
        <>
          <h1 className="text-4xl font-extrabold tracking-tight">Pridaj sa: {invite.household}</h1>
          <AcceptForm token={token} members={invite.members} />
        </>
      )}
    </main>
  );
}
