'use client'

import type { DrawWinner } from '@/lib/types'

export type WinnerBallSize = 'sm' | 'md' | 'lg'

const sizeClasses: Record<
  WinnerBallSize,
  { tile: string; number: string; badge: string; nrp: string; name: string }
> = {
  lg: { tile: 'min-h-24 px-2 py-2', number: 'text-2xl', badge: 'text-sm', nrp: 'text-base', name: 'text-base' },
  md: {
    tile: 'min-h-16 px-2 py-1.5',
    number: 'text-lg',
    badge: 'text-xs',
    nrp: 'text-sm',
    name: 'text-sm',
  },
  sm: {
    tile: 'min-h-11 px-1 py-1',
    number: 'text-xs',
    badge: 'text-[10px]',
    nrp: 'text-[11px]',
    name: 'text-xs',
  },
}

export function WinnerBall({
  position,
  winner,
  revealed,
  size = 'md',
}: {
  position: number
  winner?: DrawWinner
  revealed: boolean
  size?: WinnerBallSize
}) {
  const s = sizeClasses[size]

  if (!revealed || !winner) {
    return (
      <div
        data-testid="ball-tile"
        data-revealed="false"
        className={`ball-pop flex items-center justify-center rounded-full border-2 border-amber-200 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 font-bold text-red-900 shadow-[inset_0_-4px_8px_rgba(120,53,15,0.35),0_4px_10px_rgba(0,0,0,0.4)] ${s.tile}`}
      >
        <span aria-hidden="true" className={s.number}>
          {position}
        </span>
      </div>
    )
  }

  return (
    <div
      data-testid="ball-tile"
      data-revealed="true"
      className={`ball-reveal flex flex-col items-center justify-center rounded-xl border border-amber-400/80 bg-zinc-950/90 text-center shadow-[0_0_20px_rgba(251,191,36,0.2)] ${s.tile}`}
    >
      <span className={`font-semibold text-amber-300 ${s.badge}`}>{`#${winner.position}`}</span>
      <span className={`max-w-full font-mono text-zinc-200 ${s.nrp}`}>{winner.nrp}</span>
      <span className={`max-w-full break-words font-semibold leading-tight text-white ${s.name}`}>
        {winner.name}
      </span>
    </div>
  )
}
