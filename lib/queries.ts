import 'server-only'
import { createServerSupabase } from '@/lib/supabase'
import type { DrawWinner, PublicDraw } from '@/lib/types'
import { sanitizeSearchQuery } from '@/lib/validation'

export type EventRow = {
  id: string
  name: string
  event_date: string
  location: string | null
  description: string | null
  slug: string
  checkin_open: boolean
  created_at: string
}

export type EventWithCounts = EventRow & { participantCount: number; winnerCount: number }

export type EventStats = { participants: number; winners: number; remaining: number; draws: number }

export type ParticipantRow = {
  id: string
  nrp: string
  name: string
  createdAt: string
  wonDrawNumber: number | null
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function listEvents(): Promise<EventWithCounts[]> {
  const supabase = createServerSupabase()
  const { data, error } = await supabase.from('events').select('*').order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  const events = (data ?? []) as EventRow[]

  // Hitung per event memakai count exact (tidak terpotong batas 1000 baris PostgREST).
  return Promise.all(
    events.map(async (event) => {
      const [participantsRes, winnersRes] = await Promise.all([
        supabase.from('participants').select('*', { count: 'exact', head: true }).eq('event_id', event.id),
        supabase.from('winners').select('*', { count: 'exact', head: true }).eq('event_id', event.id),
      ])
      if (participantsRes.error) throw new Error(participantsRes.error.message)
      if (winnersRes.error) throw new Error(winnersRes.error.message)
      return {
        ...event,
        participantCount: participantsRes.count ?? 0,
        winnerCount: winnersRes.count ?? 0,
      }
    }),
  )
}

export async function getEventById(id: string): Promise<EventRow | null> {
  if (!UUID_PATTERN.test(id)) return null
  const supabase = createServerSupabase()
  const { data, error } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as EventRow | null) ?? null
}

export async function getEventBySlug(slug: string): Promise<EventRow | null> {
  if (!slug) return null
  const supabase = createServerSupabase()
  const { data, error } = await supabase.from('events').select('*').eq('slug', slug).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as EventRow | null) ?? null
}

async function fetchWinnersByDraw(
  supabase: ReturnType<typeof createServerSupabase>,
  drawIds: string[],
): Promise<Map<string, DrawWinner[]>> {
  const result = new Map<string, DrawWinner[]>()
  if (drawIds.length === 0) return result

  const { data: winnerRows, error: winnersError } = await supabase
    .from('winners')
    .select('draw_id, position, participant_id')
    .in('draw_id', drawIds)
    .order('position', { ascending: true })
  if (winnersError) throw new Error(winnersError.message)

  const participantIds = [...new Set((winnerRows ?? []).map((w) => w.participant_id))]
  const { data: participantRows, error: participantsError } = await supabase
    .from('participants')
    .select('id, nrp, name')
    .in('id', participantIds)
  if (participantsError) throw new Error(participantsError.message)

  const participantById = new Map<string, { nrp: string; name: string }>()
  for (const p of participantRows ?? []) participantById.set(p.id, { nrp: p.nrp, name: p.name })

  for (const w of winnerRows ?? []) {
    const participant = participantById.get(w.participant_id)
    if (!participant) continue
    const list = result.get(w.draw_id) ?? []
    list.push({ position: w.position, nrp: participant.nrp, name: participant.name })
    result.set(w.draw_id, list)
  }

  for (const [drawId, list] of result) {
    result.set(
      drawId,
      list.sort((a, b) => a.position - b.position),
    )
  }
  return result
}

export async function getPublicWinners(eventId: string): Promise<PublicDraw[]> {
  const supabase = createServerSupabase()
  const { data: draws, error: drawsError } = await supabase
    .from('draws')
    .select('id, draw_number')
    .eq('event_id', eventId)
    .not('revealed_at', 'is', null)
    .order('draw_number', { ascending: true })
  if (drawsError) throw new Error(drawsError.message)

  const drawRows = (draws ?? []) as { id: string; draw_number: number }[]
  if (drawRows.length === 0) return []

  const winnersByDraw = await fetchWinnersByDraw(
    supabase,
    drawRows.map((draw) => draw.id),
  )

  return drawRows.map((draw) => ({
    drawNumber: draw.draw_number,
    winners: winnersByDraw.get(draw.id) ?? [],
  }))
}

