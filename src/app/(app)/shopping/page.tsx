import { ShoppingList } from "./shopping-list";

export const metadata = { title: "Nákup" };
// The page contains no data, so the service worker can store it and open it without a signal.
export const dynamic = "force-static";

export default function ShoppingPage() {
  return <ShoppingList />;
}
