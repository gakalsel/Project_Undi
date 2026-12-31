'use client'

import { useState } from 'react'

export function CopyLinkButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // clipboard tidak tersedia — pengguna bisa menyalin manual dari teks URL
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
    >
      {copied ? 'Tersalin!' : 'Salin link'}
    </button>
  )
}