export type AdminDraw = {
  id: string
  drawNumber: number
  winnerCount: number
  createdAt: string
  revealedAt: string | null
  winners: DrawWinner[]
}

export async function listDraws(eventId: string): Promise<AdminDraw[]> {
  const supabase = createServerSupabase()
  const { data: draws, error: drawsError } = await supabase
    .from('draws')
    .select('id, draw_number, winner_count, created_at, revealed_at')
    .eq('event_id', eventId)
    .order('draw_number', { ascending: true })
  if (drawsError) throw new Error(drawsError.message)

  const drawRows = (draws ?? []) as {
    id: string
    draw_number: number
    winner_count: number
    created_at: string
    revealed_at: string | null
  }[]
  if (drawRows.length === 0) return []

  const winnersByDraw = await fetchWinnersByDraw(
    supabase,
    drawRows.map((draw) => draw.id),
  )

  return drawRows.map((draw) => ({
    id: draw.id,
    drawNumber: draw.draw_number,
    winnerCount: draw.winner_count,
    createdAt: draw.created_at,
    revealedAt: draw.revealed_at,
    winners: winnersByDraw.get(draw.id) ?? [],
  }))
}

export const PARTICIPANTS_PAGE_SIZE = 50

export type ParticipantPage = {
  rows: ParticipantRow[]
  total: number
  page: number
  pageSize: number
}

/**
 * Daftar peserta untuk dashboard admin: dipaginasi (50/halaman) dan bisa dicari
 * berdasarkan NRP/nama, supaya event dengan ribuan peserta tidak menarik semua
 * baris sekaligus (PostgREST juga membatasi 1000 baris per query).
 */
export async function listParticipants(
  eventId: string,
  options: { page?: number; search?: string } = {},
): Promise<ParticipantPage> {
  const supabase = createServerSupabase()
  const page =
    Number.isInteger(options.page) && (options.page ?? 0) > 0 ? (options.page as number) : 1
  const search = sanitizeSearchQuery(options.search ?? '')
  const from = (page - 1) * PARTICIPANTS_PAGE_SIZE
  const to = from + PARTICIPANTS_PAGE_SIZE - 1

  let query = supabase
    .from('participants')
    .select('id, nrp, name, created_at', { count: 'exact' })
    .eq('event_id', eventId)
  if (search) query = query.or(`nrp.ilike.%${search}%,name.ilike.%${search}%`)

  const { data, count, error } = await query
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .range(from, to)
  if (error) throw new Error(error.message)

  const partRows = (data ?? []) as { id: string; nrp: string; name: string; created_at: string }[]
  const total = count ?? 0
  const ids = partRows.map((p) => p.id)

  const wonBy = new Map<string, number>()
  if (ids.length > 0) {
    const { data: winnerRows, error: winnersError } = await supabase
      .from('winners')
      .select('participant_id, draws(draw_number)')
      .in('participant_id', ids)
    if (winnersError) throw new Error(winnersError.message)
    for (const row of winnerRows ?? []) {
      const draw = Array.isArray(row.draws) ? row.draws[0] : row.draws
      if (draw) wonBy.set(row.participant_id, draw.draw_number)
    }
  }

  return {
    rows: partRows.map((p) => ({
      id: p.id,
      nrp: p.nrp,
      name: p.name,
      createdAt: p.created_at,
      wonDrawNumber: wonBy.get(p.id) ?? null,
    })),
    total,
    page,
    pageSize: PARTICIPANTS_PAGE_SIZE,
  }
}

export async function getEventStats(eventId: string): Promise<EventStats> {
  const supabase = createServerSupabase()
  const [participantsRes, winnersRes, drawsRes] = await Promise.all([
    supabase.from('participants').select('*', { count: 'exact', head: true }).eq('event_id', eventId),
    supabase.from('winners').select('*', { count: 'exact', head: true }).eq('event_id', eventId),
    supabase.from('draws').select('*', { count: 'exact', head: true }).eq('event_id', eventId),
  ])
  if (participantsRes.error) throw new Error(participantsRes.error.message)
  if (winnersRes.error) throw new Error(winnersRes.error.message)
  if (drawsRes.error) throw new Error(drawsRes.error.message)

  const participants = participantsRes.count ?? 0
  const winners = winnersRes.count ?? 0
  return {
    participants,
    winners,
    remaining: Math.max(participants - winners, 0),
    draws: drawsRes.count ?? 0,
  }
}
