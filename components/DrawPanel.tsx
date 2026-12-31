'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { GaraponModal } from '@/components/GaraponModal'

export function DrawPanel({ eventId, remaining }: { eventId: string; remaining: number }) {
  const router = useRouter()
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)

  const parsed = Number(value)
  const isInteger = Number.isInteger(parsed)
  const valid = isInteger && parsed >= 1 && parsed <= remaining
  const allWon = remaining === 0
  const tooMany = value.trim() !== '' && isInteger && parsed > remaining

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
      <h2 className="mb-4 text-lg font-semibold text-amber-300">Undian</h2>
      {allWon ? (
        <p className="text-sm text-zinc-300">Semua peserta sudah menang.</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="draw-count" className="mb-1 block text-sm text-zinc-300">
                Jumlah pemenang
              </label>
              <input
                id="draw-count"
                aria-label="Jumlah pemenang"
                type="number"
                min={1}
                max={remaining}
                inputMode="numeric"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                className="w-32 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="button"
              disabled={!valid}
              onClick={() => setOpen(true)}
              className="rounded-lg bg-amber-400 px-5 py-2 font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mulai Undian
            </button>
          </div>
          {tooMany ? <p className="text-sm text-red-300">{`Sisa peserta tinggal ${remaining}.`}</p> : null}
          <p className="text-xs text-zinc-400">{`Sisa di kolam: ${remaining} peserta.`}</p>
        </div>
      )}

      {open ? (
        <GaraponModal
          eventId={eventId}
          count={parsed}
          onClose={() => {
            setOpen(false)
            router.refresh()
          }}
        />
      ) : null}
    </section>
  )
}
