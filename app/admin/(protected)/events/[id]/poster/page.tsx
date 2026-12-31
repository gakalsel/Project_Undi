import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PrintButton } from '@/components/PrintButton'
import { formatEventDate } from '@/lib/format'
import { qrDataUrl } from '@/lib/qr'
import { getEventById } from '@/lib/queries'
import { getAppUrl } from '@/lib/url'

export default async function PosterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const event = await getEventById(id)
  if (!event) notFound()

  const appUrl = await getAppUrl()
  const checkinUrl = `${appUrl}/e/${event.slug}`
  const qr = await qrDataUrl(checkinUrl)

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/events/${event.id}`}
          prefetch={true}
          className="text-sm text-zinc-400 transition hover:text-amber-300"
        >
          ← Kembali ke dashboard
        </Link>
        <PrintButton />
      </div>

      <div className="poster flex min-h-[273mm] w-full flex-col items-center justify-between gap-8 rounded-2xl border-4 border-amber-400 bg-white px-10 py-12 text-center text-zinc-900 print:min-h-0 print:rounded-none print:px-6 print:py-8">
        <div className="space-y-3">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-amber-600">Undian Event</p>
          <h1 className="text-4xl font-black leading-tight text-zinc-900 sm:text-5xl print:text-4xl">{event.name}</h1>
          <p className="text-xl font-semibold text-zinc-700">{formatEventDate(event.event_date)}</p>
          {event.location ? <p className="text-base text-zinc-600">{event.location}</p> : null}
        </div>

        <div className="rounded-3xl border-2 border-dashed border-amber-500 p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR absen ${event.name}`} className="h-[300px] w-[300px] print:h-[290px] print:w-[290px]" />
        </div>

        <div className="space-y-2">
          <p className="text-3xl font-black text-zinc-900">Scan QR untuk absen</p>
          <p className="text-lg text-zinc-700">Isi NRP dan nama</p>
        </div>

        <p className="max-w-full break-all font-mono text-xs text-zinc-500">{checkinUrl}</p>
      </div>
    </div>
  )
}
