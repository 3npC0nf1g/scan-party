export function formatTime(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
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

export function money(n: number | null | undefined): string {
  if (n === null || n === undefined) return ''
  return `$${n.toFixed(2).replace(/\.00$/, '')}`
}
