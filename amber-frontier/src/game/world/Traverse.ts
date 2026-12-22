import { COMBAT, TRAVERSE } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import type { Rng } from '../types'
import { BIOME_IDS, isPlayableBiome, type BiomeId } from './biomes'

/**
 * (L4·30) Travesía del Archipiélago: tres islas al azar encadenadas en un solo viaje de 18 oleadas.
 * Se anota todo lo ganado en ruta y, al caer el tercer Jefe Apex, se paga un 35 % adicional del total.
 * Lógica pura; el estado vive en la sección opcional `endgame.traverse`.
 */
export interface TraverseState {
  active: boolean
  /** Islas del viaje, en orden (vacío sin viaje). */
  legs: BiomeId[]
  /** Etapa en curso (0..2). */
  leg: number
  /** Ganancias del viaje, sobre las que se calcula la prima. */
  funds: number
  xp: number
  rations: number
  wood: number
  stone: number
  /** Travesías completadas (permanente). */
  runs: number
}

export function newTraverse(): TraverseState {
  return { active: false, legs: [], leg: 0, funds: 0, xp: 0, rations: 0, wood: 0, stone: 0, runs: 0 }
}

/** Oleadas de una travesía completa. */
export const TRAVERSE_WAVES = TRAVERSE.legs * COMBAT.waves

/** Sortea las islas del viaje entre las abiertas, sin repetir; null si no hay bastantes. */
export function rollLegs(rng: Rng, unlocked: (b: BiomeId) => boolean): BiomeId[] | null {
  const pool: BiomeId[] = BIOME_IDS.filter(unlocked)
  if (pool.length < TRAVERSE.legs) return null
  const out: BiomeId[] = []
  while (out.length < TRAVERSE.legs) {
    const b = pool.splice(Math.floor(rng() * pool.length), 1)[0]
    if (b === undefined) return null
    out.push(b)
  }
  return out
}

/** Isla de la etapa en curso (null sin viaje). */
export function currentLeg(s: TraverseState): BiomeId | null {
  return s.active ? (s.legs[s.leg] ?? null) : null
}

/** Oleadas superadas del viaje con la expedición en la oleada `stage` (1..6). */
export function wavesDone(s: TraverseState, stage: number): number {
  return s.active ? s.leg * COMBAT.waves + Math.max(0, Math.min(COMBAT.waves, stage) - 1) : 0
}

export function beginTraverse(s: TraverseState, legs: BiomeId[]): void {
  s.active = true
  s.legs = legs
  s.leg = 0
  s.funds = s.xp = s.rations = s.wood = s.stone = 0
}

export function endTraverse(s: TraverseState): void {
  s.active = false
  s.legs = []
  s.leg = 0
}

const MAX = 1e12

/** Lee la travesía guardada: nunca lanza; un viaje incoherente se descarta y conserva el historial. */
export function parseTraverse(v: unknown): TraverseState {
  const s = newTraverse()
  const o = asRec(v)
  s.runs = posInt(o['runs'], 0, 0, 1e6)
  const legs = Array.isArray(o['legs']) ? (o['legs'] as unknown[]).filter(isPlayableBiome) : []
  if (o['active'] !== true || legs.length !== TRAVERSE.legs || new Set(legs).size !== legs.length) return s
  s.active = true
  s.legs = legs
  s.leg = posInt(o['leg'], 0, 0, TRAVERSE.legs - 1)
  s.funds = posInt(o['funds'], 0, 0, MAX)
  s.xp = posInt(o['xp'], 0, 0, MAX)
  s.rations = posInt(o['rations'], 0, 0, MAX)
  s.wood = posInt(o['wood'], 0, 0, MAX)
  s.stone = posInt(o['stone'], 0, 0, MAX)
  return s
}
