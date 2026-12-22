import { db } from '@/lib/db'
import { handler } from '@/lib/http'
import { getDict } from '@/lib/i18n-server'

function cell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}` // block spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** "2026-12-21 21:05" in the given timezone. Falls back to UTC if it is missing or unknown. */
function localStamp(tz: string | null): (iso: string | null) => string | null {
  const make = (timeZone: string) =>
    new Intl.DateTimeFormat('sv-SE', { timeZone, dateStyle: 'short', timeStyle: 'short' })
  let f: Intl.DateTimeFormat
  try {
    f = make(tz || 'UTC')
  } catch {
    f = make('UTC')
  }
  return (iso) => (iso ? f.format(new Date(iso)) : null)
}

export const GET = handler('admin', async (req) => {
  const { data, error } = await db().from('guests').select('*').is('removed_at', null).order('name')
  if (error) throw error
  const url = new URL(req.url)
  const origin = url.origin
  const stamp = localStamp(url.searchParams.get('tz'))
  const t = await getDict()
  const header = t.csv.header
  const rows = data.map((g) => [
    g.name, g.note, g.checked_in_at ? t.csv.arrived : t.csv.notArrived, stamp(g.checked_in_at), g.checked_in_by,
    g.checked_in_method ? t.door.methods[g.checked_in_method] ?? '' : null, g.checked_in_note, g.paid ? t.csv.yes : t.csv.no, g.amount, stamp(g.paid_at), g.paid_by,
    `${origin}/g/${g.token}`,
  ])
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="guests-${stamp(new Date().toISOString())!.slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
})
