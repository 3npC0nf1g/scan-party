'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/client'
import { errorText } from '@/lib/i18n'
import { PrefSwitches, useT } from './I18n'

export function LoginForm({ kind, partyName }: { kind: 'admin' | 'staff'; partyName: string }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const t = useT()

  async function submit(v: string) {
    setBusy(true)
    setError('')
    try {
      await api(kind === 'admin' ? '/api/auth/admin' : '/api/auth/staff', {
        body: kind === 'admin' ? { password: v } : { code: v },
      })
      window.location.replace(window.location.pathname) // drop any #code from the URL
    } catch (e) {
      setError(errorText(t, (e as Error).message))
      setBusy(false)
    }
  }

  // Secret scanner link: /scan#code=ABCD2345 (the # part never reaches any server log)
  useEffect(() => {
    if (kind !== 'staff') return
    const code = new URLSearchParams(window.location.hash.slice(1)).get('code')
    if (code) {
      history.replaceState(null, '', window.location.pathname)
      setValue(code)
      void submit(code)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind])

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="flex items-center justify-between">
        <div className="label">{kind === 'admin' ? t.login.admin : t.login.door}</div>
        <PrefSwitches />
      </div>
      <h1 className="mt-1 font-serif text-5xl leading-[0.95] break-words">{partyName}</h1>
      <form
        className="mt-10"
        onSubmit={(e) => {
          e.preventDefault()
          if (value.trim()) void submit(value)
        }}
      >
        <label className="label" htmlFor="secret">
          {kind === 'admin' ? t.login.password : t.login.scannerCode}
        </label>
        <input
          id="secret"
          type={kind === 'admin' ? 'password' : 'text'}
          autoCapitalize={kind === 'staff' ? 'characters' : 'none'}
          autoCorrect="off"
          autoComplete={kind === 'admin' ? 'current-password' : 'off'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="field font-mono text-xl tracking-wider"
          placeholder={kind === 'staff' ? 'K7PQ-M2XD' : ''}
        />
        {error && <p className="mt-2 text-sm text-bad">{error}</p>}
        <button disabled={busy || !value.trim()} className="btn mt-6 w-full">
          {busy ? t.login.checking : t.login.enter}
        </button>
      </form>
      {kind === 'staff' && <p className="mt-6 text-sm text-muted">{t.login.askHost}</p>}
    </main>
  )
}
