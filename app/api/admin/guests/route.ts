import { addGuest } from '@/lib/guests'
import { body, handler, json } from '@/lib/http'

export const POST = handler('admin', async (req, session) => {
  const id = await addGuest(await body(req), session!.settings, 'Admin')
  return json({ ok: true, id })
})
