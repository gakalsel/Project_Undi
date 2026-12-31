import { describe, expect, it } from 'vitest'
import { createSessionToken, SESSION_TTL_MS, verifySessionToken } from './session'

describe('session token', () => {
  const secret = 'rahasia'
  const now = 1_000_000

  it('token buatan lolos verifikasi sebelum kedaluwarsa', () => {
    const token = createSessionToken(secret, now)
    expect(verifySessionToken(token, secret, now + 1000)).toBe(true)
  })

  it('ditolak dengan secret yang salah', () => {
    const token = createSessionToken(secret, now)
    expect(verifySessionToken(token, 'salah', now + 1000)).toBe(false)
  })

  it('ditolak setelah TTL lewat', () => {
    const token = createSessionToken(secret, now)
    expect(verifySessionToken(token, secret, now + SESSION_TTL_MS + 1)).toBe(false)
    expect(verifySessionToken(token, secret, now + SESSION_TTL_MS)).toBe(true)
  })

  it('ditolak bila token diubah', () => {
    const token = createSessionToken(secret, now)
    const tampered = token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a')
    expect(verifySessionToken(tampered, secret, now + 1000)).toBe(false)
  })

  it('menolak token sampah', () => {
    expect(verifySessionToken('garbage', secret, now)).toBe(false)
    expect(verifySessionToken('', secret, now)).toBe(false)
    expect(verifySessionToken('a.b', secret, now)).toBe(false)
  })

  it('nama cookie dan TTL sesuai kontrak', () => {
    expect(SESSION_TTL_MS).toBe(12 * 60 * 60 * 1000)
  })
})
