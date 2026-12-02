export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 px-6">
      <h1 className="text-4xl font-extrabold">🎉 Scan Party</h1>
      <p className="text-zinc-400">Guests: open the personal link you were sent.</p>
      <a href="/scan" className="rounded-2xl bg-violet-600 py-4 text-center text-lg font-bold">
        📷 Door scanner
      </a>
      <a href="/admin" className="rounded-2xl bg-zinc-800 py-4 text-center text-lg font-semibold">
        Admin
      </a>
    </main>
  )
}
