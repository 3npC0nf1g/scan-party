'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { ApiError, api } from '@/lib/client'
import { formatTime, money, searchKey } from '@/lib/format'
import { OFFLINE_RESULT, toScanResult } from '@/lib/results'
import { METHOD_LABELS, type CheckInMethod, type CheckInResult, type StaffGuest } from '@/lib/types'
import { feedback } from '@/lib/feedback'
import type { ScanResult } from './ResultOverlay'
import { ConfirmSheet, Sheet } from './Sheet'

type Filter = 'all' | 'waiting' | 'in' | 'unpaid'

interface Props<G extends StaffGuest> {
  guests: G[]
  paymentsEnabled: boolean
  helperName: string
  onChanged: () => void
  onResult: (r: ScanResult) => void
  /** Admin-only extra buttons per guest */
  renderExtra?: (g: G) => ReactNode
}

export function DoorList<G extends StaffGuest>({
  guests, paymentsEnabled, helperName, onChanged, onResult, renderExtra,
}: Props<G>) {
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [checkInFor, setCheckInFor] = useState<G | null>(null)
  const [undoFor, setUndoFor] = useState<G | null>(null)
  const [paidFor, setPaidFor] = useState<G | null>(null)
  const [busy, setBusy] = useState(false)

  const visible = useMemo(() => {
    const key = searchKey(q.trim())
    return guests.filter((g) => {
      if (filter === 'waiting' && g.checked_in_at) return false
      if (filter === 'in' && !g.checked_in_at) return false
      if (filter === 'unpaid' && g.paid) return false
      if (!key) return true
      return searchKey(`${g.name} ${g.note ?? ''}`).includes(key)
    })
  }, [guests, q, filter])

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.offline) onResult(OFFLINE_RESULT)
    else onResult({ kind: 'bad', title: 'Something went wrong', detail: e instanceof Error ? e.message : '' })
    feedback('bad')
  }

  async function doCheckIn(g: G, method: CheckInMethod, note: string, markPaid: boolean) {
    setBusy(true)
    try {
      const r = await api<CheckInResult>('/api/staff/check-in', {
        body: { guestId: g.id, by: helperName, method, note, markPaid, amount: g.amount },
      })
      setCheckInFor(null)
      onResult(toScanResult(r, paymentsEnabled, g.amount))
      feedback(r.result === 'ok' ? 'ok' : r.result === 'already' ? 'already' : 'bad')
      onChanged()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  async function doUndo(g: G) {
    setBusy(true)
    try {
      await api('/api/staff/undo', { body: { guestId: g.id, by: helperName } })
      setUndoFor(null)
      onChanged()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  async function doPaid(g: G, paid: boolean, amount: number | null) {
    setBusy(true)
    try {
      await api('/api/staff/paid', { body: { guestId: g.id, paid, amount, by: helperName } })
      setPaidFor(null)
      onChanged()
    } catch (e) {
      fail(e)
    } finally {
      setBusy(false)
    }
  }

  const filters: [Filter, string][] = [
    ['all', 'All'],
    ['waiting', 'Not arrived'],
    ['in', 'Arrived'],
    ...(paymentsEnabled ? ([['unpaid', 'Unpaid']] as [Filter, string][]) : []),
  ]

  return (
    <div>
      <div className="sticky top-0 z-10 bg-[#0b0b10]/95 pb-3 pt-1 backdrop-blur">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 Search name…"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="w-full rounded-2xl border border-white/10 bg-zinc-900 px-4 py-4 text-xl outline-none focus:border-violet-400"
        />
        <div className="mt-2 flex gap-2 overflow-x-auto">
          {filters.map(([f, label]) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${
                filter === f ? 'bg-violet-500 text-white' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 && <p className="py-10 text-center text-zinc-400">No matching guests.</p>}

      <ul className="grid gap-2">
        {visible.map((g) => (
          <li key={g.id} className="rounded-2xl bg-zinc-900 p-4">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold break-words">{g.name}</span>
                  {paymentsEnabled && !g.paid && (
                    <span className="rounded-md bg-red-500/20 px-2 py-0.5 text-xs font-bold text-red-300">UNPAID</span>
                  )}
                  {paymentsEnabled && g.paid && (
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">PAID</span>
                  )}
                </div>
                {g.note && <div className="text-sm text-zinc-400">{g.note}</div>}
                <div className={`text-sm ${g.checked_in_at ? 'text-emerald-400' : 'text-zinc-500'}`}>
                  {g.checked_in_at
                    ? `✓ Checked in ${formatTime(g.checked_in_at)}${g.checked_in_by ? ` by ${g.checked_in_by}` : ''}${
                        g.checked_in_method ? ` · ${METHOD_LABELS[g.checked_in_method]}` : ''
                      }`
                    : 'Not arrived'}
                </div>
              </div>
              {g.checked_in_at ? (
                <button
                  onClick={() => setUndoFor(g)}
                  className="shrink-0 rounded-xl bg-zinc-800 px-3 py-3 text-sm font-semibold text-zinc-300"
                >
                  Undo
                </button>
              ) : (
                <button
                  onClick={() => setCheckInFor(g)}
                  className="shrink-0 rounded-xl bg-emerald-600 px-5 py-3 text-base font-bold active:bg-emerald-700"
                >
                  Check in
                </button>
              )}
            </div>
            {(paymentsEnabled || renderExtra) && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-white/5 pt-3">
                {paymentsEnabled && (
                  <button onClick={() => setPaidFor(g)} className="rounded-lg bg-zinc-800 px-3 py-2 text-sm">
                    {g.paid ? `Paid${g.amount ? ` ${money(g.amount)}` : ''} ✓ (by ${g.paid_by ?? '?'})` : 'Mark paid'}
                  </button>
                )}
                {renderExtra?.(g)}
              </div>
            )}
          </li>
        ))}
      </ul>

      {checkInFor && (
        <CheckInSheet
          guest={checkInFor}
          paymentsEnabled={paymentsEnabled}
          busy={busy}
          onClose={() => setCheckInFor(null)}
          onConfirm={(m, n, p) => doCheckIn(checkInFor, m, n, p)}
        />
      )}

      <ConfirmSheet
        open={!!undoFor}
        title={`Undo check-in for ${undoFor?.name}?`}
        message={`They were checked in at ${formatTime(undoFor?.checked_in_at)}${
          undoFor?.checked_in_by ? ` by ${undoFor.checked_in_by}` : ''
        }. This will be recorded as undone by ${helperName || 'you'}.`}
        confirmLabel="Yes, undo check-in"
        danger
        busy={busy}
        onConfirm={() => undoFor && doUndo(undoFor)}
        onClose={() => setUndoFor(null)}
      />

      {paidFor && (
        <PaidSheet guest={paidFor} busy={busy} onClose={() => setPaidFor(null)} onSave={(p, a) => doPaid(paidFor, p, a)} />
      )}
    </div>
  )
}

function CheckInSheet({
  guest, paymentsEnabled, busy, onClose, onConfirm,
}: {
  guest: StaffGuest
  paymentsEnabled: boolean
  busy: boolean
  onClose: () => void
  onConfirm: (method: CheckInMethod, note: string, markPaid: boolean) => void
}) {
  const [method, setMethod] = useState<CheckInMethod>('guest_page')
  const [note, setNote] = useState('')
  const unpaid = paymentsEnabled && !guest.paid
  const needsNote = method === 'other' && !note.trim()

  return (
    <Sheet open onClose={onClose}>
      <div className="text-sm uppercase tracking-wide text-zinc-400">Check in</div>
      <h2 className="text-3xl font-extrabold break-words">{guest.name}</h2>
      {guest.note && <div className="text-zinc-400">{guest.note}</div>}

      <div className="mt-5 text-sm font-semibold text-zinc-300">How did they prove it?</div>
      <div className="mt-2 grid gap-2">
        {(Object.keys(METHOD_LABELS) as CheckInMethod[]).map((m) => (
          <label
            key={m}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-lg ${
              method === m ? 'border-violet-400 bg-violet-500/15' : 'border-white/10 bg-zinc-800'
            }`}
          >
            <input type="radio" name="method" checked={method === m} onChange={() => setMethod(m)} className="h-5 w-5" />
            {METHOD_LABELS[m]}
          </label>
        ))}
      </div>
      {(method === 'other' || method === 'interac') && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={method === 'other' ? 'Note (required)' : 'Note (optional, e.g. ref #)'}
          maxLength={200}
          className="mt-3 w-full rounded-xl border border-white/10 bg-zinc-800 px-4 py-3 outline-none focus:border-violet-400"
        />
      )}

      {unpaid ? (
        <>
          <div className="mt-5 rounded-xl bg-orange-500/15 p-4 text-orange-200">
            ⚠️ <b>Not marked as paid</b>
            {guest.amount ? ` (${money(guest.amount)})` : ''} — mark paid and check in?
          </div>
          <div className="mt-4 grid gap-3">
            <button
              disabled={busy || needsNote}
              onClick={() => onConfirm(method, note, true)}
              className="rounded-2xl bg-emerald-600 py-4 text-lg font-bold disabled:opacity-50"
            >
              {busy ? 'Working…' : 'Mark paid & check in'}
            </button>
            <button
              disabled={busy || needsNote}
              onClick={() => onConfirm(method, note, false)}
              className="rounded-2xl bg-orange-600 py-4 text-lg font-bold disabled:opacity-50"
            >
              Check in anyway (still unpaid)
            </button>
            <button onClick={onClose} className="rounded-2xl bg-zinc-800 py-4 text-lg font-semibold">
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="mt-6 grid gap-3">
          <button
            disabled={busy || needsNote}
            onClick={() => onConfirm(method, note, false)}
            className="rounded-2xl bg-emerald-600 py-4 text-lg font-bold disabled:opacity-50"
          >
            {busy ? 'Working…' : 'Confirm check-in'}
          </button>
          <button onClick={onClose} className="rounded-2xl bg-zinc-800 py-4 text-lg font-semibold">
            Cancel
          </button>
        </div>
      )}
    </Sheet>
  )
}

function PaidSheet({
  guest, busy, onClose, onSave,
}: {
  guest: StaffGuest
  busy: boolean
  onClose: () => void
  onSave: (paid: boolean, amount: number | null) => void
}) {
  const [amount, setAmount] = useState(guest.amount?.toString() ?? '')
  const parsed = amount.trim() === '' ? null : Number(amount)
  const valid = parsed === null || (Number.isFinite(parsed) && parsed >= 0)
  return (
    <Sheet open onClose={onClose}>
      <h2 className="text-2xl font-bold break-words">{guest.name}</h2>
      <p className="mt-1 text-zinc-400">
        {guest.paid
          ? `Marked paid ${formatTime(guest.paid_at)} by ${guest.paid_by ?? '?'}`
          : 'Only mark paid after you have verified the e-Transfer yourself.'}
      </p>
      {!guest.paid && (
        <label className="mt-4 block">
          <span className="text-sm text-zinc-300">Amount (optional)</span>
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 20"
            className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-800 px-4 py-3 outline-none focus:border-violet-400"
          />
        </label>
      )}
      <div className="mt-6 grid gap-3">
        {guest.paid ? (
          <button
            disabled={busy}
            onClick={() => onSave(false, null)}
            className="rounded-2xl bg-red-600 py-4 text-lg font-bold disabled:opacity-50"
          >
            Mark as UNPAID
          </button>
        ) : (
          <button
            disabled={busy || !valid}
            onClick={() => onSave(true, parsed)}
            className="rounded-2xl bg-emerald-600 py-4 text-lg font-bold disabled:opacity-50"
          >
            {busy ? 'Working…' : 'Mark as paid'}
          </button>
        )}
        <button onClick={onClose} className="rounded-2xl bg-zinc-800 py-4 text-lg font-semibold">
          Cancel
        </button>
      </div>
    </Sheet>
  )
}
