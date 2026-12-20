import 'server-only'
import { db, type SettingsRow } from './db'
import { HttpError, num, str } from './http'

/** Create a guest from a request body ({ name, note, amount }) and log who added them. */
export async function addGuest(b: Record<string, unknown>, settings: SettingsRow, actor: string) {
  const name = str(b.name, 100)
  if (!name) throw new HttpError(400, 'Name is required')
  const amount = num(b.amount) ?? settings.default_amount
  const { data, error } = await db()
    .from('guests')
    .insert({ name, note: str(b.note, 200) || null, amount })
    .select('id')
    .single()
  if (error) throw error
  await db().from('guest_events').insert({ guest_id: data.id, action: 'added', actor })
  return data.id as string
}
