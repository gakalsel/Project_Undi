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

export function makeSlug(name: string, suffix: string): string {
  return `${slugify(name) || 'event'}-${suffix.toLowerCase()}`
}
