export const SPIN_DURATION_MS = 3500
export const AFTER_EJECT_PAUSE_MS = 700

export function ejectIntervalMs(count: number): number {
  return count <= 30 ? 300 : 150
}

export function revealIntervalMs(count: number): number {
  if (count <= 12) return 1200
  if (count <= 30) return 700
  return 400
}
