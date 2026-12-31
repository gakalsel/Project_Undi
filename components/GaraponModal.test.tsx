// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { GaraponModal } from '@/components/GaraponModal'
import { markDrawRevealedAction, performDrawAction } from '@/app/actions/draws'
import { AFTER_EJECT_PAUSE_MS, SPIN_DURATION_MS, ejectIntervalMs, revealIntervalMs } from '@/lib/garapon'

vi.mock('@/app/actions/draws', () => ({
  performDrawAction: vi.fn(),
  markDrawRevealedAction: vi.fn(),
}))

const mockPerform = vi.mocked(performDrawAction)
const mockMark = vi.mocked(markDrawRevealedAction)

function makeWinners(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    position: i + 1,
    nrp: `NRP${i + 1}`,
    name: `Nama ${i + 1}`,
  }))
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

async function flush() {
  await act(async () => {
    await Promise.resolve()
  })
}

const closeButtons = () => screen.queryAllByRole('button', { name: /tutup|selesai/i })

beforeEach(() => {
  vi.useFakeTimers()
  mockPerform.mockReset()
  mockMark.mockReset()
  mockMark.mockResolvedValue({ ok: true })
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GaraponModal', () => {
  it('menampilkan drum dan tanpa tombol tutup di phase ready', () => {
    render(<GaraponModal eventId="evt-1" count={3} onClose={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Putar garapon' })).toBeInTheDocument()
    expect(screen.getByText('3 pemenang')).toBeInTheDocument()
    expect(closeButtons()).toHaveLength(0)
  })

  it('klik drum memanggil performDrawAction dengan requestId lalu bola terbuka berurutan kiri ke kanan', async () => {
    mockPerform.mockResolvedValue({ ok: true, drawId: 'draw-1', drawNumber: 1, winners: makeWinners(3) })
    const onClose = vi.fn()
    render(<GaraponModal eventId="evt-1" count={3} onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: 'Putar garapon' }))
    expect(mockPerform).toHaveBeenCalledTimes(1)
    expect(mockPerform).toHaveBeenCalledWith({
      eventId: 'evt-1',
      count: 3,
      requestId: expect.any(String),
    })

    // selesai berputar → masuk fase ejecting
    await advance(SPIN_DURATION_MS)
    expect(screen.getByTestId('ball-counter')).toHaveTextContent('0 / 3 bola')

    // 3 bola keluar satu per satu, belum ada yang terbuka
    await advance(ejectIntervalMs(3) * 3)
    expect(screen.getByTestId('ball-counter')).toHaveTextContent('3 / 3 bola')
    let tiles = screen.getAllByTestId('ball-tile')
    expect(tiles).toHaveLength(3)
    for (const tile of tiles) expect(tile).toHaveAttribute('data-revealed', 'false')

    // jeda lalu bola pertama terbuka
    await advance(AFTER_EJECT_PAUSE_MS + revealIntervalMs(3))
    tiles = screen.getAllByTestId('ball-tile')
    expect(tiles[0]).toHaveAttribute('data-revealed', 'true')
    expect(within(tiles[0]).getByText('#1')).toBeInTheDocument()
    expect(within(tiles[0]).getByText('NRP1')).toBeInTheDocument()
    expect(within(tiles[0]).getByText('Nama 1')).toBeInTheDocument()
    expect(tiles[1]).toHaveAttribute('data-revealed', 'false')
    expect(tiles[2]).toHaveAttribute('data-revealed', 'false')

    // sisa bola terbuka semua → markDrawRevealed → Selesai
    await advance(revealIntervalMs(3) * 2 + 10)
    tiles = screen.getAllByTestId('ball-tile')
    for (const tile of tiles) expect(tile).toHaveAttribute('data-revealed', 'true')
    expect(mockMark).toHaveBeenCalledWith('draw-1')
    const doneButton = screen.getByRole('button', { name: 'Selesai' })
    fireEvent.click(doneButton)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('tidak ada tombol tutup selama spinning, ejecting, revealing', async () => {
    mockPerform.mockResolvedValue({ ok: true, drawId: 'draw-2', drawNumber: 1, winners: makeWinners(3) })
    render(<GaraponModal eventId="evt-1" count={3} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Putar garapon' }))
    expect(closeButtons()).toHaveLength(0) // spinning

    await advance(SPIN_DURATION_MS + ejectIntervalMs(3))
    expect(closeButtons()).toHaveLength(0) // ejecting

    await advance(ejectIntervalMs(3) * 2 + AFTER_EJECT_PAUSE_MS + revealIntervalMs(3))
    expect(closeButtons()).toHaveLength(0) // revealing
    expect(screen.getAllByTestId('ball-tile')[0]).toHaveAttribute('data-revealed', 'true')
  })

  it('error validasi menampilkan pesan dan hanya tombol Tutup', async () => {
    mockPerform.mockResolvedValue({
      ok: false,
      code: 'NOT_ENOUGH_PARTICIPANTS',
      message: 'Peserta yang tersisa tidak cukup untuk jumlah pemenang yang diminta.',
    })
    const onClose = vi.fn()
    render(<GaraponModal eventId="evt-1" count={3} onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: 'Putar garapon' }))
    await flush()

    expect(
      screen.getByText('Peserta yang tersisa tidak cukup untuk jumlah pemenang yang diminta.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Coba lagi' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tutup' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('retry memakai requestId yang sama setelah error koneksi', async () => {
    mockPerform
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ ok: true, drawId: 'draw-9', drawNumber: 1, winners: makeWinners(2) })
    render(<GaraponModal eventId="evt-1" count={2} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Putar garapon' }))
    await flush()

    expect(screen.getByText('Terjadi kesalahan koneksi. Periksa koneksi lalu coba lagi.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }))

    expect(mockPerform).toHaveBeenCalledTimes(2)
    const firstRequestId = mockPerform.mock.calls[0][0].requestId
    const secondRequestId = mockPerform.mock.calls[1][0].requestId
    expect(secondRequestId).toBe(firstRequestId)

    await advance(
      SPIN_DURATION_MS + ejectIntervalMs(2) * 2 + AFTER_EJECT_PAUSE_MS + revealIntervalMs(2) * 2 + 10,
    )
    expect(screen.getByRole('button', { name: 'Selesai' })).toBeInTheDocument()
  })

  it('N=14: semua bola terbuka urut 1..14', async () => {
    mockPerform.mockResolvedValue({ ok: true, drawId: 'draw-14', drawNumber: 1, winners: makeWinners(14) })
    render(<GaraponModal eventId="evt-1" count={14} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Putar garapon' }))
    await advance(
      SPIN_DURATION_MS +
        ejectIntervalMs(14) * 14 +
        AFTER_EJECT_PAUSE_MS +
        revealIntervalMs(14) * 14 +
        10,
    )

    const tiles = screen.getAllByTestId('ball-tile')
    expect(tiles).toHaveLength(14)
    tiles.forEach((tile, index) => {
      expect(tile).toHaveAttribute('data-revealed', 'true')
      expect(within(tile).getByText(`#${index + 1}`)).toBeInTheDocument()
      expect(within(tile).getByText(`NRP${index + 1}`)).toBeInTheDocument()
      expect(within(tile).getByText(`Nama ${index + 1}`)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: 'Selesai' })).toBeInTheDocument()
  })

  it('tetap selesai walau markDrawRevealed gagal', async () => {
    mockPerform.mockResolvedValue({ ok: true, drawId: 'draw-3', drawNumber: 1, winners: makeWinners(2) })
    mockMark.mockRejectedValueOnce(new Error('boom'))
    const onClose = vi.fn()
    render(<GaraponModal eventId="evt-1" count={2} onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: 'Putar garapon' }))
    await advance(
      SPIN_DURATION_MS + ejectIntervalMs(2) * 2 + AFTER_EJECT_PAUSE_MS + revealIntervalMs(2) * 2 + 10,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
