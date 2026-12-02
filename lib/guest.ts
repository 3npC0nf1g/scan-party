import 'server-only'
import { db, getSettings } from './db'
import { TOKEN_RE } from './http'
import type { GuestPublic } from './types'

export async function getGuestPublic(token: string): Promise<GuestPublic> {
  const settings = await getSettings()
  let guest = null
  if (TOKEN_RE.test(token)) {
    const { data, error } = await db()
      .from('guests')
      .select('name, note, checked_in_at')
      .eq('token', token)
      .is('removed_at', null)
      .maybeSingle()
    if (error) throw error
    guest = data
  }
  return {
    party_name: settings.party_name,
    party_date: settings.party_date,
    guest_message: settings.guest_message,
    found: !!guest,
    name: guest?.name ?? null,
    note: guest?.note ?? null,
    checked_in_at: guest?.checked_in_at ?? null,
  }
}
