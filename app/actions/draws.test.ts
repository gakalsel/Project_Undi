import { beforeEach, describe, expect, it, vi } from 'vitest'
import { markDrawRevealedAction } from '@/app/actions/draws'
import { isAdminSessionValid } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/auth', () => ({ isAdminSessionValid: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ createServerSupabase: vi.fn() }))

const mockIsAdmin = vi.mocked(isAdminSessionValid)
const mockCreateClient = vi.mocked(createServerSupabase)

const DRAW_ID = '11111111-1111-4111-8111-111111111111'
const EVENT_ID = '22222222-2222-4222-8222-222222222222'

type DrawRow = { id: string; event_id: string; revealed_at: string | null } | null

function mockSupabase(draw: DrawRow, updateResult: { error: { message: string } | null } = { error: null }) {
  const updateSpy = vi.fn()
  const from = vi.fn((table: string) => {
    if (table === 'draws') {
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: draw, error: null }) }) }),
        update: (payload: Record<string, unknown>) => {
          updateSpy(payload)
          return { eq: () => ({ is: async () => updateResult }) }
        },
      }
    }
    if (table === 'events') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { slug: 'uji' }, error: null }),
          }),
        }),
      }
    }
    throw new Error(`tabel tak terduga: ${table}`)
  })
  mockCreateClient.mockReturnValue({ from } as unknown as ReturnType<typeof createServerSupabase>)
  return { updateSpy }
}

beforeEach(() => {
  vi.clearAllMocks()
  mockIsAdmin.mockResolvedValue(true)
})

describe('markDrawRevealedAction', () => {
  it('draw yang sudah dihapus (di-undo) mengembalikan { ok: true } tanpa update', async () => {
    const { updateSpy } = mockSupabase(null)
    await expect(markDrawRevealedAction(DRAW_ID)).resolves.toEqual({ ok: true })
    expect(updateSpy).not.toHaveBeenCalled()
  })

  it('draw yang sudah punya revealed_at tidak di-update lagi', async () => {
    const { updateSpy } = mockSupabase({
      id: DRAW_ID,
      event_id: EVENT_ID,
      revealed_at: '2026-12-31T10:00:00.000Z',
    })
    await expect(markDrawRevealedAction(DRAW_ID)).resolves.toEqual({ ok: true })
    expect(updateSpy).not.toHaveBeenCalled()
  })

  it('draw yang belum ditampilkan di-update revealed_at lalu { ok: true }', async () => {
    const { updateSpy } = mockSupabase({ id: DRAW_ID, event_id: EVENT_ID, revealed_at: null })
    await expect(markDrawRevealedAction(DRAW_ID)).resolves.toEqual({ ok: true })
    expect(updateSpy).toHaveBeenCalledTimes(1)
    expect(typeof updateSpy.mock.calls[0][0].revealed_at).toBe('string')
  })

  it('gagal update mengembalikan { ok: false }', async () => {
    mockSupabase({ id: DRAW_ID, event_id: EVENT_ID, revealed_at: null }, { error: { message: 'boom' } })
    await expect(markDrawRevealedAction(DRAW_ID)).resolves.toEqual({ ok: false })
  })

  it('tanpa sesi admin mengembalikan { ok: false } tanpa menyentuh DB', async () => {
    mockIsAdmin.mockResolvedValue(false)
    await expect(markDrawRevealedAction(DRAW_ID)).resolves.toEqual({ ok: false })
    expect(mockCreateClient).not.toHaveBeenCalled()
  })
})
