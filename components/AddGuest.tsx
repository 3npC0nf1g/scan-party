'use client'

import { useRef, useState } from 'react'
import { api } from '@/lib/client'
import { money } from '@/lib/format'
import { errorText } from '@/lib/i18n'
import { useLang, useT } from './I18n'

/**
 * Add-a-guest form. Admin: always open, posts to /api/admin/guests.
 * Helpers: starts as a "+ Add a guest" link, posts to /api/staff/guests
 * with their name so the activity log shows who added the guest.
 */
export function AddGuest({
  paymentsEnabled,
  defaultAmount,
  onAdded,
  helperName,
  collapsible = false,
}: {
  paymentsEnabled: boolean
  defaultAmount: number | null
  onAdded: (name: string) => void
  /** Set for helpers: uses the helper endpoint and records this name. */
  helperName?: string
  collapsible?: boolean
}) {
  const [open, setOpen] = useState(!collapsible)
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = useT()
  const lang = useLang()
  const nameRef = useRef<HTMLInputElement>(null)
  const isHelper = helperName !== undefined

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="mb-4 text-sm text-muted underline underline-offset-4">
        + {t.admin.addGuest}
      </button>
    )
  }

  return (
    <form
      className="mb-8"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!name.trim()) return
        setBusy(true)
        setError('')
        try {
          await api(isHelper ? '/api/staff/guests' : '/api/admin/guests', {
            body: { name, note, amount: amount || null, ...(isHelper ? { by: helperName } : {}) },
          })
          onAdded(name.trim())
          setName('')
          setNote('')
          setAmount('')
          if (collapsible) setOpen(false)
          else nameRef.current?.focus()
        } catch (e) {
          setError(errorText(t, (e as Error).message))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="flex items-baseline justify-between">
        <div className="label">{t.admin.addGuest}</div>
        {collapsible && (
          <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted">
            {t.common.cancel}
          </button>
        )}
      </div>
      <input
        ref={nameRef}
        autoFocus={collapsible}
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
            placeholder={defaultAmount ? money(defaultAmount, lang) : '$'}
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
