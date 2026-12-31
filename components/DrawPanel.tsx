'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { GaraponModal } from '@/components/GaraponModal'

const PRESETS = [1, 3, 5, 10]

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
    <section className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/20 p-5 shadow-lg">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-amber-300">Undian</h2>
        {!allWon ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.filter((preset) => preset <= remaining).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setValue(String(preset))}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  value === String(preset)
                    ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                    : 'border-zinc-700/80 bg-zinc-950/60 text-zinc-300 hover:border-amber-400/60 hover:text-amber-200'
                }`}
              >
                {`${preset} org`}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {allWon ? (
        <p className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-4 py-3 text-sm text-zinc-300">
          Semua peserta sudah menang.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="draw-count" className="mb-1.5 block text-sm font-medium text-zinc-300">
                Jumlah pemenang
              </label>
              <input
                id="draw-count"
                aria-label="Jumlah pemenang"
                type="number"
                min={1}
                max={remaining}
                inputMode="numeric"
                placeholder="1"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                className="w-36 rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 text-white tabular-nums placeholder:text-zinc-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
              />
            </div>
            <button
              type="button"
              disabled={!valid}
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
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
