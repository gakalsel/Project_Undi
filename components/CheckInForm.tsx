'use client'

import { useState } from 'react'
import { checkInAction } from '@/app/actions/checkin'

const inputClass =
  'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-white outline-none focus:border-amber-400'

export function CheckInForm({ slug, closed }: { slug: string; closed: boolean }) {
  const [nrp, setNrp] = useState('')
  const [name, setName] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ nrp: string; name: string } | null>(null)

  if (closed) {
    return (
      <p className="rounded-2xl border border-zinc-700 bg-zinc-900 p-5 text-center text-zinc-300">
        Absen untuk event ini sudah ditutup.
      </p>
    )
  }

  if (success) {
    return (
      <div className="space-y-1 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 text-center">
        <p className="text-lg font-semibold text-emerald-300">Absen berhasil!</p>
        <p className="font-mono text-white">{success.nrp}</p>
        <p className="text-white">{success.name}</p>
        <p className="pt-1 text-sm text-zinc-400">Simpan bukti ini. Kamu tidak perlu absen lagi.</p>
      </div>
    )
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const result = await checkInAction(slug, nrp, name)
      if (result.ok) setSuccess({ nrp: result.nrp, name: result.name })
      else setError(result.error)
    } catch {
      setError('Terjadi kesalahan. Coba lagi.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
      noValidate
    >
      <div>
        <label htmlFor="checkin-nrp" className="mb-1 block text-sm text-zinc-300">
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
        <label htmlFor="checkin-name" className="mb-1 block text-sm text-zinc-300">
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
        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-amber-400 px-4 py-2.5 font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-60"
      >
        {pending ? 'Mengirim...' : 'Absen'}
      </button>
    </form>
  )
}
