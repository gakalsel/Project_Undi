import Link from 'next/link'
import { notFound } from 'next/navigation'
import { toggleCheckinAction } from '@/app/actions/events'
import { CopyLinkButton } from '@/components/CopyLinkButton'
import { DrawPanel } from '@/components/DrawPanel'
import { MarkRevealedButton } from '@/components/MarkRevealedButton'
import { ParticipantsTable } from '@/components/ParticipantsTable'
import { UndoDrawButton } from '@/components/UndoDrawButton'
import { VoidWinnerButton } from '@/components/VoidWinnerButton'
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
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/admin"
          prefetch={true}
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-amber-300"
        >
          ← Semua Event
        </Link>

        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-5 shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-white">{event.name}</h1>
                {event.checkin_open ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Absen sedang dibuka
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                    Absen sedang ditutup
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4 text-zinc-500">
                    <path
                      fillRule="evenodd"
                      d="M5.75 2a.75.75 0 0 1 .75.75V4h7V2.75a.75.75 0 0 1 1.5 0V4h.25A2.75 2.75 0 0 1 18 6.75v8.5A2.75 2.75 0 0 1 15.25 18H4.75A2.75 2.75 0 0 1 2 15.25v-8.5A2.75 2.75 0 0 1 4.75 4H5V2.75A.75.75 0 0 1 5.75 2Zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75Z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {formatEventDate(event.event_date)}
                </span>
                {event.location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4 text-zinc-500">
                      <path
                        fillRule="evenodd"
                        d="m9.69 18.933.003.001C9.89 19.02 10 19 10 19s.11.02.308-.066l.002-.001.006-.003.018-.008a5.741 5.741 0 0 0 .281-.14c.186-.096.446-.24.757-.433.62-.384 1.445-.966 2.274-1.765C15.302 14.988 17 12.493 17 9A7 7 0 1 0 3 9c0 3.492 1.698 5.988 3.355 7.584a13.731 13.731 0 0 0 2.273 1.765 11.842 11.842 0 0 0 .976.544l.062.029.018.008.006.003ZM10 11.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {event.location}
                  </span>
                ) : null}
              </div>

              {event.description ? (
                <p className="max-w-2xl pt-0.5 text-sm leading-relaxed text-zinc-300">{event.description}</p>
              ) : null}
            </div>

            <form action={toggleCheckinAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <input type="hidden" name="open" value={event.checkin_open ? 'false' : 'true'} />
              <button
                type="submit"
                className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
                  event.checkin_open
                    ? 'border-zinc-700 bg-zinc-950/60 text-zinc-200 hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-200'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400 hover:bg-emerald-500/20'
                }`}
              >
                {event.checkin_open ? 'Tutup Absen' : 'Buka Absen'}
              </button>
            </form>
          </div>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">Peserta</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-white">{stats.participants}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">Pemenang</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-white">{stats.winners}</p>
        </div>
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">Hangus</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-red-300">{stats.forfeited}</p>
        </div>
        <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 via-zinc-900/80 to-zinc-900 p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-amber-300/80">Sisa di kolam</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-amber-300">{stats.remaining}</p>
        </div>
      </section>

      {stats.forfeited > 0 ? (
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm text-amber-200/90">
          {`Ada ${stats.forfeited} pemenang hangus (tidak hadir). Slotnya bisa diundi ulang: isi jumlah pemenang yang dicari di panel Undian lalu tekan "Mulai Undian".`}
        </p>
      ) : null}

      <DrawPanel eventId={event.id} remaining={stats.remaining} />

      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-5 shadow-lg">
        <h2 className="mb-4 text-lg font-semibold text-amber-300">QR Absen</h2>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="w-fit rounded-2xl border border-zinc-700/70 bg-white p-2.5 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={`QR absen ${event.name}`} className="h-40 w-40 rounded-lg" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-sm text-zinc-300">Peserta scan QR ini untuk absen (isi NRP dan nama):</p>
            <p className="break-all rounded-xl border border-zinc-800 bg-zinc-950/90 px-3.5 py-2.5 font-mono text-xs text-zinc-300">
              {checkinUrl}
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyLinkButton text={checkinUrl} />
              <Link
                href={`/admin/events/${event.id}/poster`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950/60 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
              >
                <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4">
                  <path
                    fillRule="evenodd"
                    d="M5 2.75C5 1.784 5.784 1 6.75 1h6.5c.966 0 1.75.784 1.75 1.75v3.552c.377.046.752.097 1.126.153A2.212 2.212 0 0 1 18 8.653v4.097A2.25 2.25 0 0 1 15.75 15h-.241l.305 1.984A1.75 1.75 0 0 1 14.084 19H5.915a1.75 1.75 0 0 1-1.73-2.016L4.492 15H4.25A2.25 2.25 0 0 1 2 12.75V8.653c0-1.082.775-2.034 1.874-2.198.374-.056.75-.107 1.126-.153V2.75Zm1.5 0v3.379a49.71 49.71 0 0 1 7 0V2.75a.25.25 0 0 0-.25-.25h-6.5a.25.25 0 0 0-.25.25Zm-1.74 14.138a.25.25 0 0 0 .248.212h8.168a.25.25 0 0 0 .248-.212L13.792 13H6.208l-.448 3.888ZM15 9.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"
                    clipRule="evenodd"
                  />
                </svg>
                Poster A4
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-5 shadow-lg">
        <h2 className="mb-4 text-lg font-semibold text-amber-300">Riwayat Undian</h2>
        {draws.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-6 text-center">
            <p className="text-sm text-zinc-400">Belum ada undian.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {draws.map((draw) => (
              <article key={draw.id} className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-white">Undian #{draw.drawNumber}</h3>
                    <p className="text-xs text-zinc-400">
                      {formatDrawTime(draw.createdAt)} · {draw.activeWinnerCount} pemenang
                      {draw.winners.length - draw.activeWinnerCount > 0
                        ? ` · ${draw.winners.length - draw.activeWinnerCount} hangus`
                        : ''}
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
                <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                  {draw.winners.map((winner) => (
                    <li
                      key={winner.id}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm ${
                        winner.voided
                          ? 'border-red-500/20 bg-red-950/20'
                          : 'border-zinc-800/80 bg-zinc-900/60'
                      }`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-semibold text-amber-300">
                        {winner.position}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate font-medium ${
                            winner.voided ? 'text-zinc-400 line-through' : 'text-white'
                          }`}
                        >
                          {winner.name}
                        </p>
                        <p className="truncate font-mono text-xs text-zinc-400">{winner.nrp}</p>
                      </div>
                      {winner.voided ? (
                        <span className="shrink-0 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-300">
                          Hangus
                        </span>
                      ) : null}
                      <VoidWinnerButton
                        winnerId={winner.id}
                        name={winner.name}
                        nrp={winner.nrp}
                        voided={winner.voided}
                      />
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="peserta" className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 p-5 shadow-lg">
        <h2 className="mb-4 text-lg font-semibold text-amber-300">Daftar Peserta</h2>
        <ParticipantsTable eventId={event.id} page={participantPage} search={search} />
      </section>
    </div>
  )
}
