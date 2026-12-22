import { LOCALES, type Lang } from './i18n'

export function formatTime(iso: string | null | undefined, lang: Lang = 'en'): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString(LOCALES[lang], { hour: 'numeric', minute: '2-digit' })
}

/** Calendar day in the device's own timezone, e.g. "Monday, December 21, 2026". */
export function formatDay(iso: string, lang: Lang = 'en'): string {
  return new Date(iso).toLocaleDateString(LOCALES[lang], {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })
}

/** Accent- and case-insensitive search key: "Béatrice Côté" -> "beatrice cote" */
export function searchKey(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** QR may contain the raw token or the full guest URL. Returns the token or null. */
export function extractToken(text: string): string | null {
  const t = text.trim()
  const fromUrl = t.match(/\/g\/([A-Za-z0-9_-]{20,64})(?:[/?#]|$)/)
  if (fromUrl) return fromUrl[1]
  if (/^[A-Za-z0-9_-]{20,64}$/.test(t)) return t
  return null
}

/** $20 / $20.50 in English, 20 $ / 20,50 $ in French. */
export function money(n: number | null | undefined, lang: Lang = 'en'): string {
  if (n === null || n === undefined) return ''
  const s = n.toFixed(2).replace(/\.00$/, '')
  return lang === 'fr' ? `${s.replace('.', ',')}\u00a0$` : `$${s}`
}
