'use client'

import type { LiveStatus } from '@/lib/live'
import { useT } from './I18n'

export function LiveBadge({ status }: { status: LiveStatus }) {
  const t = useT()
  const map = {
    live: { dot: 'bg-ok', text: t.live.live, cls: 'text-muted' },
    connecting: { dot: 'bg-warn animate-pulse', text: t.live.connecting, cls: 'text-warn' },
    offline: { dot: 'bg-bad animate-pulse', text: t.live.offline, cls: 'text-bad' },
  }[status]
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs ${map.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${map.dot}`} />
      {map.text}
    </span>
  )
}

export function OfflineBanner({ status }: { status: LiveStatus }) {
  const t = useT()
  if (status !== 'offline') return null
  return (
    <div className="bg-bad px-4 py-2 text-center text-sm font-medium text-white">
      {t.live.banner}
    </div>
  )
}
