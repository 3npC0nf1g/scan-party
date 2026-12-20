'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AddGuest } from '@/components/AddGuest'
import { DoorList } from '@/components/DoorList'
import { LiveBadge, OfflineBanner } from '@/components/LiveBadge'
import { QrCamera } from '@/components/QrCamera'
import { ResultOverlay, type ScanResult } from '@/components/ResultOverlay'
import { Sheet } from '@/components/Sheet'
import { ApiError, api, getHelperName, setHelperName } from '@/lib/client'
import { feedback, unlockAudio } from '@/lib/feedback'
import { extractToken } from '@/lib/format'
import { useLive } from '@/lib/live'
import { errorText } from '@/lib/i18n'
import { offlineResult, toScanResult } from '@/lib/results'
import { PrefSwitches, useLang, useT } from '@/components/I18n'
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
  const t = useT()
  const lang = useLang()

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
          r = { kind: 'bad', title: t.results.notOnList, detail: t.results.notPartyQr }
          feedback('bad')
        } else {
          try {
            const res = await api<CheckInResult>('/api/staff/scan', { body: { token, by: getHelperName() } })
            r = toScanResult(res, t, lang)
            feedback(res.result === 'ok' ? 'ok' : res.result === 'already' ? 'already' : 'bad')
            if (res.result === 'ok') refetch().catch(() => {})
          } catch (e) {
            r =
              e instanceof ApiError && e.offline
                ? offlineResult(t)
                : { kind: 'bad', title: t.results.error, detail: errorText(t, String((e as Error).message)) }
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
    [state, refetch, showResult, t, lang],
  )

  const arrived = state?.guests.filter((g) => g.checked_in_at).length ?? 0
  const total = state?.guests.length ?? 0

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <OfflineBanner status={status} />
      <header className="px-5 pt-5">
        <div className="flex items-center justify-between gap-3">
          <LiveBadge status={status} />
          <div className="flex items-center gap-4">
            <button onClick={() => setEditingName(true)} className="font-mono text-xs text-muted">
              {name ? t.scanner.you(name) : t.scanner.setName}
            </button>
            <PrefSwitches />
          </div>
        </div>
        <h1 className="mt-3 truncate font-serif text-4xl leading-tight">{state?.settings.party_name ?? ' '}</h1>
        <div className="mt-1 font-mono text-sm text-muted">
          <span className="text-ink">{arrived}</span> {t.scanner.arrivedOf(total)}
        </div>
      </header>

      <nav className="mx-5 mt-5 mb-4 flex gap-6 border-b border-line">
        {(['scan', 'list'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`-mb-px pb-2 ${tab === k ? 'border-b border-ink text-ink' : 'text-muted'}`}
          >
            {k === 'scan' ? t.scanner.tabScan : t.scanner.tabList}
          </button>
        ))}
      </nav>

      <main className="flex-1 px-5 pb-8">
        {tab === 'scan' ? (
          cameraOn ? (
            <>
              <QrCamera onScan={handleScan} />
              <p className="mt-3 text-sm text-muted">{t.scanner.pointAt}</p>
            </>
          ) : (
            <button
              onClick={() => {
                unlockAudio() // iOS needs a tap before sounds can play
                setCameraOn(true)
              }}
              className="flex aspect-[3/4] w-full flex-col items-start justify-end gap-1 rounded-md border border-line p-6 text-left"
            >
              <span className="font-serif text-4xl">{t.scanner.start}</span>
              <span className="text-sm text-muted">{t.scanner.allowCamera}</span>
            </button>
          )
        ) : state ? (
          <>
            <AddGuest
              collapsible
              helperName={name}
              paymentsEnabled={state.settings.payments_enabled}
              defaultAmount={state.settings.default_amount}
              onAdded={() => refetch().catch(() => {})}
            />
            <DoorList
              guests={state.guests}
              paymentsEnabled={state.settings.payments_enabled}
              helperName={name}
              onChanged={() => refetch().catch(() => {})}
              onResult={showResult}
            />
          </>
        ) : (
          <p className="py-12 text-center text-muted">{t.scanner.loadingList}</p>
        )}
        <div className="mt-10 flex justify-center gap-6 text-sm text-muted">
          {state?.isAdmin && (
            <a href="/admin" className="underline underline-offset-4">
              {t.scanner.admin}
            </a>
          )}
          <LogoutLink />
        </div>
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
  const t = useT()
  useEffect(() => setV(initial), [initial, open])
  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="font-serif text-4xl">{t.scanner.yourName}</h2>
      <p className="mt-2 text-muted">{t.scanner.nameHint}</p>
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
          placeholder="Alex"
          className="field mt-5 text-xl"
        />
        <button disabled={!v.trim()} className="btn mt-6 w-full">
          {t.common.save}
        </button>
      </form>
    </Sheet>
  )
}

function LogoutLink() {
  const t = useT()
  return (
    <button
      onClick={async () => {
        if (!confirm(t.scanner.logoutConfirm)) return
        await api('/api/auth/logout', { body: {} }).catch(() => {})
        window.location.reload()
      }}
      className="underline underline-offset-4"
    >
      {t.common.logOut}
    </button>
  )
}
