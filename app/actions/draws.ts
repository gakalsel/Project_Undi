'use server'

import { revalidatePath } from 'next/cache'
import { isAdminSessionValid } from '@/lib/auth'
import { drawErrorMessage, parseDrawErrorCode, type DrawErrorCode } from '@/lib/errors'
import { createServerSupabase } from '@/lib/supabase'
import type { DrawWinner } from '@/lib/types'

export type PerformDrawResult =
  | { ok: true; drawId: string; drawNumber: number; winners: DrawWinner[] }
  | { ok: false; code: DrawErrorCode; message: string }

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function revalidateEventPaths(eventId: string): Promise<void> {
  revalidatePath(`/admin/events/${eventId}`)
  try {
    const supabase = createServerSupabase()
    const { data } = await supabase.from('events').select('slug').eq('id', eventId).maybeSingle()
    if (data?.slug) revalidatePath(`/e/${data.slug}`)
  } catch {
    // kegagalan revalidate halaman publik tidak boleh menggagalkan aksi utama
  }
}

export async function performDrawAction(input: {
  eventId: string
  count: number
  requestId: string
}): Promise<PerformDrawResult> {
  if (!(await isAdminSessionValid())) {
    return { ok: false, code: 'UNAUTHORIZED', message: drawErrorMessage('UNAUTHORIZED') }
  }

  const { eventId, count, requestId } = input
  if (
    !UUID_PATTERN.test(eventId) ||
    !UUID_PATTERN.test(requestId) ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 1000
  ) {
    return { ok: false, code: 'INVALID_COUNT', message: drawErrorMessage('INVALID_COUNT') }
  }

  const supabase = createServerSupabase()
  const { data, error } = await supabase.rpc('perform_draw', {
    p_event_id: eventId,
    p_count: count,
    p_request_id: requestId,
  })

  if (error) {
    const code = parseDrawErrorCode(error.message)
    return { ok: false, code, message: drawErrorMessage(code) }
  }

  const rows = (data ?? []) as {
    draw_id: string
    draw_number: number
    position: number
    participant_id: string
    nrp: string
    name: string
  }[]
  if (rows.length === 0) {
    return { ok: false, code: 'UNKNOWN', message: drawErrorMessage('UNKNOWN') }
  }

  const winners: DrawWinner[] = rows
    .map((row) => ({ position: row.position, nrp: row.nrp, name: row.name }))
    .sort((a, b) => a.position - b.position)

  await revalidateEventPaths(eventId)
  return { ok: true, drawId: rows[0].draw_id, drawNumber: rows[0].draw_number, winners }
}

export async function markDrawRevealedAction(drawId: string): Promise<{ ok: boolean }> {
  if (!(await isAdminSessionValid())) return { ok: false }
  if (!UUID_PATTERN.test(drawId)) return { ok: true }

  const supabase = createServerSupabase()
  const { data: draw, error } = await supabase
    .from('draws')
    .select('id, event_id, revealed_at')
    .eq('id', drawId)
    .maybeSingle()
  if (error) return { ok: false }
  // draw sudah dihapus (mis. di-undo dari tab lain) — bukan error
  if (!draw) return { ok: true }

  if (!draw.revealed_at) {
    const { error: updateError } = await supabase
      .from('draws')
      .update({ revealed_at: new Date().toISOString() })
      .eq('id', drawId)
      .is('revealed_at', null)
    if (updateError) return { ok: false }
  }

  await revalidateEventPaths(draw.event_id)
  return { ok: true }
}

/**
 * Hanguskan kemenangan peserta yang tidak hadir (atau aktifkan lagi bila dibatalkan).
 * Baris winners TIDAK dihapus — hanya voided_at diisi — sehingga peserta tetap
 * tercatat di riwayat, tetap tidak bisa ikut undian lagi, dan slotnya bisa diundi ulang.
 */
export async function setWinnerVoidedAction(
  winnerId: string,
  voided: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await isAdminSessionValid())) {
    return { ok: false, error: 'Sesi admin berakhir. Silakan masuk lagi.' }
  }
  if (!UUID_PATTERN.test(winnerId)) return { ok: false, error: 'Pemenang tidak ditemukan.' }

  const supabase = createServerSupabase()
  const { data: winner, error } = await supabase
    .from('winners')
    .select('id, event_id, voided_at')
    .eq('id', winnerId)
    .maybeSingle()
  if (error) return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  if (!winner) return { ok: false, error: 'Pemenang tidak ditemukan.' }

  const alreadyInState = voided ? winner.voided_at !== null : winner.voided_at === null
  if (!alreadyInState) {
    const { error: updateError } = await supabase
      .from('winners')
      .update({ voided_at: voided ? new Date().toISOString() : null })
      .eq('id', winnerId)
    if (updateError) return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  }

  await revalidateEventPaths(winner.event_id)
  return { ok: true }
}

export async function undoLastDrawAction(
  eventId: string,
): Promise<{ ok: true; undoneDrawNumber: number } | { ok: false; error: string }> {
  if (!(await isAdminSessionValid())) {
    return { ok: false, error: 'Sesi admin berakhir. Silakan masuk lagi.' }
  }
  if (!UUID_PATTERN.test(eventId)) return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }

  const supabase = createServerSupabase()
  const { data, error } = await supabase.rpc('undo_last_draw', { p_event_id: eventId })
  if (error) {
    if (error.message.includes('NO_DRAW_TO_UNDO')) {
      return { ok: false, error: 'Tidak ada undian yang bisa dibatalkan.' }
    }
    return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  }

  await revalidateEventPaths(eventId)
  return { ok: true, undoneDrawNumber: Number(data) }
}
