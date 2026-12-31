import Link from 'next/link'
import { DeleteParticipantButton } from '@/components/DeleteParticipantButton'
import { formatDrawTime } from '@/lib/format'
import type { ParticipantPage } from '@/lib/queries'

export function ParticipantsTable({
  eventId,
  page,
  search,
}: {
  eventId: string
  page: ParticipantPage
  search: string
}) {
  const { rows, total, page: current, pageSize } = page
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const firstOnPage = total === 0 || rows.length === 0 ? 0 : (current - 1) * pageSize + 1
  const lastOnPage = (current - 1) * pageSize + rows.length

  const pageHref = (target: number) => {
    const params = new URLSearchParams()
    if (search) params.set('q', search)
    if (target > 1) params.set('page', String(target))
    const qs = params.toString()
    return `/admin/events/${eventId}${qs ? `?${qs}` : ''}#peserta`
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          method="get"
          action={`/admin/events/${eventId}`}
          className="flex flex-wrap items-center gap-2"
        >
          <div className="relative">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                clipRule="evenodd"
              />
            </svg>
            <input
              type="search"
              name="q"
              defaultValue={search}
              maxLength={50}
              placeholder="Cari NRP atau nama"
              aria-label="Cari peserta"
              className="w-60 rounded-xl border border-zinc-700/80 bg-zinc-950/90 py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-zinc-700 bg-zinc-950/60 px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
          >
            Cari
          </button>
          {search ? (
            <Link
              href={`/admin/events/${eventId}#peserta`}
              className="rounded-lg px-2.5 py-1.5 text-sm text-zinc-400 transition hover:bg-zinc-800 hover:text-amber-300"
            >
              Reset
            </Link>
          ) : null}
        </form>
        <p className="text-xs text-zinc-400">
          {total === 0 ? 'Tidak ada peserta.' : `Menampilkan ${firstOnPage}–${lastOnPage} dari ${total} peserta`}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-6 text-center">
          <p className="text-sm text-zinc-400">
            {search ? `Tidak ada peserta yang cocok dengan "${search}".` : 'Belum ada peserta.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-800/80">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-950/80 text-xs uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">NRP</th>
                <th className="px-3.5 py-2.5 font-medium">Nama</th>
                <th className="px-3.5 py-2.5 font-medium">Waktu absen</th>
                <th className="px-3.5 py-2.5 font-medium">Status</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {rows.map((participant) => (
                <tr key={participant.id} className="transition hover:bg-zinc-800/30">
                  <td className="px-3.5 py-2.5 font-mono text-zinc-200">{participant.nrp}</td>
                  <td className="px-3.5 py-2.5 font-medium text-white">{participant.name}</td>
                  <td className="px-3.5 py-2.5 whitespace-nowrap text-zinc-400">
                    {formatDrawTime(participant.createdAt)}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {participant.wonDrawNumber === null ? (
                      <span className="inline-flex rounded-full border border-zinc-700/80 bg-zinc-800/60 px-2.5 py-0.5 text-xs text-zinc-300">
                        Peserta
                      </span>
                    ) : participant.wonVoided ? (
                      <span className="inline-flex rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-0.5 text-xs font-medium text-red-300">
                        Hangus · Undian #{participant.wonDrawNumber}
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                        Pemenang Undian #{participant.wonDrawNumber}
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {participant.wonDrawNumber === null ? (
                      <DeleteParticipantButton participantId={participant.id} name={participant.name} />
                    ) : (
                      <span className="text-xs text-zinc-600">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 ? (
        <nav aria-label="Halaman peserta" className="flex items-center justify-between gap-2 pt-1 text-sm">
          {current > 1 ? (
            <Link
              href={pageHref(current - 1)}
              className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-1.5 text-zinc-200 transition hover:border-amber-400/60 hover:text-amber-300"
            >
              ← Sebelumnya
            </Link>
          ) : (
            <span className="rounded-lg border border-zinc-800/40 px-3 py-1.5 text-zinc-600">← Sebelumnya</span>
          )}
          <span className="text-xs text-zinc-400">{`Halaman ${current} / ${totalPages}`}</span>
          {current < totalPages ? (
            <Link
              href={pageHref(current + 1)}
              className="rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-1.5 text-zinc-200 transition hover:border-amber-400/60 hover:text-amber-300"
            >
              Berikutnya →
            </Link>
          ) : (
            <span className="rounded-lg border border-zinc-800/40 px-3 py-1.5 text-zinc-600">Berikutnya →</span>
          )}
        </nav>
      ) : null}
    </div>
  )
}
