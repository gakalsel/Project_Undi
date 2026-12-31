import { DeleteParticipantButton } from '@/components/DeleteParticipantButton'
import { formatDrawTime } from '@/lib/format'
import type { ParticipantRow } from '@/lib/queries'

export function ParticipantsTable({ participants }: { participants: ParticipantRow[] }) {
  if (participants.length === 0) {
    return <p className="text-sm text-zinc-400">Belum ada peserta.</p>
  }

  return (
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
          {participants.map((participant) => (
            <tr key={participant.id} className="border-t border-zinc-800">
              <td className="px-3 py-2 font-mono text-zinc-200">{participant.nrp}</td>
              <td className="px-3 py-2 text-white">{participant.name}</td>
              <td className="px-3 py-2 whitespace-nowrap text-zinc-400">{formatDrawTime(participant.createdAt)}</td>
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
  )
}
