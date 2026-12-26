export const metadata = { title: "Bez pripojenia" };

export default function Offline() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 px-5 py-16">
      <h1 className="text-3xl font-bold">Si bez pripojenia</h1>
      <p className="text-muted">Táto obrazovka potrebuje internet. Nákupný zoznam funguje aj bez neho a zmeny sa odošlú neskôr.</p>
      {/* A plain link: client-side navigation would fail without a network. */}
      <a className="btn btn-primary" href="/shopping">Otvoriť nákup</a>
    </main>
  );
}
