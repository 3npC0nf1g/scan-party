'use client'

import { useEffect, type ReactNode } from 'react'

/** Mobile bottom sheet / modal. */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div
        className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-zinc-900 p-5 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>
  )
}

export function ConfirmSheet({
  open, title, message, confirmLabel, danger, busy, onConfirm, onClose,
}: {
  open: boolean
  title: string
  message?: ReactNode
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="text-xl font-bold">{title}</h2>
      {message && <div className="mt-2 text-zinc-300">{message}</div>}
      <div className="mt-6 grid gap-3">
        <button
          disabled={busy}
          onClick={onConfirm}
          className={`rounded-2xl py-4 text-lg font-bold disabled:opacity-50 ${danger ? 'bg-red-600' : 'bg-emerald-600'}`}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
        <button onClick={onClose} className="rounded-2xl bg-zinc-800 py-4 text-lg font-semibold">
          Cancel
        </button>
      </div>
    </Sheet>
  )
}
