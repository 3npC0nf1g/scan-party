import { db } from '@/lib/db'
import { handler, json } from '@/lib/http'

// New code + new realtime topic: every helper phone is logged out.
export const POST = handler('admin', async () => {
  const { data, error } = await db().rpc('reset_scanner_code')
  if (error) throw error
  return json({ ok: true, code: data })
})
