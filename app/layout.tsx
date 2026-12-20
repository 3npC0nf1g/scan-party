import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, IBM_Plex_Sans, Instrument_Serif } from 'next/font/google'
import { I18nProvider } from '@/components/I18n'
import { THEME_COLORS } from '@/lib/i18n'
import { getLang, getTheme } from '@/lib/i18n-server'
import './globals.css'

// Fonts are downloaded at build time and served from this app: no third-party requests.
const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-plex-sans' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono' })
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument' })

export const metadata: Metadata = {
  title: 'Party',
  description: 'Guest check-in',
  robots: { index: false, follow: false },
}

export async function generateViewport(): Promise<Viewport> {
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: THEME_COLORS[await getTheme()],
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, theme] = await Promise.all([getLang(), getTheme()])
  return (
    <html
      lang={lang}
      className={`${sans.variable} ${mono.variable} ${serif.variable} ${theme === 'dark' ? 'dark' : ''}`}
    >
      <body className="font-sans antialiased">
        <I18nProvider lang={lang} theme={theme}>
          {children}
        </I18nProvider>
      </body>
    </html>
  )
}
