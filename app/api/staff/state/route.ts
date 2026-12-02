import { db, STAFF_GUEST_COLUMNS } from '@/lib/db'
import { handler, json } from '@/lib/http'
import type { StaffState } from '@/lib/types'

export const GET = handler('staff', async (_req, session) => {
  const s = session!.settings
  const { data, error } = await db()
    .from('guests')
    .select(STAFF_GUEST_COLUMNS)
    .is('removed_at', null)
    .order('name')
  if (error) throw error
  const state: StaffState = {
    settings: {
      party_name: s.party_name,
      party_date: s.party_date,
      guest_message: s.guest_message,
      payments_enabled: s.payments_enabled,
      default_amount: s.default_amount,
    },
    topic: `staff:${s.staff_topic}`,
    isAdmin: session!.isAdmin,
    guests: (data ?? []).map((g) => ({ ...g, amount: g.amount === null ? null : Number(g.amount) })),
  }
  return json(state)
})
