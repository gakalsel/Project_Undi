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
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-xl space-y-6 px-4 py-8">
        <header className="space-y-1 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">Undian Event</p>
          <h1 className="text-3xl font-bold text-white">{event.name}</h1>
          <p className="text-zinc-300">{formatEventDate(event.event_date)}</p>
          {event.location ? <p className="text-sm text-zinc-400">{event.location}</p> : null}
          {event.description ? <p className="mt-2 text-sm text-zinc-300">{event.description}</p> : null}
        </header>

        <EventTabs slug={event.slug} checkinOpen={event.checkin_open} winners={winners} />

        <p className="text-center text-xs text-zinc-600">Project Undi</p>
      </div>
    </main>
  )
}
