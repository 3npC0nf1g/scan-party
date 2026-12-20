import { db } from '@/lib/db'
import { body, handler, json, str, TOKEN_RE } from '@/lib/http'

export const POST = handler('staff', async (req, session) => {
  const b = await body(req)
  const token = str(b.token, 64)
  if (!TOKEN_RE.test(token)) return json({ result: 'not_found' })
  const by = str(b.by, 40)
  const { data, error } = await db().rpc('check_in', {
    p_guest_id: null,
    p_token: token,
    p_by: by,
    p_method: 'qr',
    p_note: null,
  })
  if (error) throw error

  // Having the QR code means the guest has paid: record it on a successful check-in.
  if (session!.settings.payments_enabled && data?.result === 'ok' && !data.paid) {
    const { error: e2 } = await db().rpc('set_paid', { p_guest_id: data.id, p_paid: true, p_amount: null, p_by: by })
    if (e2) throw e2
    data.paid = true
  }
  return json(data)
})
