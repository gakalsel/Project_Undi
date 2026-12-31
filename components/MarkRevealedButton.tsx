'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { markDrawRevealedAction } from '@/app/actions/draws'

export function MarkRevealedButton({ drawId }: { drawId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function handleClick() {
    setBusy(true)
    try {
      await markDrawRevealedAction(drawId)
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className="rounded-lg border border-amber-500/50 px-3 py-1.5 text-xs text-amber-300 transition hover:border-amber-400 hover:bg-amber-500/10 disabled:opacity-60"
    >
      {busy ? 'Menandai...' : 'Tandai sudah ditampilkan'}
    </button>
  )
}
