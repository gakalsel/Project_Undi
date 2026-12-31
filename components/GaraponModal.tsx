'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  markDrawRevealedAction,
  performDrawAction,
  type PerformDrawResult,
} from '@/app/actions/draws'
import { Modal } from '@/components/Modal'
import { GaraponDrum } from '@/components/garapon/GaraponDrum'
import { WinnerBall, type WinnerBallSize } from '@/components/garapon/WinnerBall'
import {
  AFTER_EJECT_PAUSE_MS,
  SPIN_DURATION_MS,
  ejectIntervalMs,
  revealIntervalMs,
} from '@/lib/garapon'
import { createSoundPlayer, loadMuted, saveMuted, type SoundPlayer } from '@/lib/sound'
import type { DrawWinner } from '@/lib/types'

export type GaraponModalProps = { eventId: string; count: number; onClose: () => void }

type Phase = 'ready' | 'spinning' | 'ejecting' | 'revealing' | 'done' | 'error'

type ModalError = { message: string; retryable: boolean }

function newRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function ballSizeFor(count: number): WinnerBallSize {
  if (count <= 12) return 'lg'
  if (count <= 30) return 'md'
  return 'sm'
}

const CONFETTI_COLORS = ['#fbbf24', '#f87171', '#34d399', '#60a5fa', '#f472b6', '#fde68a']

