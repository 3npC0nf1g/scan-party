import 'server-only'
import { cookies, headers } from 'next/headers'
import { DICTS, LANG_COOKIE, THEME_COOKIE, pickLang, pickTheme, type Dict, type Lang, type Theme } from './i18n'

export async function getLang(): Promise<Lang> {
  const [c, h] = await Promise.all([cookies(), headers()])
  return pickLang(c.get(LANG_COOKIE)?.value, h.get('accept-language'))
}

export async function getTheme(): Promise<Theme> {
  return pickTheme((await cookies()).get(THEME_COOKIE)?.value)
}

export async function getDict(): Promise<Dict> {
  return DICTS[await getLang()]
}
