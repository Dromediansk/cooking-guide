import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-16">
      <h1 className="text-3xl font-bold">Táto stránka neexistuje</h1>
      <Link className="btn btn-primary" href="/today">Prejsť na Dnes</Link>
    </main>
  );
}
