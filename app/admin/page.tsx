import type { Metadata } from 'next'
import { getSession } from '@/lib/auth'
import { missingEnv } from '@/lib/db'
import { SetupNeeded } from '@/components/SetupNeeded'
import { LoginForm } from '@/components/LoginForm'
import { AdminApp } from './AdminApp'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Admin', robots: { index: false } }

export default async function AdminPage() {
  const missing = missingEnv()
  if (missing.length) return <SetupNeeded missing={missing} />
  const session = await getSession()
  if (!session.isAdmin) return <LoginForm kind="admin" partyName={session.settings.party_name} />
  return <AdminApp />
}
