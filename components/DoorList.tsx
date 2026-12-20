'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { ApiError, api } from '@/lib/client'
import { formatTime, money, searchKey } from '@/lib/format'
import { errorText } from '@/lib/i18n'
import { offlineResult, toScanResult } from '@/lib/results'
import { CHECK_IN_METHODS, type CheckInMethod, type CheckInResult, type StaffGuest } from '@/lib/types'
import { useLang, useT } from './I18n'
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
  const t = useT()
  const lang = useLang()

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
    if (e instanceof ApiError && e.offline) onResult(offlineResult(t))
    else onResult({ kind: 'bad', title: t.results.somethingWrong, detail: e instanceof Error ? errorText(t, e.message) : '' })
    feedback('bad')
  }

  async function doCheckIn(g: G, method: CheckInMethod, note: string, markPaid: boolean) {
    setBusy(true)
    try {
      const r = await api<CheckInResult>('/api/staff/check-in', {
        body: { guestId: g.id, by: helperName, method, note, markPaid, amount: g.amount },
      })
      setCheckInFor(null)
      onResult(toScanResult(r, t, lang))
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

  const counts: Record<Filter, number> = {
    all: guests.length,
    waiting: guests.filter((g) => !g.checked_in_at).length,
    in: guests.filter((g) => g.checked_in_at).length,
    unpaid: guests.filter((g) => !g.paid).length,
  }

  const filters: [Filter, string][] = [
    ['all', t.door.filters.all],
    ['waiting', t.door.filters.waiting],
    ['in', t.door.filters.in],
    ...(paymentsEnabled ? ([['unpaid', t.door.filters.unpaid]] as [Filter, string][]) : []),
  ]

  return (
    <div>
      <div className="sticky top-0 z-10 bg-paper pb-2 pt-1">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.door.search}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="field text-xl"
        />
        <div className="mt-3 flex gap-4 overflow-x-auto text-sm">
          {filters.map(([f, label]) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`shrink-0 pb-1 ${filter === f ? 'border-b border-ink text-ink' : 'text-muted'}`}
            >
              {label}
              <span className="ml-1 font-mono text-xs text-faint">{counts[f]}</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 && <p className="py-12 text-center text-muted">{t.door.noOne}</p>}

      <ul className="border-t border-line">
        {visible.map((g) => (
          <li key={g.id} className="border-b border-line py-4">
            <div className="flex items-center gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className={`text-lg break-words ${g.checked_in_at ? 'text-muted' : ''}`}>{g.name}</span>
                  {paymentsEnabled && (
                    <span className={`font-mono text-xs ${g.paid ? 'text-ok' : 'text-bad'}`}>
                      {g.paid ? t.door.paid : t.door.unpaid}
                    </span>
                  )}
                </div>
                {g.note && <div className="text-sm text-muted">{g.note}</div>}
                {g.checked_in_at && (
                  <div className="mt-0.5 font-mono text-xs text-ok">
                    {t.door.inAt(formatTime(g.checked_in_at, lang))}
                    {g.checked_in_by ? ` · ${g.checked_in_by}` : ''}
                    {g.checked_in_method && t.door.methods[g.checked_in_method] ? ` · ${t.door.methods[g.checked_in_method]}` : ''}
                  </div>
                )}
              </div>
              {g.checked_in_at ? (
                <button onClick={() => setUndoFor(g)} className="btn btn-ghost btn-sm shrink-0">
                  {t.door.undo}
                </button>
              ) : (
                <button onClick={() => setCheckInFor(g)} className="btn shrink-0 px-5">
                  {t.door.checkIn}
                </button>
              )}
            </div>
            {(paymentsEnabled || renderExtra) && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {paymentsEnabled && (
                  <button onClick={() => setPaidFor(g)} className="text-muted underline underline-offset-4">
                    {g.paid ? t.door.paidBy(money(g.amount, lang), g.paid_by ?? '?') : t.door.markPaid}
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
        title={t.door.undoTitle(undoFor?.name ?? '')}
        message={t.door.undoMsg(formatTime(undoFor?.checked_in_at, lang), undoFor?.checked_in_by ?? null, helperName)}
        confirmLabel={t.door.undoConfirm}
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
  const [method, setMethod] = useState<CheckInMethod>('qr')
  const [note, setNote] = useState('')
  const t = useT()
  const lang = useLang()
  // QR = already paid. Any other proof: ask about payment before letting them in.
  const askPayment = paymentsEnabled && !guest.paid && method !== 'qr'
  const needsNote = method === 'other' && !note.trim()

  return (
    <Sheet open onClose={onClose}>
      <div className="label">{t.door.sheetLabel}</div>
      <h2 className="mt-1 font-serif text-4xl leading-tight break-words">{guest.name}</h2>
      {guest.note && <div className="text-muted">{guest.note}</div>}

      <div className="label mt-6">{t.door.proof}</div>
      <div className="mt-2 border-t border-line">
        {CHECK_IN_METHODS.map((m) => (
          <label key={m} className="flex items-center gap-3 border-b border-line py-3 text-lg">
            <input
              type="radio"
              name="method"
              checked={method === m}
              onChange={() => setMethod(m)}
              className="h-4 w-4 accent-[var(--color-ink)]"
            />
            <span className={method === m ? '' : 'text-muted'}>{t.door.methods[m]}</span>
          </label>
        ))}
      </div>
      {(method === 'other' || method === 'interac') && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={method === 'other' ? t.door.noteRequired : t.door.noteRef}
          maxLength={200}
          className="field mt-3"
        />
      )}

      {askPayment ? (
        <>
          <div className="mt-6 border-l-2 border-warn pl-3">
            <p className="text-lg">{t.door.askPaid(guest.name, money(guest.amount, lang))}</p>
            <p className="text-sm text-muted">{t.door.askPaidHint}</p>
          </div>
          <div className="mt-4 grid gap-2">
            <button disabled={busy || needsNote} onClick={() => onConfirm(method, note, true)} className="btn btn-ok">
              {busy ? t.common.working : t.door.yesPaid}
            </button>
            <button onClick={onClose} className="btn btn-ghost">
              {t.door.notPaidCancel}
            </button>
          </div>
        </>
      ) : (
        <div className="mt-6 grid gap-2">
          <button
            disabled={busy || needsNote}
            onClick={() => onConfirm(method, note, paymentsEnabled && method === 'qr')}
            className="btn btn-ok"
          >
            {busy ? t.common.working : t.door.confirm}
          </button>
          <button onClick={onClose} className="btn btn-ghost">
            {t.common.cancel}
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
  const t = useT()
  const lang = useLang()
  return (
    <Sheet open onClose={onClose}>
      <div className="label">{t.door.paymentLabel}</div>
      <h2 className="mt-1 font-serif text-4xl leading-tight break-words">{guest.name}</h2>
      <p className="mt-2 text-muted">
        {guest.paid
          ? t.door.paidAt(formatTime(guest.paid_at, lang), guest.paid_by ?? '?')
          : t.door.verifyHint}
      </p>
      {!guest.paid && (
        <label className="mt-5 block">
          <span className="label">{t.door.amountOptional}</span>
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="20"
            className="field font-mono"
          />
        </label>
      )}
      <div className="mt-6 grid gap-2">
        {guest.paid ? (
          <button disabled={busy} onClick={() => onSave(false, null)} className="btn btn-bad">
            {t.door.markUnpaid}
          </button>
        ) : (
          <button disabled={busy || !valid} onClick={() => onSave(true, parsed)} className="btn btn-ok">
            {busy ? t.common.working : t.door.markAsPaid}
          </button>
        )}
        <button onClick={onClose} className="btn btn-ghost">
          {t.common.cancel}
        </button>
      </div>
    </Sheet>
  )
}
