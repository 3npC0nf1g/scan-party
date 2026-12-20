import type { Metadata } from 'next'
import { PrefSwitches } from '@/components/I18n'
import { getPartyName } from '@/lib/brand'
import { getDict } from '@/lib/i18n-server'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await getPartyName() }
}

export default async function Home() {
  const [name, t] = await Promise.all([getPartyName(), getDict()])
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-between px-6 py-10">
      <div className="flex justify-end">
        <PrefSwitches />
      </div>
      <div>
        <h1 className="font-serif text-6xl leading-[0.95] break-words">{name}</h1>
        <p className="mt-4 text-muted">{t.home.guestsHint}</p>
      </div>
      <nav className="grid gap-2">
        <a href="/scan" className="btn">{t.home.doorScanner}</a>
        <a href="/admin" className="btn btn-ghost">{t.home.admin}</a>
      </nav>
    </main>
  )
}
