import { normalizeCode, safeEqual, setStaffCookie } from '@/lib/auth'
import { getSettings } from '@/lib/db'
import { body, handler, HttpError, json, sleep, str } from '@/lib/http'

export const POST = handler('public', async (req) => {
  const { code } = await body(req)
  const settings = await getSettings()
  if (!safeEqual(normalizeCode(str(code, 50)), settings.scanner_code)) {
    await sleep(800) // slow down guessing
    throw new HttpError(401, 'Wrong scanner code')
  }
  await setStaffCookie(settings.scanner_code)
  return json({ ok: true })
})