export function GaraponModal({ eventId, count, onClose }: GaraponModalProps) {
  const titleId = useId()
  const [phase, setPhase] = useState<Phase>('ready')
  const [winners, setWinners] = useState<DrawWinner[]>([])
  const [ejectedCount, setEjectedCount] = useState(0)
  const [revealedCount, setRevealedCount] = useState(0)
  const [error, setError] = useState<ModalError | null>(null)
  // Popup ini hanya dirender di client (setelah tombol Mulai Undian diklik), jadi
  // membaca localStorage / matchMedia di initializer aman dari hydration mismatch.
  const [muted, setMuted] = useState<boolean>(() => loadMuted())
  const [reduceMotion] = useState<boolean>(() => prefersReducedMotion())

  const requestIdRef = useRef<string | null>(null)
  const mountedRef = useRef(true)
  const mutedRef = useRef(muted)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())
  const soundRef = useRef<SoundPlayer | null>(null)
  const trayRef = useRef<HTMLDivElement>(null)

  const sleep = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(() => {
          timersRef.current.delete(id)
          resolve()
        }, ms)
        timersRef.current.add(id)
      }),
    [],
  )

  useEffect(() => {
    mountedRef.current = true
    const timers = timersRef.current
    return () => {
      mountedRef.current = false
      for (const id of timers) clearTimeout(id)
      timers.clear()
      soundRef.current?.dispose()
      soundRef.current = null
    }
  }, [])

  // Untuk jumlah bola besar, gulir otomatis ke bola yang baru terbuka.
  useEffect(() => {
    if (count <= 30 || revealedCount === 0) return
    const tray = trayRef.current
    const tile = tray?.querySelectorAll<HTMLElement>('[data-testid="ball-tile"]')[revealedCount - 1]
    if (tile && typeof tile.scrollIntoView === 'function') {
      tile.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
    }
  }, [revealedCount, count, reduceMotion])

  function getSound(): SoundPlayer {
    if (!soundRef.current) {
      soundRef.current = createSoundPlayer()
      soundRef.current.setMuted(mutedRef.current)
    }
    return soundRef.current
  }

  function toggleMute() {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
    saveMuted(next)
    soundRef.current?.setMuted(next)
  }

  async function startDraw() {
    if (phase !== 'ready' && !(phase === 'error' && error?.retryable)) return

    const requestId = requestIdRef.current ?? newRequestId()
    requestIdRef.current = requestId
    const speed = reduceMotion ? 0.25 : 1

    setError(null)
    setPhase('spinning')
    const startedAt = Date.now()
    const sound = getSound()
    sound.ratchet()

    let result: PerformDrawResult
    try {
      result = await performDrawAction({ eventId, count, requestId })
    } catch {
      if (!mountedRef.current) return
      sound.stopRatchet()
      setError({ message: 'Terjadi kesalahan koneksi. Periksa koneksi lalu coba lagi.', retryable: true })
      setPhase('error')
      return
    }
    if (!mountedRef.current) return

    if (!result.ok) {
      sound.stopRatchet()
      setError({ message: result.message, retryable: result.code === 'UNKNOWN' })
      setPhase('error')
      return
    }

    // pastikan total waktu berputar minimal SPIN_DURATION_MS (x skala reduced-motion)
    const remainingSpin = Math.max(0, SPIN_DURATION_MS * speed - (Date.now() - startedAt))
    await sleep(remainingSpin)
    if (!mountedRef.current) return
    sound.stopRatchet()

    setWinners(result.winners)
    setPhase('ejecting')
    for (let i = 1; i <= count; i++) {
      await sleep(ejectIntervalMs(count) * speed)
      if (!mountedRef.current) return
      setEjectedCount(i)
      sound.pop()
    }

    await sleep(AFTER_EJECT_PAUSE_MS * speed)
    if (!mountedRef.current) return

    setPhase('revealing')
    for (let i = 1; i <= count; i++) {
      await sleep(revealIntervalMs(count) * speed)
      if (!mountedRef.current) return
      setRevealedCount(i)
      sound.ding()
    }

    try {
      await markDrawRevealedAction(result.drawId)
    } catch {
      // gagal menandai bukan alasan menggagalkan undian; panitia bisa menandai manual dari riwayat
    }
    if (!mountedRef.current) return
    setPhase('done')
    sound.fanfare()
  }

  const confetti = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${((i * 13) % 10) / 10}s`,
        duration: `${1.8 + ((i * 7) % 10) / 10}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        width: i % 3 === 0 ? '8px' : '6px',
        height: i % 3 === 0 ? '14px' : '10px',
      })),
    [],
  )

  const showBadge = phase !== 'done'
  const gridColumns = `repeat(${Math.min(Math.max(Math.ceil(Math.sqrt(count * 1.6)), 3), 10)}, minmax(0, 1fr))`
  const ballSize = ballSizeFor(count)

  const statusText: Record<Phase, string> = {
    ready: 'Klik garapon untuk memutar',
    spinning: 'Garapon berputar...',
    ejecting: 'Bola keluar...',
    revealing: 'Bola terbuka satu per satu...',
    done: 'Semua pemenang sudah terbuka.',
    error: '',
  }

  return (
    <Modal
      labelledBy={titleId}
      className="max-w-3xl border-amber-500/40 bg-gradient-to-b from-indigo-950 via-zinc-950 to-red-950/80"
    >
      <button
        type="button"
        aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
        onClick={toggleMute}
        className="absolute right-3 top-3 rounded-full border border-zinc-700 bg-zinc-900/80 px-3 py-1.5 text-sm text-zinc-200 transition hover:border-amber-400 hover:text-amber-300"
      >
        <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
      </button>

      <div className="relative space-y-5 text-center">
        <div className="space-y-1 pt-1">
          <h2 id={titleId} className="text-2xl font-bold text-amber-300">
            Undian Gacha
          </h2>
          {showBadge ? <p className="text-sm font-medium text-zinc-300">{`${count} pemenang`}</p> : null}
        </div>

        {phase === 'error' && error ? (
          <div className="space-y-4 py-4">
            <p
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
            >
              {error.message}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {error.retryable ? (
                <button
                  type="button"
                  onClick={() => void startDraw()}
                  className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300"
                >
                  Coba lagi
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-600 px-4 py-2 text-sm text-zinc-200 transition hover:border-zinc-400 hover:text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <>
            {phase === 'ready' ? <GaraponDrum spinning={false} onSpin={() => void startDraw()} /> : null}
            {phase === 'spinning' ? <GaraponDrum spinning /> : null}

            <p className="text-sm text-zinc-300">{statusText[phase]}</p>
            <p data-testid="ball-counter" className="text-sm font-medium text-amber-200">
              {`${ejectedCount} / ${count} bola`}
            </p>

            <div ref={trayRef} data-testid="ball-tray" className="grid gap-2" style={{ gridTemplateColumns: gridColumns }}>
              {Array.from({ length: ejectedCount }, (_, index) => (
                <WinnerBall
                  key={index}
                  position={index + 1}
                  winner={winners[index]}
                  revealed={index < revealedCount}
                  size={ballSize}
                />
              ))}
            </div>

            {phase === 'done' ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-amber-400 px-6 py-2.5 font-semibold text-zinc-950 transition hover:bg-amber-300"
              >
                Selesai
              </button>
            ) : null}
          </>
        )}

        {phase === 'done' && !reduceMotion ? (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {confetti.map((piece, index) => (
              <span
                key={index}
                className="confetti-piece"
                style={{
                  left: piece.left,
                  width: piece.width,
                  height: piece.height,
                  backgroundColor: piece.color,
                  animationDelay: piece.delay,
                  animationDuration: piece.duration,
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
