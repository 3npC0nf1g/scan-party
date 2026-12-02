import { db } from '@/lib/db'
import { body, handler, json, str, TOKEN_RE } from '@/lib/http'

export const POST = handler('staff', async (req) => {
  const b = await body(req)
  const token = str(b.token, 64)
  if (!TOKEN_RE.test(token)) return json({ result: 'not_found' })
  const { data, error } = await db().rpc('check_in', {
    p_guest_id: null,
    p_token: token,
    p_by: str(b.by, 40),
    p_method: 'qr',
    p_note: null,
  })
  if (error) throw error
  return json(data)
})
