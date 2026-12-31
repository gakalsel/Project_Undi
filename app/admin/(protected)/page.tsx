import Link from 'next/link'
import { CreateEventForm } from '@/components/CreateEventForm'
import { formatEventDate } from '@/lib/format'
import { listEvents } from '@/lib/queries'

export default async function AdminHomePage() {
  const events = await listEvents()

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Event</h1>
        <p className="mt-1 text-sm text-zinc-400">Buat event baru atau pilih event untuk mengelola absen dan undian.</p>
      </div>

      <CreateEventForm />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Daftar Event</h2>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-0.5 text-xs text-zinc-400">
            {events.length} event
          </span>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 p-8 text-center">
            <p className="text-sm text-zinc-400">Belum ada event. Buat event pertamamu di atas.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {events.map((event) => (
              <li
                key={event.id}
                className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-4 transition hover:border-amber-500/40 hover:bg-zinc-900"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-semibold text-white">{event.name}</p>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        event.checkin_open
                          ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border border-zinc-700 bg-zinc-800/80 text-zinc-400'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          event.checkin_open ? 'bg-emerald-400' : 'bg-zinc-500'
                        }`}
                      />
                      {event.checkin_open ? 'Absen Buka' : 'Absen Tutup'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                    <span>{formatEventDate(event.event_date)}</span>
                    <span className="text-zinc-700">•</span>
                    <span className="tabular-nums text-zinc-300">{event.participantCount} peserta</span>
                    <span className="text-zinc-700">•</span>
                    <span className="tabular-nums text-amber-300">{event.winnerCount} pemenang</span>
                  </div>
                </div>
                <Link
                  href={`/admin/events/${event.id}`}
                  prefetch={true}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition hover:bg-amber-300 active:scale-[0.98]"
                >
                  Kelola
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
