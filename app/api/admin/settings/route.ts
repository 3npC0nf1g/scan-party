import { db } from '@/lib/db'
import { body, handler, json, num, str } from '@/lib/http'

export const PATCH = handler('admin', async (req) => {
  const b = await body(req)
  const { error } = await db()
    .from('settings')
    .update({
      party_name: str(b.party_name, 100) || 'The Party',
      party_date: str(b.party_date, 100),
      guest_message: str(b.guest_message, 500),
      payments_enabled: b.payments_enabled === true,
      default_amount: num(b.default_amount),
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
  if (error) throw error
  return json({ ok: true })
})
