'use client'

import { useEffect, type ReactNode } from 'react'
import { useT } from './I18n'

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
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto border-t border-line bg-paper px-5 pt-6 sm:rounded-md sm:border"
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
  const t = useT()
  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="text-xl font-medium">{title}</h2>
      {message && <div className="mt-2 text-muted">{message}</div>}
      <div className="mt-6 grid gap-2">
        <button disabled={busy} onClick={onConfirm} className={`btn ${danger ? 'btn-bad' : ''}`}>
          {busy ? t.common.working : confirmLabel}
        </button>
        <button onClick={onClose} className="btn btn-ghost">
          {t.common.cancel}
        </button>
      </div>
    </Sheet>
  )
}
