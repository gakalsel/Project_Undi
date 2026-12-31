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
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      active ? 'bg-amber-400 text-zinc-950' : 'text-zinc-300 hover:text-white'
    }`

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Menu peserta" className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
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
            <p className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-center text-zinc-400">
              Belum ada pemenang.
            </p>
          ) : (
            winners.map((draw) => (
              <section key={draw.drawNumber} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <h2 className="mb-2 font-semibold text-amber-300">
                  {`Gacha #${draw.drawNumber} · ${draw.winners.length} pemenang`}
                </h2>
                <ol className="space-y-1.5">
                  {draw.winners.map((winner) => (
                    <li key={winner.position} className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className="w-8 shrink-0 text-zinc-500">{`#${winner.position}`}</span>
                      <span className="font-mono text-zinc-300">{winner.nrp}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-white">{winner.name}</span>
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
