import 'server-only'
import { createServerSupabase } from '@/lib/supabase'
import type { DrawWinner, PublicDraw } from '@/lib/types'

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
  const [eventsRes, participantsRes, winnersRes] = await Promise.all([
    supabase.from('events').select('*').order('created_at', { ascending: false }),
    supabase.from('participants').select('event_id'),
    supabase.from('winners').select('event_id'),
  ])
  if (eventsRes.error) throw new Error(eventsRes.error.message)
  if (participantsRes.error) throw new Error(participantsRes.error.message)
  if (winnersRes.error) throw new Error(winnersRes.error.message)

  const participantCounts = new Map<string, number>()
  for (const row of participantsRes.data ?? []) {
    participantCounts.set(row.event_id, (participantCounts.get(row.event_id) ?? 0) + 1)
  }
  const winnerCounts = new Map<string, number>()
  for (const row of winnersRes.data ?? []) {
    winnerCounts.set(row.event_id, (winnerCounts.get(row.event_id) ?? 0) + 1)
  }

  return ((eventsRes.data ?? []) as EventRow[]).map((event) => ({
    ...event,
    participantCount: participantCounts.get(event.id) ?? 0,
    winnerCount: winnerCounts.get(event.id) ?? 0,
  }))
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

export async function listParticipants(eventId: string): Promise<ParticipantRow[]> {
  const supabase = createServerSupabase()
  const [participantsRes, winnersRes] = await Promise.all([
    supabase
      .from('participants')
      .select('id, nrp, name, created_at')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true }),
    supabase.from('winners').select('participant_id, draws(draw_number)').eq('event_id', eventId),
  ])
  if (participantsRes.error) throw new Error(participantsRes.error.message)
  if (winnersRes.error) throw new Error(winnersRes.error.message)

  const wonBy = new Map<string, number>()
  for (const row of winnersRes.data ?? []) {
    const draw = Array.isArray(row.draws) ? row.draws[0] : row.draws
    if (draw) wonBy.set(row.participant_id, draw.draw_number)
  }

  return ((participantsRes.data ?? []) as { id: string; nrp: string; name: string; created_at: string }[]).map((p) => ({
    id: p.id,
    nrp: p.nrp,
    name: p.name,
    createdAt: p.created_at,
    wonDrawNumber: wonBy.get(p.id) ?? null,
  }))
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
