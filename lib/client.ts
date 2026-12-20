'use client'

export class ApiError extends Error {
  constructor(public status: number, message: string, public offline = false) {
    super(message)
  }
}

/** fetch JSON from our API. Network failures throw ApiError with offline=true. */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10000)
  try {
    res = await fetch(path, {
      method: init?.method ?? (init?.body !== undefined ? 'POST' : 'GET'),
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: ctrl.signal,
    })
  } catch {
    throw new ApiError(0, 'No connection', true)
  } finally {
    clearTimeout(timer)
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `Error ${res.status}`)
  return data as T
}

const NAME_KEY = 'scanparty:helperName'
export const getHelperName = () => (typeof window === 'undefined' ? '' : localStorage.getItem(NAME_KEY) ?? '')
export const setHelperName = (n: string) => localStorage.setItem(NAME_KEY, n.trim().slice(0, 40))

export async function copyText(text: string, promptLabel = 'Copy this link:'): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    window.prompt(promptLabel, text)
    return false
  }
}
