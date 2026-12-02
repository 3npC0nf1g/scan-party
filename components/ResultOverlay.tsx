'use client'

export type ResultKind = 'ok' | 'already' | 'bad' | 'offline'

export interface ScanResult {
  kind: ResultKind
  title: string
  detail?: string
  warning?: string
}

const STYLES: Record<ResultKind, { bg: string; icon: string }> = {
  ok: { bg: 'bg-emerald-600', icon: '✅' },
  already: { bg: 'bg-orange-500', icon: '⚠️' },
  bad: { bg: 'bg-red-600', icon: '⛔' },
  offline: { bg: 'bg-zinc-700', icon: '📡' },
}

/** Big full-screen result. Tap to dismiss early. */
export function ResultOverlay({ result, onDismiss }: { result: ScanResult | null; onDismiss: () => void }) {
  if (!result) return null
  const s = STYLES[result.kind]
  return (
    <button
      onClick={onDismiss}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-8 text-center text-white ${s.bg}`}
    >
      <div className="text-8xl">{s.icon}</div>
      <div className="text-4xl font-extrabold leading-tight break-words">{result.title}</div>
      {result.detail && <div className="text-xl font-medium opacity-90">{result.detail}</div>}
      {result.warning && (
        <div className="mt-2 rounded-2xl bg-black/30 px-5 py-3 text-xl font-bold">{result.warning}</div>
      )}
      <div className="absolute bottom-8 text-sm opacity-70">Tap to continue</div>
    </button>
  )
}
