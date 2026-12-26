import { Nav } from "@/components/nav";
import { ServiceWorker } from "@/components/service-worker";

// Bez načítania dát: /nakup musí ostať statická stránka, aby sa dala otvoriť bez signálu.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto max-w-xl px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))]">{children}</main>
      <Nav />
      <ServiceWorker />
    </>
  );
}
