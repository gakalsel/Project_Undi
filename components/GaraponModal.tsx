'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  markDrawRevealedAction,
  performDrawAction,
  type PerformDrawResult,
} from '@/app/actions/draws'
import { Modal } from '@/components/Modal'
import {
  AFTER_EJECT_PAUSE_MS,
  SPIN_DURATION_MS,
  ejectIntervalMs,
  revealIntervalMs,
} from '@/lib/garapon'
import { createSoundPlayer, type SoundPlayer } from '@/lib/sound'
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

export function GaraponModal({ eventId, count, onClose }: GaraponModalProps) {
  const titleId = useId()
  const [phase, setPhase] = useState<Phase>('ready')
  const [winners, setWinners] = useState<DrawWinner[]>([])
  const [ejectedCount, setEjectedCount] = useState(0)
  const [revealedCount, setRevealedCount] = useState(0)
  const [error, setError] = useState<ModalError | null>(null)

  const requestIdRef = useRef<string | null>(null)
  const mountedRef = useRef(true)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())
  const soundRef = useRef<SoundPlayer | null>(null)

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

  function getSound(): SoundPlayer {
    if (!soundRef.current) soundRef.current = createSoundPlayer()
    return soundRef.current
  }

  async function startDraw() {
    if (phase !== 'ready' && !(phase === 'error' && error?.retryable)) return

    const requestId = requestIdRef.current ?? newRequestId()
    requestIdRef.current = requestId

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

    // pastikan total waktu berputar minimal SPIN_DURATION_MS
    const remainingSpin = Math.max(0, SPIN_DURATION_MS - (Date.now() - startedAt))
    await sleep(remainingSpin)
    if (!mountedRef.current) return
    sound.stopRatchet()

    setWinners(result.winners)
    setPhase('ejecting')
    for (let i = 1; i <= count; i++) {
      await sleep(ejectIntervalMs(count))
      if (!mountedRef.current) return
      setEjectedCount(i)
      sound.pop()
    }

    await sleep(AFTER_EJECT_PAUSE_MS)
    if (!mountedRef.current) return

    setPhase('revealing')
    for (let i = 1; i <= count; i++) {
      await sleep(revealIntervalMs(count))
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

  const showBadge = phase !== 'done'
  const gridColumns = `repeat(${Math.min(Math.max(Math.ceil(Math.sqrt(count * 1.6)), 3), 10)}, minmax(0, 1fr))`

  const drumClass =
    'mx-auto flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-full border-4 border-amber-400 bg-gradient-to-b from-red-600 to-red-800 text-lg font-bold text-amber-200 shadow-[0_0_40px_rgba(251,191,36,0.35)]'

  const statusText: Record<Phase, string> = {
    ready: 'Klik garapon untuk memutar',
    spinning: 'Garapon berputar...',
    ejecting: 'Bola keluar...',
    revealing: 'Bola terbuka satu per satu...',
    done: 'Semua pemenang sudah terbuka.',
    error: '',
  }

  return (
    <Modal labelledBy={titleId} className="max-w-3xl">
      <div className="space-y-5 text-center">
        <div className="space-y-1">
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
            {phase === 'ready' ? (
              <button
                type="button"
                aria-label="Putar garapon"
                onClick={() => void startDraw()}
                className={`${drumClass} transition hover:scale-105`}
              >
                <span aria-hidden="true" className="text-4xl">
                  🎰
                </span>
                <span aria-hidden="true">Putar</span>
              </button>
            ) : null}
            {phase === 'spinning' ? (
              <div aria-hidden="true" className={drumClass}>
                <span className="text-4xl motion-safe:animate-spin">🎰</span>
              </div>
            ) : null}

            <p className="text-sm text-zinc-400">{statusText[phase]}</p>
            <p data-testid="ball-counter" className="text-sm font-medium text-zinc-300">
              {`${ejectedCount} / ${count} bola`}
            </p>

            <div data-testid="ball-tray" className="grid gap-2" style={{ gridTemplateColumns: gridColumns }}>
              {Array.from({ length: ejectedCount }, (_, index) => {
                const revealed = index < revealedCount
                const winner = winners[index]
                return (
                  <div
                    key={index}
                    data-testid="ball-tile"
                    data-revealed={revealed ? 'true' : 'false'}
                    className={
                      revealed
                        ? 'flex min-h-16 flex-col items-center justify-center rounded-xl border border-amber-400 bg-zinc-950 px-2 py-1.5'
                        : 'flex min-h-16 items-center justify-center rounded-full border-2 border-amber-300 bg-gradient-to-b from-amber-300 to-amber-500 font-bold text-red-900 shadow'
                    }
                  >
                    {revealed && winner ? (
                      <>
                        <span className="text-xs font-semibold text-amber-300">{`#${winner.position}`}</span>
                        <span className="font-mono text-sm text-zinc-200">{winner.nrp}</span>
                        <span className="text-sm font-semibold text-white">{winner.name}</span>
                      </>
                    ) : (
                      <span aria-hidden="true">{index + 1}</span>
                    )}
                  </div>
                )
              })}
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
      </div>
    </Modal>
  )
}
