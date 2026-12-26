import { safeNext } from "@/lib/safe-next";
import { LoginForm } from "./login-form";

export const metadata = { title: "Prihlásenie" };

export default async function LoginPage({ searchParams }: PageProps<"/prihlasenie">) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end gap-8 px-5 pt-16 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:justify-center">
      <div className="flex flex-col gap-3">
        <h1 className="text-5xl font-extrabold tracking-tight">Čo budeme jesť? Už je to vymyslené.</h1>
        <p className="text-lg text-tlmeny">Jedálniček raz za týždeň navrhne jedlá a napíše jeden nákupný zoznam.</p>
      </div>
      <LoginForm next={safeNext(next)} />
    </main>
  );
}
