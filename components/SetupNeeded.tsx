import { getDict } from '@/lib/i18n-server'

export async function SetupNeeded({ missing }: { missing: string[] }) {
  const t = await getDict()
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <div className="label">{t.setup.label}</div>
      <h1 className="mt-1 font-serif text-4xl">{t.setup.title}</h1>
      <p className="mt-4 text-muted">{t.setup.missing}</p>
      <ul className="mt-3 border-t border-line">
        {missing.map((m) => (
          <li key={m} className="border-b border-line py-2 font-mono text-sm">
            {m}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm leading-relaxed text-muted">
        <b className="font-medium text-ink">{t.setup.local}</b> {t.setup.localFix('.env.local', 'npm run dev')}
        <br />
        <b className="font-medium text-ink">{t.setup.vercel}</b> {t.setup.vercelFix}
      </p>
    </main>
  )
}
