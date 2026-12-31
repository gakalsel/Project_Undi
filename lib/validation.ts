export const NRP_MIN = 3
export const NRP_MAX = 30
export const NAME_MAX = 100

const NRP_PATTERN = /^[A-Z0-9-]{3,30}$/

export function normalizeNrp(raw: string): string {
  return raw.trim().toUpperCase()
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export type CheckInInput = { nrp: string; name: string }

export type CheckInValidation = { ok: true; value: CheckInInput } | { ok: false; error: string }

export function validateCheckInInput(raw: { nrp: string; name: string }): CheckInValidation {
  const nrp = normalizeNrp(raw.nrp ?? '')
  const name = normalizeName(raw.name ?? '')

  if (!nrp) return { ok: false, error: 'NRP wajib diisi.' }
  if (!NRP_PATTERN.test(nrp)) {
    return { ok: false, error: 'NRP harus 3–30 karakter, hanya huruf, angka, atau tanda hubung.' }
  }
  if (!name) return { ok: false, error: 'Nama wajib diisi.' }
  if (name.length > NAME_MAX) return { ok: false, error: 'Nama maksimal 100 karakter.' }

  return { ok: true, value: { nrp, name } }
}

export type EventInput = {
  name: string
  eventDate: string
  location: string | null
  description: string | null
}

export type EventValidation = { ok: true; value: EventInput } | { ok: false; error: string }

export const EVENT_NAME_MAX = 120

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return false
  return date.toISOString().slice(0, 10) === value
}

export function validateEventInput(raw: {
  name: string
  eventDate: string
  location?: string
  description?: string
}): EventValidation {
  const name = normalizeName(raw.name ?? '')
  if (!name) return { ok: false, error: 'Nama event wajib diisi.' }
  if (name.length > EVENT_NAME_MAX) return { ok: false, error: 'Nama event maksimal 120 karakter.' }

  const eventDate = (raw.eventDate ?? '').trim()
  if (!eventDate) return { ok: false, error: 'Tanggal event wajib diisi.' }
  if (!isValidIsoDate(eventDate)) return { ok: false, error: 'Tanggal event tidak valid.' }

  const locationRaw = normalizeName(raw.location ?? '')
  const descriptionRaw = (raw.description ?? '').trim()

  return {
    ok: true,
    value: {
      name,
      eventDate,
      location: locationRaw ? locationRaw : null,
      description: descriptionRaw ? descriptionRaw : null,
    },
  }
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
}

export const SEARCH_QUERY_MAX = 50

export function sanitizeSearchQuery(raw: string): string {
  return raw
    .replace(/[%_*(),\\"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SEARCH_QUERY_MAX)
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value)
}

export function makeSlug(name: string, suffix: string): string {
  return `${slugify(name) || 'event'}-${suffix.toLowerCase()}`
}
