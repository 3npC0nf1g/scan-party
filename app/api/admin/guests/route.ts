import { db } from '@/lib/db'
import { body, handler, HttpError, json, num, str } from '@/lib/http'

export const POST = handler('admin', async (req, session) => {
  const b = await body(req)
  const name = str(b.name, 100)
  if (!name) throw new HttpError(400, 'Name is required')
  const amount = num(b.amount) ?? session!.settings.default_amount
  const { data, error } = await db()
    .from('guests')
    .insert({ name, note: str(b.note, 200) || null, amount })
    .select('id')
    .single()
  if (error) throw error
  await db().from('guest_events').insert({ guest_id: data.id, action: 'added', actor: 'Admin' })
  return json({ ok: true, id: data.id })
})
