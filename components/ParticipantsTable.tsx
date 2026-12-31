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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form
          method="get"
          action={`/admin/events/${eventId}`}
          className="flex flex-wrap items-center gap-2"
        >
          <input
            type="search"
            name="q"
            defaultValue={search}
            maxLength={50}
            placeholder="Cari NRP atau nama"
            aria-label="Cari peserta"
            className="w-56 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-sm text-white outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
          >
            Cari
          </button>
          {search ? (
            <Link
              href={`/admin/events/${eventId}#peserta`}
              className="text-sm text-zinc-400 transition hover:text-amber-300"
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
        <p className="text-sm text-zinc-400">
          {search ? `Tidak ada peserta yang cocok dengan "${search}".` : 'Belum ada peserta.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-zinc-500">
              <tr>
                <th className="px-3 py-2 font-medium">NRP</th>
                <th className="px-3 py-2 font-medium">Nama</th>
                <th className="px-3 py-2 font-medium">Waktu absen</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((participant) => (
                <tr key={participant.id} className="border-t border-zinc-800">
                  <td className="px-3 py-2 font-mono text-zinc-200">{participant.nrp}</td>
                  <td className="px-3 py-2 text-white">{participant.name}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-zinc-400">
                    {formatDrawTime(participant.createdAt)}
                  </td>
                  <td className="px-3 py-2">
                    {participant.wonDrawNumber === null ? (
                      <span className="text-zinc-300">Peserta</span>
                    ) : (
                      <span className="text-amber-300">Pemenang Gacha #{participant.wonDrawNumber}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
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
        <nav aria-label="Halaman peserta" className="flex items-center justify-between gap-2 text-sm">
          {current > 1 ? (
            <Link href={pageHref(current - 1)} className="text-zinc-200 transition hover:text-amber-300">
              ← Sebelumnya
            </Link>
          ) : (
            <span className="text-zinc-600">← Sebelumnya</span>
          )}
          <span className="text-zinc-400">{`Halaman ${current} / ${totalPages}`}</span>
          {current < totalPages ? (
            <Link href={pageHref(current + 1)} className="text-zinc-200 transition hover:text-amber-300">
              Berikutnya →
            </Link>
          ) : (
            <span className="text-zinc-600">Berikutnya →</span>
          )}
        </nav>
      ) : null}
    </div>
  )
}
