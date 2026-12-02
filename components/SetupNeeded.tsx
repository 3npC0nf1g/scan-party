export function SetupNeeded({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <div className="text-5xl">🔧</div>
      <h1 className="mt-3 text-2xl font-extrabold">Setup needed</h1>
      <p className="mt-2 text-zinc-300">These environment variables are not set:</p>
      <ul className="mt-3 grid gap-1">
        {missing.map((m) => (
          <li key={m} className="rounded-lg bg-zinc-900 px-3 py-2 font-mono text-sm text-amber-300">
            {m}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-zinc-400">
        <b>Running locally:</b> fill them in <code>.env.local</code>, then stop and restart <code>pnpm dev</code>.
        <br />
        <b>On Vercel:</b> Project → Settings → Environment Variables, then redeploy.
        <br />
        See README.md, step 1.
      </p>
    </main>
  )
}
