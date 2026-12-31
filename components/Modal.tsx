'use client'

import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Modal bersama. Aturan wajib: TIDAK bisa ditutup lewat klik backdrop maupun Esc —
 * penutupan hanya lewat tombol di dalam children (mis. tombol silang / tombol tutup).
 */
export function Modal({
  labelledBy,
  className,
  children,
}: {
  labelledBy?: string
  className?: string
  children: React.ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return

    const getFocusable = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.getAttribute('aria-hidden') !== 'true',
      )

    const first = getFocusable()[0]
    if (first) first.focus()
    else panel.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Tab') return
      const currentPanel = panelRef.current
      if (!currentPanel) return
      const items = getFocusable()
      if (items.length === 0) {
        event.preventDefault()
        currentPanel.focus()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      const active = document.activeElement as HTMLElement | null
      const inside = active !== null && currentPanel.contains(active)

      if (event.shiftKey) {
        if (!inside || active === firstItem) {
          event.preventDefault()
          lastItem.focus()
        }
      } else if (!inside || active === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div
      data-testid="modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-zinc-700 bg-zinc-900 p-5 text-zinc-100 shadow-2xl outline-none ${className ?? ''}`}
      >
        {children}
      </div>
    </div>
  )
}
