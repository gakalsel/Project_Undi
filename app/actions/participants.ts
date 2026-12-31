'use server'

import { revalidatePath } from 'next/cache'
import { isAdminSessionValid } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'

export async function deleteParticipantAction(
  participantId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await isAdminSessionValid())) {
    return { ok: false, error: 'Sesi admin berakhir. Silakan masuk lagi.' }
  }
  if (!participantId) return { ok: false, error: 'Peserta tidak ditemukan.' }

  const supabase = createServerSupabase()
  const { data: participant, error: findError } = await supabase
    .from('participants')
    .select('id, event_id, events(slug)')
    .eq('id', participantId)
    .maybeSingle()
  if (findError) return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  if (!participant) return { ok: false, error: 'Peserta tidak ditemukan.' }

  const { data: winner, error: winnerError } = await supabase
    .from('winners')
    .select('id')
    .eq('participant_id', participantId)
    .maybeSingle()
  if (winnerError) return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  if (winner) return { ok: false, error: 'Peserta yang sudah menang tidak bisa dihapus.' }

  const { error: deleteError } = await supabase.from('participants').delete().eq('id', participantId)
  if (deleteError) {
    if (deleteError.code === '23503') {
      return { ok: false, error: 'Peserta yang sudah menang tidak bisa dihapus.' }
    }
    return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  }

  const eventRef = Array.isArray(participant.events) ? participant.events[0] : participant.events
  const slug = (eventRef as { slug?: string } | null)?.slug

  revalidatePath(`/admin/events/${participant.event_id}`)
  if (slug) revalidatePath(`/e/${slug}`)
  return { ok: true }
}
