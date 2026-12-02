import 'server-only'
import { createHmac, createHash, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { getSettings, type SettingsRow } from './db'

const ADMIN_COOKIE = 'sp_admin'
const STAFF_COOKIE = 'sp_staff'
const MAX_AGE = 60 * 60 * 24 * 30 // 30 days

function secret(): string {
  const s = process.env.SESSION_SECRET
  if (!s || s.length < 16) throw new Error('SESSION_SECRET env var missing or too short')
  return s
}

function sign(value: string): string {
  return createHmac('sha256', secret()).update(value).digest('base64url')
}

/** Constant-time string compare (hash first so lengths always match). */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb)
}

export function normalizeCode(code: string): string {
  return code.replace(/\s|-/g, '').toUpperCase()
}

export function checkAdminPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD
  if (!expected) throw new Error('ADMIN_PASSWORD env var is not set')
  return safeEqual(password, expected)
}

const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: MAX_AGE,
}

export async function setAdminCookie() {
  const exp = Date.now() + MAX_AGE * 1000
  // Bound to the admin password: changing ADMIN_PASSWORD logs out all admin sessions.
  const value = `${exp}.${sign(`admin:${exp}:${process.env.ADMIN_PASSWORD}`)}`
  ;(await cookies()).set(ADMIN_COOKIE, value, cookieOpts)
}

/** Staff cookie is bound to the current scanner code: resetting the code revokes it. */
export async function setStaffCookie(scannerCode: string) {
  const exp = Date.now() + MAX_AGE * 1000
  const value = `${exp}.${sign(`staff:${exp}:${scannerCode}`)}`
  ;(await cookies()).set(STAFF_COOKIE, value, cookieOpts)
}

export async function clearCookies() {
  const c = await cookies()
  c.delete(ADMIN_COOKIE)
  c.delete(STAFF_COOKIE)
}

function verify(raw: string | undefined, payload: (exp: string) => string): boolean {
  if (!raw) return false
  const [exp, sig] = raw.split('.')
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false
  return safeEqual(sig, sign(payload(exp)))
}

export interface Session {
  isAdmin: boolean
  isStaff: boolean // admins are also staff
  settings: SettingsRow
}

export async function getSession(): Promise<Session> {
  const c = await cookies()
  const settings = await getSettings()
  const isAdmin = verify(c.get(ADMIN_COOKIE)?.value, (exp) => `admin:${exp}:${process.env.ADMIN_PASSWORD}`)
  const isStaff =
    isAdmin || verify(c.get(STAFF_COOKIE)?.value, (exp) => `staff:${exp}:${settings.scanner_code}`)
  return { isAdmin, isStaff, settings }
}
