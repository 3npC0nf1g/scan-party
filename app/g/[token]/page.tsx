import type { Metadata } from 'next'
import { headers } from 'next/headers'
import QRCode from 'qrcode'
import { getGuestPublic } from '@/lib/guest'
import { getPartyName } from '@/lib/brand'
import { missingEnv } from '@/lib/db'
import { SetupNeeded } from '@/components/SetupNeeded'
import { GuestLive } from './GuestLive'

export const dynamic = 'force-dynamic'
export async function generateMetadata(): Promise<Metadata> {
  return { title: await getPartyName(), robots: { index: false, follow: false } }
}

export default async function GuestPage({ params }: PageProps<'/g/[token]'>) {
  const missing = missingEnv()
  if (missing.length) return <SetupNeeded missing={missing} />
  const { token } = await params
  const guest = await getGuestPublic(token)

  let qrSvg = ''
  if (guest.found) {
    const h = await headers()
    const host = h.get('x-forwarded-host') ?? h.get('host')
    const proto = h.get('x-forwarded-proto') ?? 'https'
    // Full URL: helpers' scanner reads the token; a normal phone camera opens this page.
    qrSvg = await QRCode.toString(`${proto}://${host}/g/${token}`, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 4, // quiet zone matters for scanning in the dark
      color: { dark: '#161513', light: '#ffffff' },
    })
  }

  return <GuestLive token={token} initial={guest} qrSvg={qrSvg} />
}
