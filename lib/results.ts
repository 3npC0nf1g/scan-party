import { formatTime, money } from './format'
import type { Dict, Lang } from './i18n'
import type { CheckInResult } from './types'
import type { ScanResult } from '@/components/ResultOverlay'

export function toScanResult(
  r: CheckInResult,
  paymentsEnabled: boolean,
  amount: number | null | undefined,
  t: Dict,
  lang: Lang,
): ScanResult {
  if (r.result === 'ok') {
    return {
      kind: 'ok',
      title: t.results.welcome(r.name ?? ''),
      detail: r.note ?? undefined,
      warning: paymentsEnabled && !r.paid ? t.results.unpaid(money(amount, lang)) : undefined,
    }
  }
  if (r.result === 'already') {
    return {
      kind: 'already',
      title: t.results.alreadyIn(r.name ?? ''),
      detail: t.results.alreadyDetail(formatTime(r.checked_in_at, lang), r.checked_in_by ?? null),
    }
  }
  return { kind: 'bad', title: t.results.notOnList, detail: t.results.unknownInvite }
}

export function offlineResult(t: Dict): ScanResult {
  return { kind: 'offline', title: t.results.offlineTitle, detail: t.results.offlineDetail }
}
