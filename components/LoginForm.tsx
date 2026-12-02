'use client'

import { useEffect, useState } from 'react'
import { api } from '@/lib/client'

export function LoginForm({ kind, partyName }: { kind: 'admin' | 'staff'; partyName: string }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(v: string) {
    setBusy(true)
    setError('')
    try {
      await api(kind === 'admin' ? '/api/auth/admin' : '/api/auth/staff', {
        body: kind === 'admin' ? { password: v } : { code: v },
      })
      window.location.replace(window.location.pathname) // drop any #code from the URL
    } catch (e) {
      setError((e as Error).message)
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
      <div className="text-sm text-zinc-400">{partyName}</div>
      <h1 className="text-3xl font-extrabold">{kind === 'admin' ? 'Admin' : 'Door scanner'}</h1>
      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (value.trim()) void submit(value)
        }}
      >
        <label className="text-sm text-zinc-300">{kind === 'admin' ? 'Admin password' : 'Scanner code'}</label>
        <input
          type={kind === 'admin' ? 'password' : 'text'}
          autoCapitalize={kind === 'staff' ? 'characters' : 'none'}
          autoCorrect="off"
          autoComplete={kind === 'admin' ? 'current-password' : 'off'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="mt-1 w-full rounded-2xl border border-white/10 bg-zinc-900 px-4 py-4 text-xl tracking-wider outline-none focus:border-violet-400"
          placeholder={kind === 'staff' ? 'e.g. K7PQ-M2XD' : ''}
        />
        {error && <p className="mt-2 text-red-400">{error}</p>}
        <button
          disabled={busy || !value.trim()}
          className="mt-4 w-full rounded-2xl bg-violet-600 py-4 text-lg font-bold disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Enter'}
        </button>
      </form>
      {kind === 'staff' && (
        <p className="mt-6 text-sm text-zinc-500">Ask the host for the scanner code or scanner link.</p>
      )}
    </main>
  )
}
