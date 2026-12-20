import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { getPartyName } from '@/lib/brand'
import { getDict } from '@/lib/i18n-server'
import { missingEnv } from '@/lib/db'
import { SetupNeeded } from '@/components/SetupNeeded'
import { LoginForm } from '@/components/LoginForm'
import { ScannerApp } from './ScannerApp'

export const dynamic = 'force-dynamic'
export async function generateMetadata(): Promise<Metadata> {
  return { title: `${(await getDict()).login.door} · ${await getPartyName()}`, robots: { index: false } }
}

export default async function ScanPage() {
  const missing = missingEnv()
  if (missing.length) return <SetupNeeded missing={missing} />
  const session = await getSession()
  if (!session.isStaff) {
    return <LoginForm kind="staff" partyName={session.settings.party_name} />
  }
  return <ScannerApp />
}
