import { db } from '@/lib/db'
import { handler, json } from '@/lib/http'
import type { AdminState } from '@/lib/types'

export const GET = handler('admin', async (_req, session) => {
  const s = session!.settings
  const [guests, events] = await Promise.all([
    db().from('guests').select('*').is('removed_at', null).order('name'),
    db()
      .from('guest_events')
      .select('at, action, actor, method, note, guests(name)')
      .order('at', { ascending: false })
      .limit(500),
  ])
  if (guests.error) throw guests.error
  if (events.error) throw events.error

  const state: AdminState = {
    settings: {
      party_name: s.party_name,
      party_date: s.party_date,
      guest_message: s.guest_message,
      payments_enabled: s.payments_enabled,
      default_amount: s.default_amount,
      scanner_code: s.scanner_code,
    },
    topic: `staff:${s.staff_topic}`,
    guests: guests.data.map((g) => ({ ...g, amount: g.amount === null ? null : Number(g.amount) })),
    events: events.data.map((e) => ({
      at: e.at,
      action: e.action,
      actor: e.actor,
      method: e.method,
      note: e.note,
      guest_name: (e.guests as unknown as { name: string } | null)?.name ?? '?',
    })),
  }
  return json(state)
})
