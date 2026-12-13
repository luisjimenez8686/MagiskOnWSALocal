import { OFFLINE } from '../config'

/**
 * Producción ausente: los visitantes siguen pagando y el escuadrón sigue combatiendo hasta 12 h con los fondos/min del momento del
 * guardado. La incubadora NO avanza ausente (solo con enfoque real) y el bienestar se congela.
 */
export interface OfflineReport {
  seconds: number
  funds: number
  capped: boolean
  /** (Combate F2) Combate automático ausente. */
  defeats: number
  dna: number
  xp: number
  unlocked: number
}

export function computeOffline(lastSaved: number, now: number, fundsPerMinute: number): OfflineReport | null {
  const elapsed = Math.max(0, (now - lastSaved) / 1000)
  if (elapsed < OFFLINE.minSeconds) return null
  const seconds = Math.min(elapsed, OFFLINE.maxSeconds)
  return { seconds, funds: Math.floor((Math.max(0, fundsPerMinute) / 60) * seconds), capped: elapsed > OFFLINE.maxSeconds, defeats: 0, dna: 0, xp: 0, unlocked: 0 }
}
