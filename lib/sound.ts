export type SoundPlayer = {
  ratchet(): void
  stopRatchet(): void
  pop(): void
  ding(): void
  fanfare(): void
  setMuted(muted: boolean): void
  dispose(): void
}

// Stub sementara — suara Web Audio asli diisi di Task 11.
export function createSoundPlayer(): SoundPlayer {
  return {
    ratchet() {},
    stopRatchet() {},
    pop() {},
    ding() {},
    fanfare() {},
    setMuted() {},
    dispose() {},
  }
}

export function loadMuted(): boolean {
  return false
}

export function saveMuted(muted: boolean): void {
  void muted
}
