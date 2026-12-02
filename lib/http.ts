import 'server-only'
import { getSession, type Session } from './auth'

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Block cross-site form posts (CSRF) on state-changing requests. */
function assertSameOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD') return
  const origin = req.headers.get('origin')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!origin || !host || new URL(origin).host !== host) {
    throw new HttpError(403, 'Bad origin')
  }
}

type Role = 'public' | 'staff' | 'admin'

/** Wrap a route handler: checks origin + role, turns errors into JSON. */
export function handler<C>(
  role: Role,
  fn: (req: Request, session: Session | null, ctx: C) => Promise<Response>,
) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      assertSameOrigin(req)
      let session: Session | null = null
      if (role !== 'public') {
        session = await getSession()
        const ok = role === 'admin' ? session.isAdmin : session.isStaff
        if (!ok) throw new HttpError(401, 'Not logged in')
      }
      return await fn(req, session, ctx)
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status)
      console.error(e)
      return json({ error: 'Server error' }, 500)
    }
  }
}

export async function body<T = Record<string, unknown>>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T
  } catch {
    throw new HttpError(400, 'Invalid JSON')
  }
}

export function str(v: unknown, max = 200): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > 100000) throw new HttpError(400, 'Invalid amount')
  return Math.round(n * 100) / 100
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/

export function uuid(v: unknown): string {
  if (typeof v !== 'string' || !UUID_RE.test(v)) throw new HttpError(400, 'Invalid id')
  return v
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
