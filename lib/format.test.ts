import { describe, expect, it } from 'vitest'
import { formatDrawTime, formatEventDate } from './format'

describe('formatEventDate', () => {
  it('memformat tanggal ke bulan Indonesia lengkap', () => {
    expect(formatEventDate('2026-12-31')).toBe('31 Desember 2026')
  })

  it('tidak memberi nol di depan untuk tanggal satu digit', () => {
    expect(formatEventDate('2027-01-01')).toBe('1 Januari 2027')
  })
})

describe('formatDrawTime', () => {
  it('mengonversi UTC ke Asia/Jakarta (WIB) dengan bulan singkat', () => {
    expect(formatDrawTime('2026-12-31T13:05:00Z')).toBe('31 Des 2026, 20.05')
  })

  it('menangani pergantian hari WIB (17:00 UTC = 00:00 WIB hari berikutnya)', () => {
    expect(formatDrawTime('2027-01-01T17:00:00Z')).toBe('2 Jan 2027, 00.00')
  })
})
