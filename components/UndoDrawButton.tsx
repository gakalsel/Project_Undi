'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { undoLastDrawAction } from '@/app/actions/draws'
import { ConfirmDialog } from '@/components/ConfirmDialog'

export function UndoDrawButton({ eventId, drawNumber }: { eventId: string; drawNumber: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function openDialog() {
    setError(null)
    setOpen(true)
  }

  async function handleConfirm() {
    setBusy(true)
    setError(null)
    try {
      const result = await undoLastDrawAction(eventId)
      if (result.ok) {
        setOpen(false)
        router.refresh()
      } else {
        setError(result.error)
      }
    } catch {
      setError('Terjadi kesalahan. Coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-300 transition hover:border-red-400 hover:bg-red-500/10"
      >
        Batalkan undian terakhir
      </button>
      {open ? (
        <ConfirmDialog
          title={`Batalkan undian #${drawNumber}?`}
          message="Semua pemenang di undian ini dikembalikan ke kolam dan bisa terundi lagi."
          confirmLabel="Ya, batalkan"
          onConfirm={handleConfirm}
          onCancel={() => {
            if (!busy) setOpen(false)
          }}
          busy={busy}
          error={error}
        />
      ) : null}
    </>
  )
}
