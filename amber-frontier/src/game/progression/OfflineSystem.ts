import { OFFLINE } from '../config'
import type { SpeciesId } from '../speciesCatalog'

/**
 * Producción ausente: los visitantes siguen pagando y el escuadrón sigue combatiendo hasta 12 h con los fondos/min del momento del
 * guardado. La incubadora NO avanza ausente (solo con enfoque real) y el bienestar se congela.
 * (L4·80) El informe alimenta la tarjeta de regreso: bajas, especies nuevas, nidos, material y lo que espera.
 */
export interface OfflineReport {
  seconds: number
  funds: number
  capped: boolean
  /** (Combate F2) Combate automático ausente. */
  defeats: number
  dna: number
  xp: number
  /** Especies que ya se pueden traer al Parque. */
  species: SpeciesId[]
  /** Madera y piedra de las oleadas superadas. */
  wood: number
  stone: number
  /** Huevos de los nidos que se abrieron, y los que esperan en la incubadora. */
  hatched: number
  eggs: number
  /** Suministros del Parque que han quedado bajos. */
  low: number
}

export function computeOffline(lastSaved: number, now: number, fundsPerMinute: number): OfflineReport | null {
  const elapsed = Math.max(0, (now - lastSaved) / 1000)
  if (elapsed < OFFLINE.minSeconds) return null
  const seconds = Math.min(elapsed, OFFLINE.maxSeconds)
  return { seconds, funds: Math.floor((Math.max(0, fundsPerMinute) / 60) * seconds), capped: elapsed > OFFLINE.maxSeconds, defeats: 0, dna: 0, xp: 0, species: [], wood: 0, stone: 0, hatched: 0, eggs: 0, low: 0 }
}
