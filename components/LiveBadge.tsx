import type { LiveStatus } from '@/lib/live'

export function LiveBadge({ status }: { status: LiveStatus }) {
  const map = {
    live: { dot: 'bg-emerald-400', text: 'Live', cls: 'text-emerald-300' },
    connecting: { dot: 'bg-amber-400 animate-pulse', text: 'Reconnecting…', cls: 'text-amber-300' },
    offline: { dot: 'bg-red-500 animate-pulse', text: 'No connection', cls: 'text-red-300' },
  }[status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium ${map.cls}`}>
      <span className={`h-2 w-2 rounded-full ${map.dot}`} />
      {map.text}
    </span>
  )
}

export function OfflineBanner({ status }: { status: LiveStatus }) {
  if (status !== 'offline') return null
  return (
    <div className="bg-red-600 px-4 py-2 text-center text-sm font-semibold text-white">
      ⚠️ No connection — check-ins will not save until you&apos;re back online
    </div>
  )
}
