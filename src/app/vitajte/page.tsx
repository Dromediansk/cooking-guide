import { redirect } from "next/navigation";
import { loadHousehold } from "@/server/household";
import { WelcomeForm } from "./welcome-form";

export const metadata = { title: "Nová domácnosť" };

export default async function WelcomePage() {
  if (await loadHousehold()) redirect("/tyzden");
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 px-5 pt-[calc(2rem+env(safe-area-inset-top))] pb-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-extrabold tracking-tight">Pre koho varíme?</h1>
        <p className="text-tlmeny">Začni sebou, ďalších ľudí pridáš potom. Máš pozvánku? Otvor radšej jej odkaz.</p>
      </div>
      <WelcomeForm />
    </main>
  );
}
