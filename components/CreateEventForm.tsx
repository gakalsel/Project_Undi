'use client'

import { useActionState, useState } from 'react'
import { createEventAction, type CreateEventState } from '@/app/actions/events'
import { todayIsoDate } from '@/lib/format'

const initialState: CreateEventState = {}

const inputClass =
  'w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 text-white placeholder:text-zinc-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20'

export function CreateEventForm() {
  const [state, formAction, pending] = useActionState(createEventAction, initialState)
  const [eventDate, setEventDate] = useState<string>(() => todayIsoDate())

  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-5 shadow-lg">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-amber-300">Buat Event Baru</h2>
      </div>
      <div>
        <label htmlFor="event-name" className="mb-1.5 block text-sm font-medium text-zinc-300">
          Nama event
        </label>
        <input
          id="event-name"
          name="name"
          type="text"
          required
          maxLength={120}
          placeholder="Contoh: Gathering Akhir Tahun 2026"
          className={inputClass}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event-date" className="mb-1.5 block text-sm font-medium text-zinc-300">
            Tanggal
          </label>
          <input
            id="event-date"
            name="eventDate"
            type="date"
            required
            value={eventDate}
            onChange={(event) => setEventDate(event.target.value)}
            onClick={(event) => {
              // buka kalender native saat field diklik (di browser yang mendukung showPicker)
              const input = event.currentTarget
              if (typeof input.showPicker === 'function') {
                try {
                  input.showPicker()
                } catch {
                  // abaikan — browser tetap menampilkan picker native lewat klik biasa
                }
              }
            }}
            className={`${inputClass} [color-scheme:dark]`}
          />
        </div>
        <div>
          <label htmlFor="event-location" className="mb-1.5 block text-sm font-medium text-zinc-300">
            Lokasi (opsional)
          </label>
          <input
            id="event-location"
            name="location"
            type="text"
            placeholder="Contoh: Aula Utama"
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label htmlFor="event-description" className="mb-1.5 block text-sm font-medium text-zinc-300">
          Deskripsi (opsional)
        </label>
        <textarea
          id="event-description"
          name="description"
          rows={2}
          placeholder="Catatan singkat untuk peserta..."
          className={inputClass}
        />
      </div>
      {state.error ? (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-300 active:scale-[0.98] disabled:opacity-60"
      >
        {pending ? 'Menyimpan...' : 'Buat Event'}
      </button>
    </form>
  )
}
