import { db } from '@/lib/db'
import { body, handler, HttpError, json, num, str, uuid } from '@/lib/http'

const METHODS = ['qr', 'guest_page', 'interac', 'other']

export const POST = handler('staff', async (req) => {
  const b = await body(req)
  const method = str(b.method, 20)
  if (!METHODS.includes(method)) throw new HttpError(400, 'Invalid method')
  const guestId = uuid(b.guestId)
  const by = str(b.by, 40)

  const { data, error } = await db().rpc('check_in', {
    p_guest_id: guestId,
    p_token: null,
    p_by: by,
    p_method: method,
    p_note: str(b.note, 200) || null,
  })
  if (error) throw error

  // "Mark paid and check in": only mark paid if this check-in actually won
  if (data?.result === 'ok' && b.markPaid === true) {
    const { error: e2 } = await db().rpc('set_paid', {
      p_guest_id: guestId, p_paid: true, p_amount: num(b.amount), p_by: by,
    })
    if (e2) throw e2
    data.paid = true
  }
  return json(data)
})
