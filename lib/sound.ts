export type SoundPlayer = {
  ratchet(): void
  stopRatchet(): void
  pop(): void
  ding(): void
  fanfare(): void
  setMuted(muted: boolean): void
  dispose(): void
}

const MUTED_KEY = 'undian:muted'
const MASTER_VOLUME = 0.5

type AudioContextCtor = new () => AudioContext

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as typeof window & { webkitAudioContext?: AudioContextCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

export function createSoundPlayer(): SoundPlayer {
  let ctx: AudioContext | null = null
  let master: GainNode | null = null
  let muted = false
  let ratchetTimer: ReturnType<typeof setInterval> | null = null

  function ensureContext(): AudioContext | null {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      return ctx
    }
    const Ctor = getAudioContextCtor()
    if (!Ctor) return null
    try {
      ctx = new Ctor()
      master = ctx.createGain()
      master.gain.value = muted ? 0 : MASTER_VOLUME
      master.connect(ctx.destination)
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      return ctx
    } catch {
      ctx = null
      master = null
      return null
    }
  }

  function tone(freq: number, startOffsetSec: number, duration: number, type: OscillatorType, peak: number) {
    if (muted) return
    const context = ensureContext()
    if (!context || !master) return
    const t0 = context.currentTime + startOffsetSec
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    gain.gain.setValueAtTime(0.0001, t0)
    gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + duration + 0.03)
  }

  function click() {
    if (muted) return
    const context = ensureContext()
    if (!context || !master) return
    const t0 = context.currentTime
    const osc = context.createOscillator()
    const gain = context.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(1300 + Math.random() * 500, t0)
    gain.gain.setValueAtTime(0.1, t0)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03)
    osc.connect(gain)
    gain.connect(master)
    osc.start(t0)
    osc.stop(t0 + 0.04)
  }

  function stopRatchetInternal() {
    if (ratchetTimer !== null) {
      clearInterval(ratchetTimer)
      ratchetTimer = null
    }
  }

  return {
    ratchet() {
      if (ratchetTimer !== null) return
      click()
      ratchetTimer = setInterval(click, 90)
    },
    stopRatchet() {
      stopRatchetInternal()
    },
    pop() {
      tone(520, 0, 0.12, 'triangle', 0.45)
      tone(780, 0.03, 0.1, 'sine', 0.22)
    },
    ding() {
      tone(988, 0, 0.18, 'sine', 0.35)
      tone(1319, 0.09, 0.28, 'sine', 0.35)
    },
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5]
      notes.forEach((freq, index) => {
        tone(freq, index * 0.12, index === notes.length - 1 ? 0.5 : 0.18, 'triangle', 0.35)
      })
    },
    setMuted(next: boolean) {
      muted = next
      if (next) stopRatchetInternal()
      if (master && ctx) master.gain.setValueAtTime(next ? 0 : MASTER_VOLUME, ctx.currentTime)
    },
    dispose() {
      stopRatchetInternal()
      try {
        if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {})
      } catch {
        // abaikan
      }
      ctx = null
      master = null
    },
  }
}

export function loadMuted(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(MUTED_KEY) === '1'
  } catch {
    return false
  }
}

export function saveMuted(muted: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (muted) window.localStorage.setItem(MUTED_KEY, '1')
    else window.localStorage.removeItem(MUTED_KEY)
  } catch {
    // localStorage tidak tersedia — abaikan
  }
}
