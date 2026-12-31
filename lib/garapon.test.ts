import { describe, expect, it } from 'vitest'
import {
  AFTER_EJECT_PAUSE_MS,
  ejectIntervalMs,
  revealIntervalMs,
  SPIN_DURATION_MS,
} from './garapon'

describe('timing garapon', () => {
  it('konstanta durasi', () => {
    expect(SPIN_DURATION_MS).toBe(3500)
    expect(AFTER_EJECT_PAUSE_MS).toBe(700)
  })

  it('interval bola keluar mengikuti tier jumlah bola', () => {
    expect(ejectIntervalMs(30)).toBe(300)
    expect(ejectIntervalMs(31)).toBe(150)
  })

  it('interval reveal mengikuti tier jumlah bola', () => {
    expect(revealIntervalMs(12)).toBe(1200)
    expect(revealIntervalMs(13)).toBe(700)
    expect(revealIntervalMs(30)).toBe(700)
    expect(revealIntervalMs(31)).toBe(400)
  })
})
