'use client'

import { useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { DICTS, LANG_COOKIE, LANGS, THEME_COLORS, THEME_COOKIE, type Dict, type Lang, type Theme } from '@/lib/i18n'

interface Prefs {
  lang: Lang
  setLang: (l: Lang) => void
  theme: Theme
  setTheme: (t: Theme) => void
}
const Ctx = createContext<Prefs>({ lang: 'en', setLang: () => {}, theme: 'light', setTheme: () => {} })

const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`
}

export function I18nProvider({
  lang: initial,
  theme: initialTheme,
  children,
}: {
  lang: Lang
  theme: Theme
  children: ReactNode
}) {
  const [lang, setLangState] = useState(initial)
  useEffect(() => setLangState(initial), [initial])
  const [theme, setThemeState] = useState(initialTheme)
  useEffect(() => setThemeState(initialTheme), [initialTheme])
  const router = useRouter()

  // Theme switches purely on the client: no reload, the camera keeps running.
  const setTheme = (t: Theme) => {
    remember(THEME_COOKIE, t)
    document.documentElement.classList.toggle('dark', t === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[t])
    setThemeState(t)
  }

  const setLang = (l: Lang) => {
    remember(LANG_COOKIE, l)
    document.documentElement.lang = l
    setLangState(l) // client text switches instantly…
    router.refresh() // …and server-rendered text and the tab title follow
  }

  return <Ctx.Provider value={{ lang, setLang, theme, setTheme }}>{children}</Ctx.Provider>
}

export const useLang = () => useContext(Ctx).lang
export const useT = (): Dict => DICTS[useContext(Ctx).lang]

/** Small EN / FR switch. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang } = useContext(Ctx)
  return (
    <span className={`inline-flex items-center gap-1 font-mono text-xs ${className}`} role="group" aria-label="Language">
      {LANGS.map((l, i) => (
        <span key={l} className="inline-flex items-center gap-1">
          {i > 0 && <span className="text-faint">/</span>}
          <button
            onClick={() => setLang(l)}
            aria-pressed={lang === l}
            className={`px-0.5 uppercase ${lang === l ? 'text-ink' : 'text-faint hover:text-muted'}`}
          >
            {l}
          </button>
        </span>
      ))}
    </span>
  )
}

/** Light / dark toggle: a half-filled circle. */
export function ThemeSwitch() {
  const { theme, setTheme } = useContext(Ctx)
  const t = useT()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = next === 'dark' ? t.theme.toDark : t.theme.toLight
  return (
    <button
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      className="inline-flex h-6 w-6 items-center justify-center text-muted hover:text-ink"
    >
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.25" />
        <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
      </svg>
    </button>
  )
}

/** Language and light/dark switches, shown together at the top of every page. */
export function PrefSwitches() {
  return (
    <span className="inline-flex items-center gap-3">
      <LangSwitch />
      <ThemeSwitch />
    </span>
  )
}
