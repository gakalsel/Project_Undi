import Link from 'next/link'
import { CreateEventForm } from '@/components/CreateEventForm'
import { formatEventDate } from '@/lib/format'
import { listEvents } from '@/lib/queries'

export default async function AdminHomePage() {
  const events = await listEvents()

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Event</h1>
      <CreateEventForm />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Daftar Event</h2>
        {events.length === 0 ? (
          <p className="text-sm text-zinc-400">Belum ada event. Buat event pertamamu di atas.</p>
        ) : (
          <ul className="space-y-3">
            {events.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
              >
                <div>
                  <p className="font-medium text-white">{event.name}</p>
                  <p className="text-sm text-zinc-400">
                    {formatEventDate(event.event_date)} · {event.participantCount} peserta · {event.winnerCount} pemenang
                  </p>
                </div>
                <Link
                  href={`/admin/events/${event.id}`}
                  prefetch={true}
                  className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300"
                >
                  Kelola
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
