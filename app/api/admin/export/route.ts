import { db } from '@/lib/db'
import { handler } from '@/lib/http'

function cell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}` // block spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const GET = handler('admin', async (req) => {
  const { data, error } = await db().from('guests').select('*').is('removed_at', null).order('name')
  if (error) throw error
  const origin = new URL(req.url).origin
  const header = ['Name', 'Note', 'Status', 'Checked in at', 'Checked in by', 'Method', 'Check-in note',
    'Paid', 'Amount', 'Paid at', 'Paid by', 'Guest link']
  const rows = data.map((g) => [
    g.name, g.note, g.checked_in_at ? 'Checked in' : 'Not arrived', g.checked_in_at, g.checked_in_by,
    g.checked_in_method, g.checked_in_note, g.paid ? 'yes' : 'no', g.amount, g.paid_at, g.paid_by,
    `${origin}/g/${g.token}`,
  ])
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="guests-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
})
