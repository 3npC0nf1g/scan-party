'use client'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'

let client: SupabaseClient | null = null

/** Browser client with the PUBLIC key. Used only for realtime broadcast pings. */
function rt(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return client
}

export type LiveStatus = 'live' | 'connecting' | 'offline'

/**
 * Keeps data in sync:
 *  - subscribes to a realtime topic; every "changed" ping triggers a refetch
 *  - refetches whenever the channel (re)connects, the phone comes back online,
 *    or the tab becomes visible again
 *  - safety-net poll every 20s in case a ping was missed
 */
export function useLive(
  topic: string | null,
  refetch: () => Promise<void>,
  onRevoked?: () => void,
): LiveStatus {
  const [channelUp, setChannelUp] = useState(false)
  const [online, setOnline] = useState(true)
  const [fetchOk, setFetchOk] = useState(true)

  const refetchRef = useRef(refetch)
  const revokedRef = useRef(onRevoked)
  useEffect(() => {
    refetchRef.current = refetch
    revokedRef.current = onRevoked
  })

  // Refetch, coalescing bursts of pings into one request
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)
  const run = useRef(() => {})
  useEffect(() => {
    run.current = () => {
      if (pending.current) return
      pending.current = setTimeout(async () => {
        pending.current = null
        try {
          await refetchRef.current()
          setFetchOk(true)
        } catch {
          setFetchOk(false)
        }
      }, 120)
    }
  }, [])

  useEffect(() => {
    if (!topic) return
    const channel = rt()
      .channel(topic, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'changed' }, () => run.current())
      .on('broadcast', { event: 'revoked' }, () => revokedRef.current?.())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setChannelUp(true)
          run.current() // catch up on anything missed while disconnected
        } else {
          setChannelUp(false)
        }
      })
    return () => {
      setChannelUp(false)
      rt().removeChannel(channel)
    }
  }, [topic])

  useEffect(() => {
    const goOnline = () => {
      setOnline(true)
      run.current()
    }
    const goOffline = () => setOnline(false)
    const visible = () => document.visibilityState === 'visible' && run.current()
    setOnline(navigator.onLine)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    document.addEventListener('visibilitychange', visible)
    const poll = setInterval(() => run.current(), 20000)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
      document.removeEventListener('visibilitychange', visible)
      clearInterval(poll)
    }
  }, [])

  if (!online || !fetchOk) return 'offline'
  return channelUp ? 'live' : 'connecting'
}
