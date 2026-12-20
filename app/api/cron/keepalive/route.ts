import { db } from '@/lib/db'
import { json } from '@/lib/http'

/**
 * Called once a day by Vercel Cron (see vercel.json). A tiny read keeps the
 * free Supabase project from being paused for inactivity before the party.
 * Vercel sends `Authorization: Bearer $CRON_SECRET` when CRON_SECRET is set.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return json({ error: 'Unauthorized' }, 401)
  }
  const { error } = await db().from('settings').select('id').eq('id', 1).single()
  if (error) {
    console.error(error)
    return json({ error: 'Database error' }, 500)
  }
  return json({ ok: true })
}
