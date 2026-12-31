'use client'

import { useState } from 'react'
import { checkInAction, type CheckInResult } from '@/app/actions/checkin'

const inputClass =
  'w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 text-white placeholder:text-zinc-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20'

const MAX_ATTEMPTS = 3
const RETRY_DELAYS_MS = [400, 800]

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms))
}

export function CheckInForm({ slug, closed }: { slug: string; closed: boolean }) {
  const [nrp, setNrp] = useState('')
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [attempt, setAttempt] = useState(1)
  const [retrying, setRetrying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ nrp: string; name: string } | null>(null)

  if (closed) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 text-center">
        <p className="text-sm text-zinc-300">Absen untuk event ini sudah ditutup.</p>
      </div>
    )
  }

  if (success) {
    return (
      <div className="space-y-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center shadow-lg">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
          <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-6 w-6">
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
              clipRule="evenodd"
            />
          </svg>
        </div>
        <p className="text-lg font-bold text-emerald-300">Absen berhasil!</p>
        <p className="font-mono text-sm text-zinc-200">{success.nrp}</p>
        <p className="text-base font-semibold text-white">{success.name}</p>
        <p className="pt-1 text-xs text-zinc-400">Simpan bukti ini. Kamu tidak perlu absen lagi.</p>
      </div>
    )
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setRetrying(false)

    let last: CheckInResult = {
      ok: false,
      error: 'Terjadi kesalahan. Coba lagi.',
      retryable: true,
    }

    try {
      for (let i = 1; i <= MAX_ATTEMPTS; i++) {
        setAttempt(i)
        setRetrying(false)
        try {
          const result = await checkInAction(slug, nrp, name)
          if (result.ok) {
            setSuccess({ nrp: result.nrp, name: result.name })
            return
          }
          last = result
          if (!result.retryable) {
            setError(result.error)
            return
          }
        } catch {
          last = { ok: false, error: 'Terjadi kesalahan. Coba lagi.', retryable: true }
        }

        if (i < MAX_ATTEMPTS) {
          setRetrying(true)
          const baseDelay = RETRY_DELAYS_MS[i - 1] ?? 800
          await sleep(baseDelay + Math.random() * 200)
        }
      }
      setError(last.error)
    } finally {
      setPending(false)
      setRetrying(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/80 p-5 shadow-lg"
      noValidate
    >
      <div>
        <label htmlFor="checkin-nrp" className="mb-1.5 block text-sm font-medium text-zinc-300">
          NRP
        </label>
        <input
          id="checkin-nrp"
          name="nrp"
          type="text"
          value={nrp}
          onChange={(e) => setNrp(e.target.value)}
          disabled={pending}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="Contoh: 5025221001"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="checkin-name" className="mb-1.5 block text-sm font-medium text-zinc-300">
          Nama
        </label>
        <input
          id="checkin-name"
          name="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={pending}
          autoComplete="name"
          placeholder="Nama lengkap"
          className={inputClass}
        />
      </div>
      {error ? (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {error}
        </p>
      ) : null}
      {retrying ? (
        <p role="status" className="text-center text-xs text-zinc-400">
          {`Koneksi lambat — mencoba lagi (percobaan ${Math.min(attempt + 1, MAX_ATTEMPTS)}/${MAX_ATTEMPTS})...`}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-amber-400 px-4 py-2.5 font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-300 active:scale-[0.99] disabled:opacity-60"
      >
        {pending ? (retrying ? 'Mencoba lagi...' : 'Mengirim...') : 'Absen'}
      </button>
    </form>
  )
}
