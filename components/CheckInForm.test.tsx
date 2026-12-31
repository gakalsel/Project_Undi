// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { CheckInForm } from '@/components/CheckInForm'
import { checkInAction } from '@/app/actions/checkin'

vi.mock('@/app/actions/checkin', () => ({
  checkInAction: vi.fn(),
}))

const mockCheckIn = vi.mocked(checkInAction)

async function flush() {
  await act(async () => {
    await Promise.resolve()
  })
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

function fillAndSubmit() {
  fireEvent.change(screen.getByLabelText('NRP'), { target: { value: ' a12-b ' } })
  fireEvent.change(screen.getByLabelText('Nama'), { target: { value: 'Budi' } })
  fireEvent.click(screen.getByRole('button', { name: 'Absen' }))
}

beforeEach(() => {
  vi.useFakeTimers()
  mockCheckIn.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('CheckInForm', () => {
  it('sukses di percobaan pertama menampilkan panel berhasil', async () => {
    mockCheckIn.mockResolvedValue({ ok: true, nrp: 'A12-B', name: 'Budi' })
    render(<CheckInForm slug="event-uji" closed={false} />)

    fillAndSubmit()
    await flush()

    expect(mockCheckIn).toHaveBeenCalledTimes(1)
    expect(mockCheckIn).toHaveBeenCalledWith('event-uji', ' a12-b ', 'Budi')
    expect(screen.getByText('Absen berhasil!')).toBeInTheDocument()
    expect(screen.getByText('A12-B')).toBeInTheDocument()
    expect(screen.getByText('Budi')).toBeInTheDocument()
  })

  it('retry otomatis dengan backoff saat error jaringan lalu sukses', async () => {
    mockCheckIn
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: true, nrp: 'A12-B', name: 'Budi' })
    render(<CheckInForm slug="event-uji" closed={false} />)

    fillAndSubmit()
    await flush()

    expect(mockCheckIn).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent(/mencoba lagi/i)
    expect(screen.getByRole('button', { name: /mengirim|coba/i })).toBeDisabled()

    await advance(1500)
    await flush()

    expect(mockCheckIn).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Absen berhasil!')).toBeInTheDocument()
  })

  it('retry untuk hasil retryable (server sibuk) lalu menyerah setelah 3 percobaan', async () => {
    mockCheckIn.mockResolvedValue({ ok: false, error: 'Terjadi kesalahan. Coba lagi.', retryable: true })
    render(<CheckInForm slug="event-uji" closed={false} />)

    fillAndSubmit()
    await flush()
    await advance(1500)
    await flush()
    await advance(2500)
    await flush()

    expect(mockCheckIn).toHaveBeenCalledTimes(3)
    expect(screen.getByRole('alert')).toHaveTextContent('Terjadi kesalahan. Coba lagi.')
    expect(screen.getByRole('button', { name: 'Absen' })).toBeEnabled()
  })

  it('tidak retry untuk error validasi/duplikat', async () => {
    mockCheckIn.mockResolvedValue({ ok: false, error: 'NRP A12-B sudah absen di event ini.' })
    render(<CheckInForm slug="event-uji" closed={false} />)

    fillAndSubmit()
    await flush()

    expect(mockCheckIn).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toHaveTextContent('NRP A12-B sudah absen di event ini.')
    expect(screen.getByRole('button', { name: 'Absen' })).toBeEnabled()
  })

  it('menampilkan pesan saat absen ditutup', () => {
    render(<CheckInForm slug="event-uji" closed={true} />)
    expect(screen.getByText('Absen untuk event ini sudah ditutup.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Absen' })).toBeNull()
  })
})
