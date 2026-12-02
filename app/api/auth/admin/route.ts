import { checkAdminPassword, setAdminCookie } from '@/lib/auth'
import { body, handler, HttpError, json, sleep, str } from '@/lib/http'

export const POST = handler('public', async (req) => {
  const { password } = await body(req)
  if (!checkAdminPassword(str(password, 500))) {
    await sleep(800) // slow down guessing
    throw new HttpError(401, 'Wrong password')
  }
  await setAdminCookie()
  return json({ ok: true })
})
