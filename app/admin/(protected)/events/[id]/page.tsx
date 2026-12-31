import Link from 'next/link'
import { notFound } from 'next/navigation'
import { toggleCheckinAction } from '@/app/actions/events'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { DrawPanel } from '@/components/DrawPanel'
import { MarkRevealedButton } from '@/components/MarkRevealedButton'
import { ParticipantsTable } from '@/components/ParticipantsTable'
import { UndoDrawButton } from '@/components/UndoDrawButton'
import { formatDrawTime, formatEventDate } from '@/lib/format'
import { qrDataUrl } from '@/lib/qr'
import { getEventById, getEventStats, listDraws, listParticipants } from '@/lib/queries'
import { getAppUrl } from '@/lib/url'
import { isUuid } from '@/lib/validation'

export default async function EventDashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  if (!isUuid(id)) notFound()

  const search = typeof query.q === 'string' ? query.q.slice(0, 100) : ''
  const parsedPage = typeof query.page === 'string' ? Number.parseInt(query.page, 10) : 1
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1

  // Semua query awal dijalankan paralel supaya dashboard cepat tampil.
  const [event, stats, appUrl, participantPage, draws] = await Promise.all([
    getEventById(id),
    getEventStats(id),
    getAppUrl(),
    listParticipants(id, { page, search }),
    listDraws(id),
  ])
  if (!event) notFound()

  const checkinUrl = `${appUrl}/e/${event.slug}`
  const qr = await qrDataUrl(checkinUrl)
  const latestDrawNumber = draws.length > 0 ? draws[draws.length - 1].drawNumber : null

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <Link href="/admin" prefetch={true} className="text-sm text-zinc-400 transition hover:text-amber-300">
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

      <DrawPanel eventId={event.id} remaining={stats.remaining} />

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
        <h2 className="mb-4 text-lg font-semibold text-amber-300">Riwayat Gacha</h2>
        {draws.length === 0 ? (
          <p className="text-sm text-zinc-400">Belum ada gacha.</p>
        ) : (
          <div className="space-y-4">
            {draws.map((draw) => (
              <article key={draw.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">Gacha #{draw.drawNumber}</h3>
                    <p className="text-xs text-zinc-400">
                      {formatDrawTime(draw.createdAt)} · {draw.winnerCount} pemenang
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {draw.revealedAt === null ? (
                      <>
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300">
                          Belum ditampilkan
                        </span>
                        <MarkRevealedButton drawId={draw.id} />
                      </>
                    ) : null}
                    {draw.drawNumber === latestDrawNumber ? (
                      <UndoDrawButton eventId={event.id} drawNumber={draw.drawNumber} />
                    ) : null}
                  </div>
                </div>
                <ol className="mt-3 space-y-1.5">
                  {draw.winners.map((winner) => (
                    <li key={winner.position} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className="w-8 shrink-0 text-zinc-500">#{winner.position}</span>
                      <span className="font-mono text-zinc-300">{winner.nrp}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-white">{winner.name}</span>
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="peserta" className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="mb-4 text-lg font-semibold text-amber-300">Daftar Peserta</h2>
        <ParticipantsTable eventId={event.id} page={participantPage} search={search} />
      </section>
    </div>
  )
}
