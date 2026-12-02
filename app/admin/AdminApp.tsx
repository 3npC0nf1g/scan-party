'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { DoorList } from '@/components/DoorList'
import { LiveBadge, OfflineBanner } from '@/components/LiveBadge'
import { ResultOverlay, type ScanResult } from '@/components/ResultOverlay'
import { ConfirmSheet } from '@/components/Sheet'
import { ApiError, api, copyText, getHelperName } from '@/lib/client'
import { formatTime, money } from '@/lib/format'
import { useLive } from '@/lib/live'
import { METHOD_LABELS, type AdminGuest, type AdminState, type CheckInMethod } from '@/lib/types'

type Tab = 'guests' | 'event' | 'access' | 'activity'

const input =
  'w-full rounded-xl border border-white/10 bg-zinc-900 px-4 py-3 outline-none focus:border-violet-400'

export function AdminApp() {
  const [state, setState] = useState<AdminState | null>(null)
  const [tab, setTab] = useState<Tab>('guests')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [toast, setToast] = useState('')
  const [removeFor, setRemoveFor] = useState<AdminGuest | null>(null)
  const [busy, setBusy] = useState(false)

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
        await navigator.share({ title: state?.settings.party_name, text: `Your invitation, ${g.name}:`, url })
        return
      } catch {
        /* cancelled → fall through to copy */
      }
    }
    if (await copyText(url)) say(`Link for ${g.name} copied`)
  }

  async function remove(g: AdminGuest) {
    setBusy(true)
    try {
      await api(`/api/admin/guests/${g.id}`, { method: 'DELETE' })
      setRemoveFor(null)
      say(`${g.name} removed`)
      await refetch()
    } catch (e) {
      say((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!state) {
    return <main className="flex min-h-dvh items-center justify-center text-zinc-400">Loading…</main>
  }

  const arrived = state.guests.filter((g) => g.checked_in_at).length
  const paidCount = state.guests.filter((g) => g.paid).length

  return (
    <div className="mx-auto min-h-dvh max-w-2xl">
      <OfflineBanner status={status} />
      <header className="flex items-start justify-between gap-3 px-4 pb-2 pt-4">
        <div className="min-w-0">
          <div className="truncate text-sm text-zinc-400">Admin · {state.settings.party_name}</div>
          <div className="text-3xl font-extrabold tabular-nums">
            {arrived} <span className="text-zinc-500">/ {state.guests.length} arrived</span>
          </div>
          {state.settings.payments_enabled && (
            <div className="text-sm text-zinc-400">
              {paidCount} / {state.guests.length} paid
            </div>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <LiveBadge status={status} />
          <a href="/scan" className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold">
            📷 Scanner
          </a>
        </div>
      </header>

      <nav className="sticky top-0 z-20 mx-4 mb-3 grid grid-cols-4 rounded-2xl bg-zinc-900 p-1 text-sm">
        {(
          [
            ['guests', 'Guests'],
            ['event', 'Event'],
            ['access', 'Access'],
            ['activity', 'Activity'],
          ] as [Tab, string][]
        ).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl py-2.5 font-bold ${tab === t ? 'bg-violet-600 text-white' : 'text-zinc-400'}`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="px-4 pb-16">
        {tab === 'guests' && (
          <>
            <AddGuest
              paymentsEnabled={state.settings.payments_enabled}
              defaultAmount={state.settings.default_amount}
              onAdded={(n) => {
                say(`${n} added`)
                refetch().catch(() => {})
              }}
            />
            <div className="mb-3 flex justify-end">
              <a href="/api/admin/export" className="text-sm text-violet-300 underline">
                ⬇ Export CSV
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
                  <button onClick={() => share(g)} className="rounded-lg bg-zinc-800 px-3 py-2 text-sm">
                    🔗 Copy link
                  </button>
                  <a href={`/g/${g.token}`} target="_blank" className="rounded-lg bg-zinc-800 px-3 py-2 text-sm">
                    👁 Open
                  </a>
                  <button
                    onClick={() => setRemoveFor(g)}
                    className="ml-auto rounded-lg bg-zinc-800 px-3 py-2 text-sm text-red-300"
                  >
                    Remove
                  </button>
                </>
              )}
            />
          </>
        )}

        {tab === 'event' && <EventSettings state={state} onSaved={() => { say('Saved'); refetch().catch(() => {}) }} />}
        {tab === 'access' && <Access state={state} say={say} onChanged={() => refetch().catch(() => {})} />}
        {tab === 'activity' && <Activity state={state} />}

        <button
          onClick={async () => {
            await api('/api/auth/logout', { body: {} }).catch(() => {})
            window.location.reload()
          }}
          className="mt-10 block w-full text-center text-sm text-zinc-600 underline"
        >
          Log out
        </button>
      </main>

      <ConfirmSheet
        open={!!removeFor}
        title={`Remove ${removeFor?.name}?`}
        message="Their personal link and QR code will stop working immediately (“This invitation is no longer valid”). This can't be undone from the app — you'd need to add them again with a new link."
        confirmLabel="Yes, remove guest"
        danger
        busy={busy}
        onConfirm={() => removeFor && remove(removeFor)}
        onClose={() => setRemoveFor(null)}
      />
      <ResultOverlay result={result} onDismiss={() => setResult(null)} />
      {toast && (
        <div className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-full bg-white px-5 py-3 font-semibold text-black shadow-xl">
          {toast}
        </div>
      )}
    </div>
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
  const nameRef = useRef<HTMLInputElement>(null)

  return (
    <form
      className="mb-5 grid gap-2 rounded-2xl bg-zinc-900/60 p-4"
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
          setError((e as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="font-semibold">Add a guest</div>
      <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" maxLength={100} className={input} />
      <div className="flex gap-2">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder='Note (optional, e.g. "+1")' maxLength={200} className={input} />
        {paymentsEnabled && (
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder={defaultAmount ? `$${defaultAmount}` : '$'}
            className={`${input} w-24`}
          />
        )}
      </div>
      {error && <p className="text-red-400">{error}</p>}
      <button disabled={busy || !name.trim()} className="rounded-xl bg-violet-600 py-3 font-bold disabled:opacity-50">
        {busy ? 'Adding…' : '+ Add guest'}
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

  return (
    <form
      className="grid gap-4"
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
          setError((e as Error).message)
        } finally {
          setBusy(false)
        }
      }}
    >
      <label className="grid gap-1">
        <span className="text-sm text-zinc-300">Party name</span>
        <input value={f.party_name} onChange={(e) => setF({ ...f, party_name: e.target.value })} maxLength={100} className={input} />
      </label>
      <label className="grid gap-1">
        <span className="text-sm text-zinc-300">Date / time (shown on guest pages)</span>
        <input value={f.party_date} onChange={(e) => setF({ ...f, party_date: e.target.value })} placeholder="Sat Dec 13, 9 PM" maxLength={100} className={input} />
      </label>
      <label className="grid gap-1">
        <span className="text-sm text-zinc-300">Short message for guests</span>
        <textarea value={f.guest_message} onChange={(e) => setF({ ...f, guest_message: e.target.value })} rows={3} maxLength={500} className={input} />
      </label>
      <label className="flex items-center gap-3 rounded-xl bg-zinc-900 p-4">
        <input
          type="checkbox"
          checked={f.payments_enabled}
          onChange={(e) => setF({ ...f, payments_enabled: e.target.checked })}
          className="h-6 w-6"
        />
        <span>
          <b>Track payments</b> (Interac e-Transfer)
          <br />
          <span className="text-sm text-zinc-400">Shows Paid/Unpaid badges and a warning when checking in unpaid guests.</span>
        </span>
      </label>
      {f.payments_enabled && (
        <label className="grid gap-1">
          <span className="text-sm text-zinc-300">Default amount per guest (optional)</span>
          <input value={f.default_amount} onChange={(e) => setF({ ...f, default_amount: e.target.value })} inputMode="decimal" placeholder="20" className={input} />
        </label>
      )}
      {error && <p className="text-red-400">{error}</p>}
      <button disabled={busy} className="rounded-xl bg-violet-600 py-4 text-lg font-bold disabled:opacity-50">
        {busy ? 'Saving…' : 'Save settings'}
      </button>
    </form>
  )
}

function Access({ state, say, onChanged }: { state: AdminState; say: (m: string) => void; onChanged: () => void }) {
  const [confirmReset, setConfirmReset] = useState(false)
  const [busy, setBusy] = useState(false)
  const code = state.settings.scanner_code
  const pretty = `${code.slice(0, 4)}-${code.slice(4)}`
  const link = `${typeof window !== 'undefined' ? window.location.origin : ''}/scan#code=${code}`

  return (
    <div className="grid gap-4">
      <section className="rounded-2xl bg-zinc-900 p-5">
        <div className="text-sm text-zinc-400">Scanner code for helpers</div>
        <div className="mt-1 font-mono text-4xl font-extrabold tracking-widest">{pretty}</div>
        <p className="mt-3 text-sm text-zinc-400">
          Helpers open <b>{typeof window !== 'undefined' ? window.location.host : ''}/scan</b> and type this code — or
          just send them the scanner link below (it logs them in automatically). Helpers can check guests in and
          mark paid, but can&apos;t add or remove guests or see guest links.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button
            onClick={async () => (await copyText(link)) && say('Scanner link copied')}
            className="rounded-xl bg-violet-600 py-3 font-bold"
          >
            🔗 Copy scanner link
          </button>
          <button onClick={() => setConfirmReset(true)} className="rounded-xl bg-zinc-800 py-3 font-semibold text-red-300">
            Reset code
          </button>
        </div>
      </section>
      <section className="rounded-2xl bg-zinc-900 p-5 text-sm text-zinc-400">
        <b className="text-zinc-200">Admin password</b> is set in Vercel (env var <code>ADMIN_PASSWORD</code>). To
        change it, edit it there and redeploy — all admin sessions are logged out.
      </section>
      <ConfirmSheet
        open={confirmReset}
        title="Reset the scanner code?"
        message="Every helper phone will be logged out immediately and will need the new code or link."
        confirmLabel="Yes, make a new code"
        danger
        busy={busy}
        onConfirm={async () => {
          setBusy(true)
          try {
            await api('/api/admin/scanner-code', { body: {} })
            setConfirmReset(false)
            say('New scanner code created')
            onChanged()
          } catch (e) {
            say((e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  )
}

const ACTION_LABELS: Record<string, string> = {
  check_in: 'checked in',
  undo_check_in: 'undid check-in of',
  paid: 'marked paid',
  unpaid: 'marked unpaid',
  added: 'added',
  removed: 'removed',
}

function Activity({ state }: { state: AdminState }) {
  if (!state.events.length) return <p className="py-10 text-center text-zinc-400">No activity yet.</p>
  return (
    <ul className="grid gap-1">
      {state.events.map((e, i) => (
        <li key={i} className="flex gap-3 rounded-xl bg-zinc-900 px-4 py-3 text-sm">
          <span className="w-16 shrink-0 tabular-nums text-zinc-500">{formatTime(e.at)}</span>
          <span>
            <b>{e.actor}</b> {ACTION_LABELS[e.action] ?? e.action} <b>{e.guest_name}</b>
            {e.method && <span className="text-zinc-400"> · {METHOD_LABELS[e.method as CheckInMethod] ?? e.method}</span>}
            {e.note && <span className="text-zinc-400"> · {e.action === 'paid' ? money(Number(e.note)) : e.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
