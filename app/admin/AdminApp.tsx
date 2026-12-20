'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DoorList } from '@/components/DoorList'
import { LiveBadge, OfflineBanner } from '@/components/LiveBadge'
import { ResultOverlay, type ScanResult } from '@/components/ResultOverlay'
import { ConfirmSheet } from '@/components/Sheet'
import { ApiError, api, copyText, getHelperName } from '@/lib/client'
import { formatTime, money } from '@/lib/format'
import { useLive } from '@/lib/live'
import { PrefSwitches, useLang, useT } from '@/components/I18n'
import { errorText } from '@/lib/i18n'
import type { AdminGuest, AdminState, CheckInMethod } from '@/lib/types'

type Tab = 'guests' | 'event' | 'access' | 'activity'

export function AdminApp() {
  const [state, setState] = useState<AdminState | null>(null)
  const [tab, setTab] = useState<Tab>('guests')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [toast, setToast] = useState('')
  const [removeFor, setRemoveFor] = useState<AdminGuest | null>(null)
  const [busy, setBusy] = useState(false)
  const t = useT()

  const refetch = useCallback(async () => {
    try {
      setState(await api<AdminState>('/api/admin/state'))
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) window.location.reload()
      throw e
    }
  }, [])
  useEffect(() => {
    refetch().catch(() => {})
  }, [refetch])
  const status = useLive(state?.topic ?? null, refetch)

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const say = (msg: string) => {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2500)
  }
  const resultTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const showResult = (r: ScanResult) => {
    setResult(r)
    if (resultTimer.current) clearTimeout(resultTimer.current)
    resultTimer.current = setTimeout(() => setResult(null), 2000)
  }

  const linkFor = (g: AdminGuest) => `${window.location.origin}/g/${g.token}`

  async function share(g: AdminGuest) {
    const url = linkFor(g)
    if (navigator.share) {
      try {
        await navigator.share({ title: state?.settings.party_name, text: t.admin.shareText(g.name), url })
        return
      } catch {
        /* cancelled → fall through to copy */
      }
    }
    if (await copyText(url, t.common.copyPrompt)) say(t.admin.linkCopied(g.name))
  }

  async function remove(g: AdminGuest) {
    setBusy(true)
    try {
      await api(`/api/admin/guests/${g.id}`, { method: 'DELETE' })
      setRemoveFor(null)
      say(t.admin.removed(g.name))
      await refetch()
    } catch (e) {
      say(errorText(t, (e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  if (!state) {
    return <main className="flex min-h-dvh items-center justify-center text-muted">{t.common.loading}</main>
  }

  const arrived = state.guests.filter((g) => g.checked_in_at).length
  const paidCount = state.guests.filter((g) => g.paid).length

  return (
    <div className="mx-auto min-h-dvh max-w-2xl">
      <OfflineBanner status={status} />
      <header className="px-5 pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="label">{t.admin.label}</span>
            <LiveBadge status={status} />
          </div>
          <div className="flex items-center gap-4">
            <PrefSwitches />
            <a href="/scan" className="btn btn-sm">
              {t.admin.openScanner}
            </a>
          </div>
        </div>
        <PartyName
          name={state.settings.party_name}
          onSaved={(n) => {
            say(t.admin.renamed)
            setState({ ...state, settings: { ...state.settings, party_name: n } })
            refetch().catch(() => {})
          }}
        />
        <div className="mt-1 flex gap-4 font-mono text-sm text-muted">
          <span>
            <span className="text-ink">{arrived}</span> {t.admin.arrivedOf(state.guests.length)}
          </span>
          {state.settings.payments_enabled && (
            <span>
              <span className="text-ink">{paidCount}</span> {t.admin.paid}
            </span>
          )}
        </div>
      </header>

      <nav className="sticky top-0 z-20 mx-5 mt-5 mb-5 flex gap-6 border-b border-line bg-paper">
        {(['guests', 'event', 'access', 'activity'] as Tab[]).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`-mb-px pt-2 pb-2 ${tab === k ? 'border-b border-ink text-ink' : 'text-muted'}`}
          >
            {t.admin.tabs[k]}
          </button>
        ))}
      </nav>

      <main className="px-5 pb-16">
        {tab === 'guests' && (
          <>
            <AddGuest
              paymentsEnabled={state.settings.payments_enabled}
              defaultAmount={state.settings.default_amount}
              onAdded={(n) => {
                say(t.admin.added(n))
                refetch().catch(() => {})
              }}
            />
            <div className="mb-2 flex justify-end">
              <a href="/api/admin/export" className="text-sm text-muted underline underline-offset-4">
                {t.admin.exportCsv}
              </a>
            </div>
            <DoorList
              guests={state.guests}
              paymentsEnabled={state.settings.payments_enabled}
              helperName={getHelperName() || 'Admin'}
              onChanged={() => refetch().catch(() => {})}
              onResult={showResult}
              renderExtra={(g) => (
                <>
                  <button onClick={() => share(g)} className="text-muted underline underline-offset-4">
                    {t.admin.copyLink}
                  </button>
                  <a href={`/g/${g.token}`} target="_blank" className="text-muted underline underline-offset-4">
                    {t.admin.viewInvite}
                  </a>
                  <button onClick={() => setRemoveFor(g)} className="ml-auto text-bad">
                    {t.admin.remove}
                  </button>
                </>
              )}
            />
          </>
        )}

        {tab === 'event' && (
          <EventSettings
            state={state}
            onSaved={() => {
              say(t.common.saved)
              refetch().catch(() => {})
            }}
          />
        )}
        {tab === 'access' && <Access state={state} say={say} onChanged={() => refetch().catch(() => {})} />}
        {tab === 'activity' && <Activity state={state} />}

        <button
          onClick={async () => {
            await api('/api/auth/logout', { body: {} }).catch(() => {})
            window.location.reload()
          }}
          className="mx-auto mt-12 block text-sm text-muted underline underline-offset-4"
        >
          {t.common.logOut}
        </button>
      </main>

      <ConfirmSheet
        open={!!removeFor}
        title={t.admin.removeTitle(removeFor?.name ?? '')}
        message={t.admin.removeMsg}
        confirmLabel={t.admin.removeConfirm}
        danger
        busy={busy}
        onConfirm={() => removeFor && remove(removeFor)}
        onClose={() => setRemoveFor(null)}
      />
      <ResultOverlay result={result} onDismiss={() => setResult(null)} />
      {toast && (
        <div className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-md bg-ink px-4 py-2.5 text-sm text-paper">
          {toast}
        </div>
      )}
    </div>
  )
}

/** The party name is the title of the whole app. Tap it to rename. */
function PartyName({ name, onSaved }: { name: string; onSaved: (n: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [v, setV] = useState(name)
  const [busy, setBusy] = useState(false)
  const t = useT()
  useEffect(() => setV(name), [name])

  async function save() {
    const next = v.trim()
    if (!next || next === name) return setEditing(false)
    setBusy(true)
    try {
      await api('/api/admin/settings', { method: 'PATCH', body: { party_name: next } })
      onSaved(next)
      setEditing(false)
    } catch {
      setV(name) // keep the old name if saving failed
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  if (editing) {
    return (
      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <input
          autoFocus
          value={v}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setV(name)
              setEditing(false)
            }
          }}
          maxLength={100}
          disabled={busy}
          className="field font-serif text-5xl leading-tight"
          aria-label={t.admin.partyName}
        />
      </form>
    )
  }

  return (
    <button onClick={() => setEditing(true)} className="group mt-3 block text-left" title={t.admin.renameTitle}>
      <h1 className="font-serif text-5xl leading-[1.05] break-words">{name}</h1>
      <span className="text-xs text-faint group-hover:text-muted">{t.admin.tapToRename}</span>
    </button>
  )
}

function AddGuest({
  paymentsEnabled, defaultAmount, onAdded,
}: {
  paymentsEnabled: boolean
  defaultAmount: number | null
  onAdded: (name: string) => void
}) {
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = useT()
  const nameRef = useRef<HTMLInputElement>(null)

  return (
    <form
      className="mb-8"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        setBusy(true)
        setError('')
        try {
          await api('/api/admin/guests', { body: { name, note, amount: amount || null } })
          onAdded(name.trim())
          setName('')
          setNote('')
          setAmount('')
          nameRef.current?.focus()
        } catch (e) {
          setError(errorText(t, (e as Error).message))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="label">{t.admin.addGuest}</div>
      <input
        ref={nameRef}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={t.admin.name}
        maxLength={100}
        className="field text-lg"
      />
      <div className="flex gap-4">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t.admin.notePlaceholder}
          maxLength={200}
          className="field"
        />
        {paymentsEnabled && (
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder={defaultAmount ? `$${defaultAmount}` : '$'}
            className="field w-24 font-mono"
          />
        )}
      </div>
      {error && <p className="mt-2 text-sm text-bad">{error}</p>}
      <button disabled={busy || !name.trim()} className="btn mt-4 w-full">
        {busy ? t.admin.adding : t.admin.addButton}
      </button>
    </form>
  )
}

function EventSettings({ state, onSaved }: { state: AdminState; onSaved: () => void }) {
  const s = state.settings
  const [f, setF] = useState({
    party_name: s.party_name,
    party_date: s.party_date,
    guest_message: s.guest_message,
    payments_enabled: s.payments_enabled,
    default_amount: s.default_amount?.toString() ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = useT()

  return (
    <form
      className="grid gap-6"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          await api('/api/admin/settings', {
            method: 'PATCH',
            body: { ...f, default_amount: f.default_amount || null },
          })
          onSaved()
        } catch (e) {
          setError(errorText(t, (e as Error).message))
        } finally {
          setBusy(false)
        }
      }}
    >
      <label className="block">
        <span className="label">{t.admin.partyName}</span>
        <input
          value={f.party_name}
          onChange={(e) => setF({ ...f, party_name: e.target.value })}
          maxLength={100}
          className="field font-serif text-3xl"
        />
        <span className="mt-1 block text-xs text-faint">{t.admin.partyNameHint}</span>
      </label>
      <label className="block">
        <span className="label">{t.admin.dateTime}</span>
        <input
          value={f.party_date}
          onChange={(e) => setF({ ...f, party_date: e.target.value })}
          placeholder={t.admin.datePlaceholder}
          maxLength={100}
          className="field"
        />
      </label>
      <label className="block">
        <span className="label">{t.admin.message}</span>
        <textarea
          value={f.guest_message}
          onChange={(e) => setF({ ...f, guest_message: e.target.value })}
          rows={3}
          maxLength={500}
          placeholder={t.admin.messagePlaceholder}
          className="field"
        />
      </label>
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={f.payments_enabled}
          onChange={(e) => setF({ ...f, payments_enabled: e.target.checked })}
          className="mt-1 h-4 w-4 accent-[var(--color-ink)]"
        />
        <span>
          {t.admin.trackPayments}
          <span className="block text-sm text-muted">{t.admin.trackHint}</span>
        </span>
      </label>
      {f.payments_enabled && (
        <label className="block">
          <span className="label">{t.admin.defaultAmount}</span>
          <input
            value={f.default_amount}
            onChange={(e) => setF({ ...f, default_amount: e.target.value })}
            inputMode="decimal"
            placeholder="20"
            className="field font-mono"
          />
        </label>
      )}
      {error && <p className="text-sm text-bad">{error}</p>}
      <button disabled={busy} className="btn w-full">
        {busy ? t.common.saving : t.common.save}
      </button>
    </form>
  )
}

function Access({ state, say, onChanged }: { state: AdminState; say: (m: string) => void; onChanged: () => void }) {
  const [confirmReset, setConfirmReset] = useState(false)
  const [busy, setBusy] = useState(false)
  const t = useT()
  const code = state.settings.scanner_code
  const pretty = `${code.slice(0, 4)}-${code.slice(4)}`
  const host = typeof window !== 'undefined' ? window.location.host : ''
  const link = `${typeof window !== 'undefined' ? window.location.origin : ''}/scan#code=${code}`

  return (
    <div>
      <div className="label">{t.admin.codeLabel}</div>
      <div className="mt-2 font-mono text-5xl tracking-wider">{pretty}</div>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        {t.admin.accessHelp[0]}
        <span className="font-mono text-ink">{host}/scan</span>
        {t.admin.accessHelp[1]}
      </p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        <button
          onClick={async () => (await copyText(link, t.common.copyPrompt)) && say(t.admin.scannerLinkCopied)}
          className="btn"
        >
          {t.admin.copyScannerLink}
        </button>
        <button onClick={() => setConfirmReset(true)} className="btn btn-ghost text-bad">
          {t.admin.resetCode}
        </button>
      </div>
      <p className="mt-10 border-t border-line pt-4 text-sm leading-relaxed text-muted">
        {t.admin.passwordHelp[0]}
        <span className="font-mono text-ink">ADMIN_PASSWORD</span>
        {t.admin.passwordHelp[1]}
      </p>
      <ConfirmSheet
        open={confirmReset}
        title={t.admin.resetTitle}
        message={t.admin.resetMsg}
        confirmLabel={t.admin.resetConfirm}
        danger
        busy={busy}
        onConfirm={async () => {
          setBusy(true)
          try {
            await api('/api/admin/scanner-code', { body: {} })
            setConfirmReset(false)
            say(t.admin.newCode)
            onChanged()
          } catch (e) {
            say(errorText(t, (e as Error).message))
          } finally {
            setBusy(false)
          }
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  )
}

function Activity({ state }: { state: AdminState }) {
  const t = useT()
  const lang = useLang()
  if (!state.events.length) return <p className="py-12 text-center text-muted">{t.admin.nothingYet}</p>
  return (
    <ul className="border-t border-line">
      {state.events.map((e, i) => (
        <li key={i} className="flex gap-4 border-b border-line py-3 text-sm">
          <span className="w-16 shrink-0 font-mono text-xs leading-5 text-faint">{formatTime(e.at, lang)}</span>
          <span>
            {e.actor} <span className="text-muted">{t.admin.actions[e.action] ?? e.action}</span> {e.guest_name}
            {e.method && <span className="text-muted"> · {t.door.methods[e.method as CheckInMethod] ?? e.method}</span>}
            {e.note && <span className="text-muted"> · {e.action === 'paid' ? money(Number(e.note), lang) : e.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
