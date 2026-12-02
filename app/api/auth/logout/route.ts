import { clearCookies } from '@/lib/auth'
import { handler, json } from '@/lib/http'

export const POST = handler('public', async () => {
  await clearCookies()
  return json({ ok: true })
})
