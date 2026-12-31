'use client'

import { useState } from 'react'
import type { PublicDraw } from '@/lib/types'
import { CheckInForm } from '@/components/CheckInForm'

type Tab = 'absen' | 'pemenang'

export function EventTabs({
  slug,
  checkinOpen,
  winners,
}: {
  slug: string
  checkinOpen: boolean
  winners: PublicDraw[]
}) {
  const [tab, setTab] = useState<Tab>('absen')
  const totalWinners = winners.reduce((total, draw) => total + draw.winners.length, 0)

  const tabClass = (active: boolean) =>
    `rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
      active
        ? 'bg-amber-400 text-zinc-950 shadow-sm'
        : 'text-zinc-300 hover:bg-zinc-800/60 hover:text-white'
    }`

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Menu peserta"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-zinc-800/90 bg-zinc-900/80 p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'absen'}
          onClick={() => setTab('absen')}
          className={tabClass(tab === 'absen')}
        >
          Absen
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pemenang'}
          onClick={() => setTab('pemenang')}
          className={tabClass(tab === 'pemenang')}
        >
          {`Pemenang${totalWinners ? ` (${totalWinners})` : ''}`}
        </button>
      </div>

      {tab === 'absen' ? (
        <CheckInForm slug={slug} closed={!checkinOpen} />
      ) : (
        <div className="space-y-4">
          {winners.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-center">
              <p className="text-sm text-zinc-400">Belum ada pemenang.</p>
            </div>
          ) : (
            winners.map((draw) => (
              <section key={draw.drawNumber} className="rounded-2xl border border-zinc-800/90 bg-zinc-900/80 p-4 shadow-sm">
                <h2 className="mb-3 font-semibold text-amber-300">
                  {`Undian #${draw.drawNumber} · ${draw.winners.length} pemenang`}
                </h2>
                <ol className="space-y-2">
                  {draw.winners.map((winner) => (
                    <li
                      key={winner.position}
                      className="flex items-center gap-2.5 rounded-xl border border-zinc-800/70 bg-zinc-950/60 px-3 py-2 text-sm"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-semibold text-amber-300">
                        {winner.position}
                      </span>
                      <span className="font-mono text-xs text-zinc-400">{winner.nrp}</span>
                      <span className="text-zinc-700">·</span>
                      <span className="font-medium text-white">{winner.name}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ))
          )}
        </div>
      )}
    </div>
  )
}
