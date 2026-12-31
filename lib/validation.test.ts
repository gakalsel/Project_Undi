import { describe, expect, it } from 'vitest'
import { makeSlug, normalizeName, normalizeNrp, slugify, validateCheckInInput } from './validation'

describe('normalizeNrp', () => {
  it('trim dan huruf besar', () => {
    expect(normalizeNrp('  a12-b ')).toBe('A12-B')
  })
})

describe('normalizeName', () => {
  it('trim dan rapikan spasi ganda di tengah', () => {
    expect(normalizeName('  Budi   Santoso ')).toBe('Budi Santoso')
  })
})

describe('validateCheckInInput', () => {
  it('menerima NRP dan nama yang valid lalu mengembalikan nilai ternormalisasi', () => {
    expect(validateCheckInInput({ nrp: ' 5025221001 ', name: ' Budi ' })).toEqual({
      ok: true,
      value: { nrp: '5025221001', name: 'Budi' },
    })
  })

  it('menolak NRP kosong', () => {
    expect(validateCheckInInput({ nrp: '  ', name: 'Budi' })).toEqual({ ok: false, error: 'NRP wajib diisi.' })
  })

  it('menolak NRP dengan spasi di tengah', () => {
    expect(validateCheckInInput({ nrp: '12 34', name: 'Budi' })).toEqual({
      ok: false,
      error: 'NRP harus 3–30 karakter, hanya huruf, angka, atau tanda hubung.',
    })
  })

  it('menolak NRP terlalu pendek atau terlalu panjang', () => {
    expect(validateCheckInInput({ nrp: 'ab', name: 'Budi' }).ok).toBe(false)
    expect(validateCheckInInput({ nrp: 'A'.repeat(31), name: 'Budi' }).ok).toBe(false)
    expect(validateCheckInInput({ nrp: 'a'.repeat(30), name: 'Budi' }).ok).toBe(true)
  })

  it('menolak nama kosong', () => {
    expect(validateCheckInInput({ nrp: '123', name: '   ' })).toEqual({ ok: false, error: 'Nama wajib diisi.' })
  })

  it('menolak nama lebih dari 100 karakter', () => {
    expect(validateCheckInInput({ nrp: '123', name: 'x'.repeat(101) })).toEqual({
      ok: false,
      error: 'Nama maksimal 100 karakter.',
    })
    expect(validateCheckInInput({ nrp: '123', name: 'x'.repeat(100) }).ok).toBe(true)
  })
})

describe('slugify / makeSlug', () => {
  it('membuat slug dari nama event', () => {
    expect(slugify('Lomba Tahun Baru 2027!')).toBe('lomba-tahun-baru-2027')
  })

  it('mengembalikan string kosong bila tidak ada karakter yang bisa dipakai', () => {
    expect(slugify('***')).toBe('')
  })

  it('memotong slug maksimal 60 karakter', () => {
    expect(slugify('a'.repeat(80)).length).toBe(60)
  })

  it('menggabungkan slug dengan suffix huruf kecil', () => {
    expect(makeSlug('Lomba Tahun Baru 2027!', 'AB12')).toBe('lomba-tahun-baru-2027-ab12')
  })

  it('memakai "event" bila slug kosong', () => {
    expect(makeSlug('***', 'ab12')).toBe('event-ab12')
  })
})
