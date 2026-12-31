'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { deleteParticipantAction } from '@/app/actions/participants'
import { ConfirmDialog } from '@/components/ConfirmDialog'

export function DeleteParticipantButton({ participantId, name }: { participantId: string; name: string }) {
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
      const result = await deleteParticipantAction(participantId)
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
        className="rounded-md border border-red-500/40 px-2.5 py-1 text-xs text-red-300 transition hover:border-red-400 hover:bg-red-500/10"
      >
        Hapus
      </button>
      {open ? (
        <ConfirmDialog
          title="Hapus peserta?"
          message={`Peserta ${name} akan dihapus dari daftar absen.`}
          confirmLabel="Hapus"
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
