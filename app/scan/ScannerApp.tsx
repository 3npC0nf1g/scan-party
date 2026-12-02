'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DoorList } from '@/components/DoorList'
import { LiveBadge, OfflineBanner } from '@/components/LiveBadge'
import { QrCamera } from '@/components/QrCamera'
import { ResultOverlay, type ScanResult } from '@/components/ResultOverlay'
import { Sheet } from '@/components/Sheet'
import { ApiError, api, getHelperName, setHelperName } from '@/lib/client'
import { feedback, unlockAudio } from '@/lib/feedback'
import { extractToken } from '@/lib/format'
import { useLive } from '@/lib/live'
import { OFFLINE_RESULT, toScanResult } from '@/lib/results'
import type { CheckInResult, StaffState } from '@/lib/types'

const RESULT_MS = 2000
const SAME_CODE_COOLDOWN_MS = 5000

export function ScannerApp() {
  const [state, setState] = useState<StaffState | null>(null)
  const [tab, setTab] = useState<'scan' | 'list'>('scan')
  const [cameraOn, setCameraOn] = useState(false)
  const [name, setName] = useState('')
  const [editingName, setEditingName] = useState(false)
  const [result, setResult] = useState<ScanResult | null>(null)

  useEffect(() => {
    const n = getHelperName()
    setName(n)
    if (!n) setEditingName(true)
  }, [])

  const refetch = useCallback(async () => {
    try {
      setState(await api<StaffState>('/api/staff/state'))
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) window.location.reload() // code was reset
      throw e
    }
  }, [])

  useEffect(() => {
    refetch().catch(() => {})
  }, [refetch])

  const status = useLive(state?.topic ?? null, refetch, () => window.location.reload())

  // ---- result overlay timing ----
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showResult = useCallback((r: ScanResult) => {
    setResult(r)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setResult(null), r.kind === 'offline' ? 3000 : RESULT_MS)
  }, [])
  const dismiss = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    setResult(null)
  }

  // ---- scanning ----
  const busy = useRef(false)
  const showing = useRef(false)
  useEffect(() => {
    showing.current = !!result
  }, [result])
  const recent = useRef(new Map<string, number>())

  const handleScan = useCallback(
    async (text: string) => {
      if (busy.current || showing.current) return
      const key = text.trim()
      const last = recent.current.get(key)
      if (last && Date.now() - last < SAME_CODE_COOLDOWN_MS) return // same guest still in frame
      busy.current = true
      try {
        const token = extractToken(key)
        let r: ScanResult
        if (!token) {
          r = { kind: 'bad', title: 'Not on the list', detail: 'This is not a party QR code' }
          feedback('bad')
        } else {
          try {
            const res = await api<CheckInResult>('/api/staff/scan', { body: { token, by: getHelperName() } })
            const g = state?.guests.find((x) => x.id === res.id)
            r = toScanResult(res, !!state?.settings.payments_enabled, g?.amount)
            feedback(res.result === 'ok' ? 'ok' : res.result === 'already' ? 'already' : 'bad')
            if (res.result === 'ok') refetch().catch(() => {})
          } catch (e) {
            r = e instanceof ApiError && e.offline ? OFFLINE_RESULT : { kind: 'bad', title: 'Error', detail: String((e as Error).message) }
            feedback('bad')
            if (e instanceof ApiError && e.status === 401) window.location.reload()
          }
        }
        // on network failure allow an immediate retry; otherwise ignore this code for a moment
        if (r.kind !== 'offline') recent.current.set(key, Date.now() + RESULT_MS)
        showResult(r)
      } finally {
        busy.current = false
      }
    },
    [state, refetch, showResult],
  )

  const arrived = state?.guests.filter((g) => g.checked_in_at).length ?? 0
  const total = state?.guests.length ?? 0

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <OfflineBanner status={status} />
      <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
        <div className="min-w-0">
          <div className="truncate text-sm text-zinc-400">{state?.settings.party_name ?? 'Loading…'}</div>
          <div className="text-2xl font-extrabold tabular-nums">
            {arrived} <span className="text-zinc-500">/ {total} arrived</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <LiveBadge status={status} />
          <button onClick={() => setEditingName(true)} className="text-sm text-violet-300 underline-offset-2 hover:underline">
            👤 {name || 'Set your name'}
          </button>
        </div>
      </header>

      <nav className="mx-4 mb-3 grid grid-cols-2 rounded-2xl bg-zinc-900 p-1">
        {(['scan', 'list'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl py-3 text-lg font-bold ${tab === t ? 'bg-violet-600 text-white' : 'text-zinc-400'}`}
          >
            {t === 'scan' ? '📷 Scan' : '📋 Door list'}
          </button>
        ))}
      </nav>

      <main className="flex-1 px-4 pb-8">
        {tab === 'scan' ? (
          cameraOn ? (
            <>
              <QrCamera onScan={handleScan} />
              <p className="mt-3 text-center text-zinc-400">Point at a guest&apos;s QR code. Scanning is continuous.</p>
            </>
          ) : (
            <button
              onClick={() => {
                unlockAudio() // iOS needs a tap before sounds can play
                setCameraOn(true)
              }}
              className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-violet-500/50 bg-violet-500/10 text-2xl font-bold"
            >
              <span className="text-6xl">📷</span>
              Start scanning
              <span className="text-base font-normal text-zinc-400">Allow camera access when asked</span>
            </button>
          )
        ) : state ? (
          <DoorList
            guests={state.guests}
            paymentsEnabled={state.settings.payments_enabled}
            helperName={name}
            onChanged={() => refetch().catch(() => {})}
            onResult={showResult}
          />
        ) : (
          <p className="py-10 text-center text-zinc-400">Loading guest list…</p>
        )}
        {state?.isAdmin && (
          <a href="/admin" className="mt-6 block text-center text-sm text-zinc-500 underline">
            ← Admin page
          </a>
        )}
        <LogoutLink />
      </main>

      <ResultOverlay result={result} onDismiss={dismiss} />
      <NameSheet
        open={editingName}
        initial={name}
        onSave={(n) => {
          setHelperName(n)
          setName(n)
          setEditingName(false)
          unlockAudio()
        }}
        onClose={() => name && setEditingName(false)}
      />
    </div>
  )
}

function NameSheet({
  open, initial, onSave, onClose,
}: {
  open: boolean
  initial: string
  onSave: (n: string) => void
  onClose: () => void
}) {
  const [v, setV] = useState(initial)
  useEffect(() => setV(initial), [initial, open])
  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="text-2xl font-bold">What&apos;s your name?</h2>
      <p className="mt-1 text-zinc-400">Saved on this phone. Check-ins will show who did them.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (v.trim()) onSave(v)
        }}
      >
        <input
          autoFocus
          value={v}
          onChange={(e) => setV(e.target.value)}
          maxLength={40}
          placeholder="e.g. Alex"
          className="mt-4 w-full rounded-2xl border border-white/10 bg-zinc-800 px-4 py-4 text-xl outline-none focus:border-violet-400"
        />
        <button
          disabled={!v.trim()}
          className="mt-4 w-full rounded-2xl bg-violet-600 py-4 text-lg font-bold disabled:opacity-50"
        >
          Save
        </button>
      </form>
    </Sheet>
  )
}

function LogoutLink() {
  return (
    <button
      onClick={async () => {
        if (!confirm('Log out of the scanner on this phone?')) return
        await api('/api/auth/logout', { body: {} }).catch(() => {})
        window.location.reload()
      }}
      className="mt-4 block w-full text-center text-sm text-zinc-600 underline"
    >
      Log out
    </button>
  )
}
