// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Modal } from '@/components/Modal'

describe('Modal', () => {
  it('klik backdrop tidak memanggil onClose', () => {
    const onClose = vi.fn()
    render(
      <Modal>
        <button type="button" aria-label="Tutup" onClick={onClose}>
          x
        </button>
      </Modal>,
    )
    fireEvent.click(screen.getByTestId('modal-backdrop'))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('Esc tidak memanggil onClose', async () => {
    const onClose = vi.fn()
    render(
      <Modal>
        <button type="button" aria-label="Tutup" onClick={onClose}>
          x
        </button>
      </Modal>,
    )
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('tombol tutup eksplisit memanggil onClose', async () => {
    const onClose = vi.fn()
    render(
      <Modal>
        <button type="button" aria-label="Tutup" onClick={onClose}>
          x
        </button>
      </Modal>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Tutup' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('fokus masuk ke dialog saat mount dan Tab berputar di dalam', async () => {
    const user = userEvent.setup()
    render(
      <Modal>
        <button type="button" aria-label="Tutup">
          x
        </button>
        <button type="button">Lain</button>
      </Modal>,
    )
    const closeButton = screen.getByRole('button', { name: 'Tutup' })
    const otherButton = screen.getByRole('button', { name: 'Lain' })
    expect(closeButton).toHaveFocus()
    await user.tab()
    expect(otherButton).toHaveFocus()
    await user.tab()
    expect(closeButton).toHaveFocus()
    await user.tab({ shift: true })
    expect(otherButton).toHaveFocus()
  })
})
