'use client'

function DrumSvg({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 360 280"
      aria-hidden="true"
      className={`h-44 w-auto select-none sm:h-52 ${spinning ? '' : 'drop-shadow-[0_0_25px_rgba(251,191,36,0.25)]'}`}
    >
      <defs>
        <linearGradient id="garapon-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="55%" stopColor="#b91c1c" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id="garapon-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="garapon-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#78350f" />
          <stop offset="100%" stopColor="#451a03" />
        </linearGradient>
      </defs>

      {/* kaki & landasan */}
      <rect x="40" y="238" width="280" height="14" rx="7" fill="url(#garapon-wood)" />
      <rect x="62" y="196" width="16" height="52" rx="6" fill="url(#garapon-wood)" transform="rotate(-18 70 222)" />
      <rect x="282" y="196" width="16" height="52" rx="6" fill="url(#garapon-wood)" transform="rotate(18 290 222)" />

      {/* badan drum */}
      <g
        className={spinning ? 'garapon-drum-shake' : undefined}
        style={{ transformOrigin: '170px 125px', transformBox: 'view-box' }}
      >
        <rect x="70" y="58" width="200" height="134" rx="26" fill="url(#garapon-body)" stroke="#fbbf24" strokeWidth="4" />
        <ellipse cx="78" cy="125" rx="14" ry="60" fill="#7f1d1d" stroke="#f59e0b" strokeWidth="3" />
        <rect x="104" y="60" width="14" height="130" fill="url(#garapon-gold)" />
        <rect x="222" y="60" width="14" height="130" fill="url(#garapon-gold)" />
        {[82, 108, 134, 160, 186].map((y) => (
          <g key={y}>
            <circle cx="111" cy={y} r="2.6" fill="#7c2d12" />
            <circle cx="229" cy={y} r="2.6" fill="#7c2d12" />
          </g>
        ))}
        <circle cx="170" cy="125" r="30" fill="#7f1d1d" stroke="url(#garapon-gold)" strokeWidth="4" />
        <text
          x="170"
          y="136"
          textAnchor="middle"
          fontSize="30"
          fontWeight="700"
          fill="#fde68a"
          fontFamily="sans-serif"
        >
          当
        </text>
        <ellipse cx="170" cy="58" rx="86" ry="8" fill="#fca5a5" opacity="0.35" />
      </g>

      {/* corong keluar bola */}
      <path
        d="M214 190 L268 190 L290 232 L236 232 Z"
        fill="#991b1b"
        stroke="#f59e0b"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <ellipse cx="263" cy="232" rx="27" ry="6" fill="#450a0a" stroke="#f59e0b" strokeWidth="2" />

      {/* engkol */}
      <g
        className={spinning ? 'garapon-crank-spin' : undefined}
        style={{ transformOrigin: '292px 125px', transformBox: 'view-box' }}
      >
        <rect x="284" y="119" width="16" height="12" rx="4" fill="url(#garapon-gold)" />
        <line x1="292" y1="125" x2="292" y2="72" stroke="url(#garapon-gold)" strokeWidth="9" strokeLinecap="round" />
        <circle cx="292" cy="68" r="11" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="3" />
      </g>
    </svg>
  )
}

export function GaraponDrum({ spinning, onSpin }: { spinning: boolean; onSpin?: () => void }) {
  if (spinning) {
    return (
      <div className="mx-auto flex justify-center py-1">
        <DrumSvg spinning />
      </div>
    )
  }

  return (
    <button
      type="button"
      aria-label="Putar garapon"
      onClick={onSpin}
      className="mx-auto flex cursor-pointer justify-center rounded-3xl px-2 py-1 transition hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 active:scale-95"
    >
      <DrumSvg spinning={false} />
    </button>
  )
}
