import { describe, expect, it } from 'vitest'
import { drawErrorMessage, isUniqueViolation, parseDrawErrorCode } from './errors'

describe('parseDrawErrorCode', () => {
  it('mengenali kode dari pesan error Postgres', () => {
    expect(parseDrawErrorCode('P0001: NOT_ENOUGH_PARTICIPANTS')).toBe('NOT_ENOUGH_PARTICIPANTS')
    expect(parseDrawErrorCode('INVALID_COUNT')).toBe('INVALID_COUNT')
    expect(parseDrawErrorCode('EVENT_NOT_FOUND')).toBe('EVENT_NOT_FOUND')
  })

  it('fallback ke UNKNOWN', () => {
    expect(parseDrawErrorCode('boom')).toBe('UNKNOWN')
    expect(parseDrawErrorCode(undefined)).toBe('UNKNOWN')
    expect(parseDrawErrorCode('')).toBe('UNKNOWN')
  })
})

describe('drawErrorMessage', () => {
  it('pesan bahasa Indonesia persis', () => {
    expect(drawErrorMessage('NOT_ENOUGH_PARTICIPANTS')).toBe(
      'Peserta yang tersisa tidak cukup untuk jumlah pemenang yang diminta.',
    )
    expect(drawErrorMessage('INVALID_COUNT')).toBe('Jumlah pemenang tidak valid.')
    expect(drawErrorMessage('EVENT_NOT_FOUND')).toBe('Event tidak ditemukan.')
    expect(drawErrorMessage('UNAUTHORIZED')).toBe('Sesi admin berakhir. Silakan masuk lagi.')
    expect(drawErrorMessage('UNKNOWN')).toBe('Terjadi kesalahan. Coba lagi.')
  })
})

describe('isUniqueViolation', () => {
  it('hanya true untuk kode 23505', () => {
    expect(isUniqueViolation({ code: '23505' })).toBe(true)
    expect(isUniqueViolation({ code: '23503' })).toBe(false)
    expect(isUniqueViolation(null)).toBe(false)
    expect(isUniqueViolation(undefined)).toBe(false)
  })
})
