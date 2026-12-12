import { OFFLINE } from '../config'

/**
 * Producción ausente: los visitantes siguen pagando hasta 12 h con los fondos/min del momento del
 * guardado. La incubadora NO avanza ausente (solo con enfoque real) y el bienestar se congela.
 */
export interface OfflineReport {
  seconds: number
  funds: number
  capped: boolean
}

export function computeOffline(lastSaved: number, now: number, fundsPerMinute: number): OfflineReport | null {
  const elapsed = Math.max(0, (now - lastSaved) / 1000)
  if (elapsed < OFFLINE.minSeconds || fundsPerMinute <= 0) return null
  const seconds = Math.min(elapsed, OFFLINE.maxSeconds)
  return { seconds, funds: Math.floor((fundsPerMinute / 60) * seconds), capped: elapsed > OFFLINE.maxSeconds }
}
