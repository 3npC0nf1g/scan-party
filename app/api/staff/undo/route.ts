import { db } from '@/lib/db'
import { body, handler, json, str, uuid } from '@/lib/http'

export const POST = handler('staff', async (req) => {
  const b = await body(req)
  const { data, error } = await db().rpc('undo_check_in', { p_guest_id: uuid(b.guestId), p_by: str(b.by, 40) })
  if (error) throw error
  return json(data)
})
