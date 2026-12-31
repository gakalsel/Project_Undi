'use client'

const OCTAGON_POINTS = '100,12 162,38 188,100 162,162 100,188 38,162 12,100 38,38'
const INNER_OCTAGON_POINTS = '100,24 154,46 176,100 154,154 100,176 46,154 24,100 46,46'
const RIVETS: Array<[number, number]> = [
  [100, 19],
  [157, 43],
  [181, 100],
  [157, 157],
  [100, 181],
  [43, 157],
  [19, 100],
  [43, 43],
]

function DrumGraphic({ spinning }: { spinning: boolean }) {
  return (
    <div
      className={`relative mx-auto aspect-[6/5] w-60 select-none sm:w-72 ${
        spinning ? '' : 'drop-shadow-[0_0_28px_rgba(251,191,36,0.22)]'
      }`}
    >
      {/* Stand kayu & corong keluar bola (diam) */}
      <svg viewBox="0 0 288 240" aria-hidden="true" className="h-full w-full">
        <defs>
          <linearGradient id="garapon-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#92400e" />
            <stop offset="100%" stopColor="#451a03" />
          </linearGradient>
          <linearGradient id="garapon-gold-stand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>

        {/* Kaki penopang A-frame */}
        <path
          d="M136 108 L78 218 L98 218 L144 128 L190 218 L210 218 L152 108 Z"
          fill="url(#garapon-wood)"
          stroke="#78350f"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Landasan bawah */}
        <rect x="34" y="214" width="220" height="14" rx="7" fill="url(#garapon-wood)" stroke="#b45309" strokeWidth="1.5" />

        {/* Corong keluar bola */}
        <path
          d="M174 166 L210 174 L228 214 L188 214 Z"
          fill="#991b1b"
          stroke="#f59e0b"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <ellipse cx="208" cy="214" rx="20" ry="5" fill="#450a0a" stroke="#f59e0b" strokeWidth="2" />
      </svg>

      {/* Badan drum oktagonal yang berputar penuh 360 derajat pada poros tengah */}
      <div
        className={`pointer-events-none absolute left-1/2 top-[45%] w-[63%] -translate-x-1/2 -translate-y-1/2 ${
          spinning ? 'garapon-wheel-spin' : ''
        }`}
      >
        <svg viewBox="0 0 200 200" aria-hidden="true" className="h-auto w-full overflow-visible">
          <defs>
            <radialGradient id="garapon-drum-fill" cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#b91c1c" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </radialGradient>
            <linearGradient id="garapon-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          {/* Oktagon luar */}
          <polygon
            points={OCTAGON_POINTS}
            fill="url(#garapon-drum-fill)"
            stroke="url(#garapon-gold)"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          {/* Ring dalam */}
          <polygon
            points={INNER_OCTAGON_POINTS}
            fill="none"
            stroke="#fbbf24"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Jeruji & panel agar putaran 360° terlihat jelas */}
          <g stroke="#fbbf24" strokeOpacity="0.35" strokeWidth="2.5">
            <line x1="100" y1="24" x2="100" y2="176" />
            <line x1="24" y1="100" x2="176" y2="100" />
            <line x1="46" y1="46" x2="154" y2="154" />
            <line x1="154" y1="46" x2="46" y2="154" />
          </g>

          {/* Paku keling emas di setiap sudut oktagon */}
          {RIVETS.map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="3.5" fill="#fde68a" stroke="#78350f" strokeWidth="1" />
          ))}

          {/* Bola-bola kecil di dalam drum */}
          <circle cx="72" cy="70" r="8" fill="#fbbf24" stroke="#fef08a" strokeWidth="1.5" />
          <circle cx="128" cy="74" r="7.5" fill="#f87171" stroke="#fecaca" strokeWidth="1.5" />
          <circle cx="68" cy="126" r="7.5" fill="#34d399" stroke="#a7f3d0" strokeWidth="1.5" />
          <circle cx="126" cy="130" r="8" fill="#60a5fa" stroke="#bfdbfe" strokeWidth="1.5" />

          {/* Lingkaran tengah & kanji 当 */}
          <circle cx="100" cy="100" r="30" fill="#7f1d1d" stroke="url(#garapon-gold)" strokeWidth="4" />
          <text
            x="100"
            y="110"
            textAnchor="middle"
            fontSize="28"
            fontWeight="700"
            fill="#fde68a"
            fontFamily="sans-serif"
          >
            当
          </text>

          {/* Tuas engkol yang ikut berputar bersama drum */}
          <line x1="100" y1="100" x2="100" y2="34" stroke="url(#garapon-gold)" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
          <circle cx="100" cy="30" r="7" fill="#fef08a" stroke="#b45309" strokeWidth="2.5" />
        </svg>
      </div>

      {/* Tutup poros tengah (diam di atas poros) */}
      <svg
        viewBox="0 0 288 240"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <circle cx="144" cy="108" r="8" fill="#fde68a" stroke="#92400e" strokeWidth="2.5" />
      </svg>
    </div>
  )
}

export function GaraponDrum({ spinning, onSpin }: { spinning: boolean; onSpin?: () => void }) {
  if (spinning) {
    return (
      <div className="mx-auto flex justify-center py-1">
        <DrumGraphic spinning />
      </div>
    )
  }

  return (
    <button
      type="button"
      aria-label="Putar garapon"
      onClick={onSpin}
      className="mx-auto flex cursor-pointer justify-center rounded-3xl px-3 py-1 transition hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 active:scale-95"
    >
      <DrumGraphic spinning={false} />
    </button>
  )
}
