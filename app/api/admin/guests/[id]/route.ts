import { db } from '@/lib/db'
import { body, handler, HttpError, json, num, str, uuid } from '@/lib/http'

type Ctx = RouteContext<'/api/admin/guests/[id]'>

export const PATCH = handler<Ctx>('admin', async (req, _s, ctx) => {
  const id = uuid((await ctx.params).id)
  const b = await body(req)
  const name = str(b.name, 100)
  if (!name) throw new HttpError(400, 'Name is required')
  const { error } = await db()
    .from('guests')
    .update({ name, note: str(b.note, 200) || null, amount: num(b.amount) })
    .eq('id', id)
    .is('removed_at', null)
  if (error) throw error
  return json({ ok: true })
})

// Soft delete: their link and QR stop working immediately
export const DELETE = handler<Ctx>('admin', async (_req, _s, ctx) => {
  const id = uuid((await ctx.params).id)
  const { data, error } = await db()
    .from('guests')
    .update({ removed_at: new Date().toISOString() })
    .eq('id', id)
    .is('removed_at', null)
    .select('id')
  if (error) throw error
  if (data.length) await db().from('guest_events').insert({ guest_id: id, action: 'removed', actor: 'Admin' })
  return json({ ok: true })
})
