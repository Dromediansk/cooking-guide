import { safeNext } from "@/lib/safe-next";
import { ConfirmForm } from "./confirm-form";

export const metadata = { title: "Potvrdenie prihlásenia" };

export default async function ConfirmPage({ searchParams }: PageProps<"/auth/potvrdit">) {
  const { token_hash, next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5">
      <h1 className="text-4xl font-extrabold tracking-tight">Ešte jedno ťuknutie</h1>
      <ConfirmForm tokenHash={typeof token_hash === "string" ? token_hash : ""} next={safeNext(next)} />
    </main>
  );
}
