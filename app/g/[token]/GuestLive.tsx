'use client'

import { useCallback, useEffect, useState } from 'react'
import { PrefSwitches, useLang, useT } from '@/components/I18n'
import { LiveBadge } from '@/components/LiveBadge'
import { api } from '@/lib/client'
import { formatTime } from '@/lib/format'
import { useLive } from '@/lib/live'
import type { GuestPublic } from '@/lib/types'

export function GuestLive({ token, initial, qrSvg }: { token: string; initial: GuestPublic; qrSvg: string }) {
  const [g, setG] = useState(initial)
  const t = useT()
  const lang = useLang()
  // The server doesn't know this phone's timezone, so show the time only once in the browser.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const refetch = useCallback(async () => {
    setG(await api<GuestPublic>(`/api/guest/${encodeURIComponent(token)}`))
  }, [token])

  const status = useLive(initial.found ? `guest:${token}` : null, refetch)

  // Keep the screen awake while showing the QR (where supported)
  useEffect(() => {
    if (!g.found || g.checked_in_at) return
    let lock: WakeLockSentinel | null = null
    const acquire = () => navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    acquire()
    const onVis = () => document.visibilityState === 'visible' && acquire()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      lock?.release().catch(() => {})
    }
  }, [g.found, g.checked_in_at])

  if (!g.found) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <div className="flex items-center justify-between">
          <div className="label">{g.party_name}</div>
          <PrefSwitches />
        </div>
        <h1 className="mt-2 font-serif text-4xl leading-tight">{t.guest.invalidTitle}</h1>
        <p className="mt-3 text-muted">{t.guest.invalidHint}</p>
      </main>
    )
  }

  const checkedIn = !!g.checked_in_at

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 py-6">
      <div className="flex items-center justify-between font-mono text-xs text-muted">
        <span>{g.party_date}</span>
        <div className="flex items-center gap-4">
          <LiveBadge status={status} />
          <PrefSwitches />
        </div>
      </div>

      <h1 className="mt-8 font-serif text-6xl leading-[0.95] break-words">{g.party_name}</h1>

      <div className="mt-8 border-t border-line pt-3">
        <div className="label">{t.guest.label}</div>
        <div className="mt-1 text-2xl break-words">{g.name}</div>
        {g.note && <div className="text-muted">{g.note}</div>}
      </div>

      {checkedIn ? (
        <div className="mt-8 rounded-md bg-ok p-6 text-white">
          <div className="font-serif text-7xl leading-none">✓</div>
          <div className="mt-4 text-2xl font-medium">{t.guest.youreIn}</div>
          <div className="mt-1 min-h-[1lh] opacity-90">
            {mounted && t.guest.checkedInAt(formatTime(g.checked_in_at, lang))}
          </div>
        </div>
      ) : (
        <div className="mt-8">
          <div
            className="mx-auto w-full max-w-[340px] rounded-md bg-white p-2 [&>svg]:h-auto [&>svg]:w-full"
            aria-label={t.guest.qrAria}
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <p className="mt-4 text-center text-sm text-muted">
            {t.guest.showAtDoor}
          </p>
        </div>
      )}

      {g.guest_message && (
        <p className="mt-8 border-t border-line pt-4 whitespace-pre-line leading-relaxed">{g.guest_message}</p>
      )}
      <p className="mt-auto pt-10 font-mono text-[11px] text-faint">{t.guest.personal}</p>
    </main>
  )
}
