'use client'

import { useActionState, useState } from 'react'
import { createEventAction, type CreateEventState } from '@/app/actions/events'
import { todayIsoDate } from '@/lib/format'

const initialState: CreateEventState = {}

const inputClass =
  'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white outline-none focus:border-amber-400'

export function CreateEventForm() {
  const [state, formAction, pending] = useActionState(createEventAction, initialState)
  const [eventDate, setEventDate] = useState<string>(() => todayIsoDate())

  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
      <h2 className="font-semibold text-amber-300">Buat Event</h2>
      <div>
        <label htmlFor="event-name" className="mb-1 block text-sm text-zinc-300">
          Nama event
        </label>
        <input id="event-name" name="name" type="text" required maxLength={120} className={inputClass} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event-date" className="mb-1 block text-sm text-zinc-300">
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
          <label htmlFor="event-location" className="mb-1 block text-sm text-zinc-300">
            Lokasi (opsional)
          </label>
          <input id="event-location" name="location" type="text" className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="event-description" className="mb-1 block text-sm text-zinc-300">
          Deskripsi (opsional)
        </label>
        <textarea id="event-description" name="description" rows={2} className={inputClass} />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-red-400">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-amber-400 px-4 py-2 font-semibold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-60"
      >
        {pending ? 'Menyimpan...' : 'Buat Event'}
      </button>
    </form>
  )
}
