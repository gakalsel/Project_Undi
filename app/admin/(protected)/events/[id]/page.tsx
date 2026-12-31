import Link from 'next/link'
import { notFound } from 'next/navigation'
import { toggleCheckinAction } from '@/app/actions/events'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { ParticipantsTable } from '@/components/ParticipantsTable'
import { formatEventDate } from '@/lib/format'
import { qrDataUrl } from '@/lib/qr'
import { getEventById, getEventStats, listParticipants } from '@/lib/queries'
import { getAppUrl } from '@/lib/url'

export default async function EventDashboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const event = await getEventById(id)
  if (!event) notFound()

  const [stats, appUrl, participants] = await Promise.all([
    getEventStats(event.id),
    getAppUrl(),
    listParticipants(event.id),
  ])
  const checkinUrl = `${appUrl}/e/${event.slug}`
  const qr = await qrDataUrl(checkinUrl)

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <Link href="/admin" className="text-sm text-zinc-400 transition hover:text-amber-300">
          ← Semua Event
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white">{event.name}</h1>
            <p className="text-sm text-zinc-400">{formatEventDate(event.event_date)}</p>
            {event.location ? <p className="text-sm text-zinc-400">{event.location}</p> : null}
            {event.description ? <p className="mt-1 max-w-2xl text-sm text-zinc-300">{event.description}</p> : null}
          </div>
          <form action={toggleCheckinAction}>
            <input type="hidden" name="eventId" value={event.id} />
            <input type="hidden" name="open" value={event.checkin_open ? 'false' : 'true'} />
            <button
              type="submit"
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
            >
              {event.checkin_open ? 'Tutup Absen' : 'Buka Absen'}
            </button>
          </form>
        </div>
        <p className="text-sm">
          {event.checkin_open ? (
            <span className="text-emerald-400">Absen sedang dibuka</span>
          ) : (
            <span className="text-red-400">Absen sedang ditutup</span>
          )}
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-400">Peserta</p>
          <p className="text-3xl font-semibold text-white">{stats.participants}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-400">Pemenang</p>
          <p className="text-3xl font-semibold text-white">{stats.winners}</p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
          <p className="text-sm text-zinc-400">Sisa di kolam</p>
          <p className="text-3xl font-semibold text-amber-300">{stats.remaining}</p>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="mb-4 text-lg font-semibold text-amber-300">QR Absen</h2>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR absen ${event.name}`} className="h-44 w-44 rounded-xl bg-white p-2" />
          <div className="space-y-3">
            <p className="text-sm text-zinc-300">Peserta scan QR ini untuk absen (isi NRP dan nama):</p>
            <p className="break-all rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-300">
              {checkinUrl}
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyLinkButton text={checkinUrl} />
              <Link
                href={`/admin/events/${event.id}/poster`}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
              >
                Poster A4
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="mb-4 text-lg font-semibold text-amber-300">Daftar Peserta</h2>
        <ParticipantsTable participants={participants} />
      </section>
    </div>
  )
}
