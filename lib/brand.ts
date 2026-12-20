import 'server-only'
import { cache } from 'react'
import { getSettings, missingEnv } from './db'

/** The party name, used as the app's title everywhere. Never throws. */
export const getPartyName = cache(async (): Promise<string> => {
  if (missingEnv().length) return 'Party'
  try {
    return (await getSettings()).party_name || 'Party'
  } catch {
    return 'Party'
  }
})
