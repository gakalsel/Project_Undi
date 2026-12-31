import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EventTabs } from '@/components/EventTabs'
import { formatEventDate } from '@/lib/format'
import { getEventBySlug, getPublicWinners } from '@/lib/queries'

// Halaman publik di-cache ISR (CDN) supaya ribuan scan QR serentak tidak
// membebani server/database. Perubahan penting (buka/tutup absen, pemenang
// ditampilkan, undo) memanggil revalidatePath('/e/<slug>') dari aksi admin.
export const revalidate = 30

// generateStaticParams wajib ada agar dynamic route memakai ISR; array kosong
// berarti tidak ada halaman yang di-prerender saat build — halaman dibuat saat
// pertama diminta lalu di-cache (dynamicParams default true).
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return []
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const event = await getEventBySlug(slug)
  return { title: event ? `${event.name} — Project Undi` : 'Project Undi' }
}

export default async function PublicEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const event = await getEventBySlug(slug)
  if (!event) notFound()

  const winners = await getPublicWinners(event.id)

  return (
    <main className="relative min-h-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-amber-500/10 blur-3xl"
      />
      <div className="relative mx-auto max-w-xl space-y-6 px-4 py-8">
        <header className="space-y-2.5 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-amber-300">
            Undian Event
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">{event.name}</h1>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-zinc-300">
            <span>{formatEventDate(event.event_date)}</span>
            {event.location ? (
              <>
                <span className="text-zinc-600">•</span>
                <span className="text-zinc-400">{event.location}</span>
              </>
            ) : null}
          </div>
          {event.description ? (
            <p className="mx-auto max-w-md pt-0.5 text-sm leading-relaxed text-zinc-400">{event.description}</p>
          ) : null}
        </header>

        <EventTabs slug={event.slug} checkinOpen={event.checkin_open} winners={winners} />

        <p className="text-center text-xs text-zinc-600">Project Undi</p>
      </div>
    </main>
  )
}
