import { newRelicState, parseRelics, type RelicState } from './ExpeditionRelics'
import { parseRuneBag, type RuneBag } from './RuneSystem'
import type { ReactionId } from './SynergySystem'

/**
 * Estado persistente de la expansión AM (guardado v16, `progress.expansion`). La Ascensión no lo
 * toca: runas, Códice, decisiones, perfiles, alquimia... persisten (cada sistema decide qué reinicia).
 */
export interface ExpansionState {
  /** Runas sueltas (persisten al Ascender). */
  runes: RuneBag
  /** Reliquia de la expedición en curso. */
  relics: RelicState
  /** Reacciones disparadas (estadística). */
  reactions: Record<ReactionId, number>
}

export function newExpansionState(): ExpansionState {
  return {
    runes: {},
    relics: newRelicState(),
    reactions: { thermal: 0, weakpoint: 0, overload: 0 },
  }
}

type Obj = Record<string, unknown>
export function asObj(v: unknown): Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {}
}
export function int(v: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.floor(Math.min(max, Math.max(min, v)))
}
export function str(v: unknown, fallback = '', max = 64): string {
  return typeof v === 'string' ? v.slice(0, max) : fallback
}

/** Guardado ≤ v15 (o corrupto): todo empieza vacío; nunca lanza. */
export function parseExpansion(v: unknown): ExpansionState {
  const o = asObj(v)
  const r = asObj(o['reactions'])
  return {
    runes: parseRuneBag(o['runes']),
    relics: parseRelics(o['relics']),
    reactions: { thermal: int(r['thermal'], 0), weakpoint: int(r['weakpoint'], 0), overload: int(r['overload'], 0) },
  }
}
