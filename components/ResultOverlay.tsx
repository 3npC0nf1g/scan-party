'use client'

import { useT } from './I18n'

export type ResultKind = 'ok' | 'already' | 'bad' | 'offline'

export interface ScanResult {
  kind: ResultKind
  title: string
  detail?: string
  warning?: string
}

const STYLES: Record<ResultKind, { bg: string; mark: string }> = {
  ok: { bg: 'bg-ok', mark: '✓' },
  already: { bg: 'bg-warn', mark: '!' },
  bad: { bg: 'bg-bad', mark: '×' },
  offline: { bg: 'bg-[#3a3936]', mark: '–' },
}

/** Full-screen result, readable from arm's length. Tap to dismiss early. */
export function ResultOverlay({ result, onDismiss }: { result: ScanResult | null; onDismiss: () => void }) {
  const t = useT()
  if (!result) return null
  const s = STYLES[result.kind]
  return (
    <button
      onClick={onDismiss}
      className={`fixed inset-0 z-50 flex flex-col justify-between p-8 text-left text-white ${s.bg}`}
    >
      <div className="font-mono text-sm uppercase tracking-widest opacity-80">{t.results.labels[result.kind]}</div>
      <div>
        <div className="font-serif text-[7rem] leading-none">{s.mark}</div>
        <div className="mt-4 text-4xl font-medium leading-tight break-words">{result.title}</div>
        {result.detail && <div className="mt-2 text-xl opacity-90">{result.detail}</div>}
        {result.warning && (
          <div className="mt-5 inline-block border border-white/70 px-4 py-2 text-xl font-medium">{result.warning}</div>
        )}
      </div>
      <div className="text-sm opacity-70">{t.results.tapToContinue}</div>
    </button>
  )
}
