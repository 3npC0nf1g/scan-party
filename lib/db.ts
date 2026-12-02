import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

/** Server-only Supabase client using the secret service-role key. */
export function db(): SupabaseClient {
  if (client) return client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars')
  }
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return client
}

export interface SettingsRow {
  party_name: string
  party_date: string
  guest_message: string
  payments_enabled: boolean
  default_amount: number | null
  scanner_code: string
  staff_topic: string
}

export async function getSettings(): Promise<SettingsRow> {
  const { data, error } = await db()
    .from('settings')
    .select('party_name, party_date, guest_message, payments_enabled, default_amount, scanner_code, staff_topic')
    .eq('id', 1)
    .single()
  if (error) throw error
  return { ...data, default_amount: data.default_amount === null ? null : Number(data.default_amount) }
}

export const STAFF_GUEST_COLUMNS =
  'id, name, note, checked_in_at, checked_in_by, checked_in_method, checked_in_note, paid, amount, paid_at, paid_by'

const REQUIRED_ENV = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'ADMIN_PASSWORD',
  'SESSION_SECRET',
] as const

/** Names of required env vars that are missing (values are never exposed). */
export function missingEnv(): string[] {
  return REQUIRED_ENV.filter((k) => !process.env[k]?.trim())
}
