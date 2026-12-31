import { createHmac, timingSafeEqual } from 'node:crypto'

export const SESSION_COOKIE = 'undian_admin_session'
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export function createSessionToken(secret: string, nowMs: number = Date.now()): string {
  const payload = Buffer.from(String(nowMs + SESSION_TTL_MS)).toString('base64url')
  return `${payload}.${sign(payload, secret)}`
}

export function verifySessionToken(token: string, secret: string, nowMs: number = Date.now()): boolean {
  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [payload, signature] = parts
  if (!payload || !signature) return false
  if (!safeEqual(signature, sign(payload, secret))) return false
  const expiresAt = Number(Buffer.from(payload, 'base64url').toString('utf8'))
  if (!Number.isFinite(expiresAt)) return false
  return nowMs <= expiresAt
}
