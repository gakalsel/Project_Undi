'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { setWinnerVoidedAction } from '@/app/actions/draws'
import { ConfirmDialog } from '@/components/ConfirmDialog'

export function VoidWinnerButton({
  winnerId,
  name,
  nrp,
  voided,
}: {
  winnerId: string
  name: string
  nrp: string
  voided: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    setBusy(true)
    setError(null)
    try {
      const result = await setWinnerVoidedAction(winnerId, !voided)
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
        onClick={() => {
          setError(null)
          setOpen(true)
        }}
        className={
          voided
            ? 'shrink-0 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-amber-400 hover:text-amber-300'
            : 'shrink-0 rounded-lg border border-red-500/40 px-2.5 py-1 text-xs font-medium text-red-300 transition hover:border-red-400 hover:bg-red-500/10'
        }
      >
        {voided ? 'Batalkan hangus' : 'Hanguskan'}
      </button>
      {open ? (
        <ConfirmDialog
          title={voided ? 'Batalkan hangus?' : 'Hanguskan pemenang?'}
          message={
            voided
              ? `Kemenangan ${name} (${nrp}) akan diaktifkan lagi dan tampil kembali sebagai pemenang.`
              : `Kemenangan ${name} (${nrp}) akan dihanguskan. Peserta ini tidak bisa ikut undian lagi; slotnya bisa diundi ulang lewat "Mulai Undian".`
          }
          confirmLabel={voided ? 'Ya, aktifkan' : 'Ya, hanguskan'}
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
