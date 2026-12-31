'use server'

import { createServerSupabase } from '@/lib/supabase'
import { validateCheckInInput } from '@/lib/validation'

export type CheckInResult =
  | { ok: true; nrp: string; name: string }
  | { ok: false; error: string; retryable?: boolean }

const RETRYABLE_MESSAGE = 'Terjadi kesalahan. Coba lagi.'

/**
 * Absen dalam SATU round-trip ke database lewat RPC `check_in` (lihat
 * supabase/migrations/0002_scale_checkin.sql): lookup event, cek absen dibuka,
 * insert peserta, dan deteksi duplikat NRP dijalankan atomik di Postgres.
 */
export async function checkInAction(slug: string, nrp: string, name: string): Promise<CheckInResult> {
  const validation = validateCheckInInput({ nrp, name })
  if (!validation.ok) return { ok: false, error: validation.error }
  const value = validation.value

  let data: unknown = null
  let dbError: { message?: string } | null = null
  try {
    const supabase = createServerSupabase()
    const res = await supabase.rpc('check_in', {
      p_slug: slug,
      p_nrp: value.nrp,
      p_name: value.name,
    })
    data = res.data
    dbError = res.error
  } catch {
    return { ok: false, error: RETRYABLE_MESSAGE, retryable: true }
  }

  if (dbError) return { ok: false, error: RETRYABLE_MESSAGE, retryable: true }

  switch (data) {
    case 'ok':
      return { ok: true, nrp: value.nrp, name: value.name }
    case 'event_not_found':
      return { ok: false, error: 'Event tidak ditemukan.' }
    case 'closed':
      return { ok: false, error: 'Absen untuk event ini sudah ditutup.' }
    case 'duplicate':
      return { ok: false, error: `NRP ${value.nrp} sudah absen di event ini.` }
    default:
      return { ok: false, error: RETRYABLE_MESSAGE, retryable: true }
  }
}
