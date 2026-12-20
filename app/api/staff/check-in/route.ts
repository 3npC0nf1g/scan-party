import { db } from '@/lib/db'
import { body, handler, HttpError, json, num, str, uuid } from '@/lib/http'

const METHODS = ['qr', 'interac', 'cash', 'other']

export const POST = handler('staff', async (req, session) => {
  const b = await body(req)
  const method = str(b.method, 20)
  if (!METHODS.includes(method)) throw new HttpError(400, 'Invalid method')
  const guestId = uuid(b.guestId)
  const by = str(b.by, 40)
  const payments = session!.settings.payments_enabled

  // A QR code means the guest has paid. Any other proof needs the helper to
  // confirm payment first: an unpaid guest can't be checked in without it.
  const markPaid = payments && (method === 'qr' || b.markPaid === true)
  if (payments && !markPaid) {
    const { data: g, error: e0 } = await db().from('guests').select('paid').eq('id', guestId).maybeSingle()
    if (e0) throw e0
    if (g && !g.paid) throw new HttpError(409, 'Payment not confirmed')
  }

  const { data, error } = await db().rpc('check_in', {
    p_guest_id: guestId,
    p_token: null,
    p_by: by,
    p_method: method,
    p_note: str(b.note, 200) || null,
  })
  if (error) throw error

  // Only mark paid if this check-in actually won
  if (data?.result === 'ok' && markPaid && !data.paid) {
    const { error: e2 } = await db().rpc('set_paid', {
      p_guest_id: guestId, p_paid: true, p_amount: num(b.amount), p_by: by,
    })
    if (e2) throw e2
    data.paid = true
  }
  return json(data)
})
