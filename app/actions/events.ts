'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { isUniqueViolation } from '@/lib/errors'
import { createServerSupabase } from '@/lib/supabase'
import { makeSlug, validateEventInput } from '@/lib/validation'

export type CreateEventState = { error?: string }

function randomSuffix(): string {
  return randomBytes(2).toString('hex')
}

export async function createEventAction(_prev: CreateEventState, formData: FormData): Promise<CreateEventState> {
  await requireAdmin()

  const validation = validateEventInput({
    name: String(formData.get('name') ?? ''),
    eventDate: String(formData.get('eventDate') ?? ''),
    location: String(formData.get('location') ?? ''),
    description: String(formData.get('description') ?? ''),
  })
  if (!validation.ok) return { error: validation.error }

  const { name, eventDate, location, description } = validation.value
  const supabase = createServerSupabase()

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = makeSlug(name, randomSuffix())
    const { data, error } = await supabase
      .from('events')
      .insert({ name, event_date: eventDate, location, description, slug })
      .select('id')
      .single()

    if (!error && data) {
      revalidatePath('/admin')
      redirect(`/admin/events/${data.id}`)
    }
    if (!isUniqueViolation(error)) break
  }

  return { error: 'Gagal membuat event. Coba lagi.' }
}

export async function toggleCheckinAction(formData: FormData): Promise<void> {
  await requireAdmin()

  const eventId = String(formData.get('eventId') ?? '')
  const open = String(formData.get('open') ?? '') === 'true'
  if (!eventId) return

  const supabase = createServerSupabase()
  const { data, error } = await supabase
    .from('events')
    .update({ checkin_open: open })
    .eq('id', eventId)
    .select('slug')
    .single()
  if (error || !data) return

  revalidatePath(`/admin/events/${eventId}`)
  revalidatePath(`/e/${data.slug}`)
}
