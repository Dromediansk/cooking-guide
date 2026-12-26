"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col gap-4 py-12">
      <h1 className="text-3xl font-bold">Toto sa nepodarilo načítať</h1>
      <p className="text-muted">Skontroluj pripojenie. Nákupný zoznam funguje aj bez neho.</p>
      <button className="btn btn-primary" onClick={reset}>Skúsiť znova</button>
      <a className="btn btn-secondary" href="/shopping">Otvoriť nákup</a>
    </div>
  );
}
