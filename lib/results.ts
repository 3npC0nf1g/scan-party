import { formatTime, money } from './format'
import type { CheckInResult } from './types'
import type { ScanResult } from '@/components/ResultOverlay'

export function toScanResult(r: CheckInResult, paymentsEnabled: boolean, amount?: number | null): ScanResult {
  if (r.result === 'ok') {
    return {
      kind: 'ok',
      title: `Welcome, ${r.name}!`,
      detail: r.note ?? undefined,
      warning: paymentsEnabled && !r.paid ? `⚠️ Unpaid${amount ? ` (${money(amount)})` : ''}` : undefined,
    }
  }
  if (r.result === 'already') {
    return {
      kind: 'already',
      title: `${r.name} already checked in`,
      detail: `at ${formatTime(r.checked_in_at)}${r.checked_in_by ? ` (by ${r.checked_in_by})` : ''}`,
    }
  }
  return { kind: 'bad', title: 'Not on the list', detail: 'Unknown or removed invitation' }
}

export const OFFLINE_RESULT: ScanResult = {
  kind: 'offline',
  title: 'No connection',
  detail: 'NOT checked in. Check your signal and try again.',
}
