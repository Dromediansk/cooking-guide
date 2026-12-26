import { ShoppingList } from "./shopping-list";

export const metadata = { title: "Nákup" };
// Stránka neobsahuje žiadne dáta, preto ju service worker môže uložiť a otvoriť bez signálu.
export const dynamic = "force-static";

export default function ShoppingPage() {
  return <ShoppingList />;
}
