export type DrawErrorCode =
  | 'NOT_ENOUGH_PARTICIPANTS'
  | 'INVALID_COUNT'
  | 'EVENT_NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'UNKNOWN'

const MESSAGES: Record<DrawErrorCode, string> = {
  NOT_ENOUGH_PARTICIPANTS: 'Peserta yang tersisa tidak cukup untuk jumlah pemenang yang diminta.',
  INVALID_COUNT: 'Jumlah pemenang tidak valid.',
  EVENT_NOT_FOUND: 'Event tidak ditemukan.',
  UNAUTHORIZED: 'Sesi admin berakhir. Silakan masuk lagi.',
  UNKNOWN: 'Terjadi kesalahan. Coba lagi.',
}

const KNOWN_CODES: Exclude<DrawErrorCode, 'UNKNOWN'>[] = [
  'NOT_ENOUGH_PARTICIPANTS',
  'INVALID_COUNT',
  'EVENT_NOT_FOUND',
  'UNAUTHORIZED',
]

export function parseDrawErrorCode(message: string | undefined): DrawErrorCode {
  if (!message) return 'UNKNOWN'
  for (const code of KNOWN_CODES) {
    if (message.includes(code)) return code
  }
  return 'UNKNOWN'
}

export function drawErrorMessage(code: DrawErrorCode): string {
  return MESSAGES[code]
}

export function isUniqueViolation(error: { code?: string } | null | undefined): boolean {
  return error?.code === '23505'
}
