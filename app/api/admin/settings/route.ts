import { db } from '@/lib/db'
import { body, handler, json, num, str } from '@/lib/http'

// Partial update: only the fields present in the request are changed.
export const PATCH = handler('admin', async (req) => {
  const b = await body(req)
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if ('party_name' in b) update.party_name = str(b.party_name, 100) || 'The Party'
  if ('party_date' in b) update.party_date = str(b.party_date, 100)
  if ('guest_message' in b) update.guest_message = str(b.guest_message, 500)
  if ('payments_enabled' in b) update.payments_enabled = b.payments_enabled === true
  if ('default_amount' in b) update.default_amount = num(b.default_amount)
  const { error } = await db().from('settings').update(update).eq('id', 1)
  if (error) throw error
  return json({ ok: true })
})
