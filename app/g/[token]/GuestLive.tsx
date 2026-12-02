'use client'

import { useCallback, useEffect, useState } from 'react'
import { LiveBadge } from '@/components/LiveBadge'
import { api } from '@/lib/client'
import { formatTime } from '@/lib/format'
import { useLive } from '@/lib/live'
import type { GuestPublic } from '@/lib/types'

export function GuestLive({ token, initial, qrSvg }: { token: string; initial: GuestPublic; qrSvg: string }) {
  const [g, setG] = useState(initial)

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
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center p-8 text-center">
        <div className="text-6xl">🚫</div>
        <h1 className="mt-4 text-2xl font-bold">This invitation is no longer valid.</h1>
        <p className="mt-2 text-zinc-400">If you think this is a mistake, contact the host.</p>
      </main>
    )
  }

  const checkedIn = !!g.checked_in_at

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center px-5 py-6 text-center">
      <div className="flex w-full items-center justify-between">
        <span className="text-sm text-zinc-400">{g.party_date}</span>
        <LiveBadge status={status} />
      </div>
      <h1 className="mt-3 text-2xl font-bold text-violet-300">{g.party_name}</h1>
      <div className="mt-1 text-4xl font-extrabold break-words">{g.name}</div>
      {g.note && <div className="text-zinc-400">{g.note}</div>}

      {checkedIn ? (
        <div className="mt-8 w-full rounded-3xl bg-emerald-600 p-8 text-white">
          <div className="text-7xl">✅</div>
          <div className="mt-3 text-3xl font-extrabold">You&apos;re checked in!</div>
          <div className="mt-2 text-xl">at {formatTime(g.checked_in_at)} — enjoy the party!</div>
        </div>
      ) : (
        <>
          <div className="mt-6 text-xl font-semibold">Show this at the door</div>
          <div
            className="mt-3 w-full max-w-[340px] rounded-3xl bg-white p-3 [&>svg]:h-auto [&>svg]:w-full"
            aria-label="Your personal QR code"
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />
          <p className="mt-4 rounded-2xl bg-amber-500/15 px-4 py-3 text-amber-200">
            💡 Turn your screen brightness all the way up for faster scanning.
          </p>
        </>
      )}

      {g.guest_message && <p className="mt-6 whitespace-pre-line text-lg text-zinc-300">{g.guest_message}</p>}
      <p className="mt-auto pt-8 text-xs text-zinc-600">This link is personal — please don&apos;t share it.</p>
    </main>
  )
}
