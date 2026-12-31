'use server'

import { revalidatePath } from 'next/cache'
import { isUniqueViolation } from '@/lib/errors'
import { createServerSupabase } from '@/lib/supabase'
import { validateCheckInInput } from '@/lib/validation'

export type CheckInResult = { ok: true; nrp: string; name: string } | { ok: false; error: string }

export async function checkInAction(slug: string, nrp: string, name: string): Promise<CheckInResult> {
  const validation = validateCheckInInput({ nrp, name })
  if (!validation.ok) return { ok: false, error: validation.error }
  const value = validation.value

  const supabase = createServerSupabase()
  const { data: event, error: eventError } = await supabase
    .from('events')
    .select('id, checkin_open')
    .eq('slug', slug)
    .maybeSingle()
  if (eventError) return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  if (!event) return { ok: false, error: 'Event tidak ditemukan.' }
  if (!event.checkin_open) return { ok: false, error: 'Absen untuk event ini sudah ditutup.' }

  const { error } = await supabase.from('participants').insert({
    event_id: event.id,
    nrp: value.nrp,
    name: value.name,
  })

  if (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, error: `NRP ${value.nrp} sudah absen di event ini.` }
    }
    return { ok: false, error: 'Terjadi kesalahan. Coba lagi.' }
  }

  revalidatePath(`/e/${slug}`)
  return { ok: true, nrp: value.nrp, name: value.name }
}
