import { addGuest } from '@/lib/guests'
import { body, handler, json, str } from '@/lib/http'

// Helpers can add guests (e.g. walk-ins at the door) but not remove them,
// and they never get the new guest's link: only the id comes back.
export const POST = handler('staff', async (req, session) => {
  const b = await body(req)
  const id = await addGuest(b, session!.settings, str(b.by, 40) || 'Helper')
  return json({ ok: true, id })
})
