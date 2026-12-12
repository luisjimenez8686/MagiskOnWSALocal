import { newRelicState, parseRelics, type RelicState } from './ExpeditionRelics'
import { parseRuneBag, type RuneBag } from './RuneSystem'
import type { ReactionId } from './SynergySystem'
import { newVowState, parseVows, type VowState } from './VowSystem'
import { newRiftState, parseRift, type RiftState } from './WeeklyRiftSystem'
import { newAutoForgeState, parseAutoForge, type AutoForgeState } from './AutoForgeSystem'
import { newAlchemyState, parseAlchemy, type AlchemyState } from './AlchemySystem'
import { newLoadoutState, parseLoadouts, type LoadoutState } from './LoadoutSystem'
import { newDeskState, parseDesk, type DeskState } from './DeskSystem'
import { newCodexState, parseCodex, type CodexState } from './CodexSystem'
import { newDayLog, parseDayLog, type DayLog } from './DayLog'
import { newBookTwoState, parseBookTwo, type BookTwoState } from './story/BookTwo'

/** Despliegue del ejército: total (come y ataca siempre) o Guarnición (solo contra Élites/Jefes). */
export type ArmyMode = 'full' | 'garrison'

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
  /** Votos del Reino (Ascensión). */
  vows: VowState
  /** Fisura del Vacío semanal. */
  rift: RiftState
  armyMode: ArmyMode
  autoForge: AutoForgeState
  alchemy: AlchemyState
  loadouts: LoadoutState
  desk: DeskState
  /** Páginas Perdidas del Códice (persisten al Ascender). */
  codex: CodexState
  /** Diario de hoy para el Pergamino del día. */
  dayLog: DayLog
  /** Decisión del Libro Segundo. */
  book2: BookTwoState
}

export function newExpansionState(): ExpansionState {
  return {
    runes: {},
    relics: newRelicState(),
    reactions: { thermal: 0, weakpoint: 0, overload: 0 },
    vows: newVowState(),
    rift: newRiftState(),
    armyMode: 'full',
    autoForge: newAutoForgeState(),
    alchemy: newAlchemyState(),
    loadouts: newLoadoutState(),
    desk: newDeskState(),
    codex: newCodexState(),
    dayLog: newDayLog(),
    book2: newBookTwoState(),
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
    vows: parseVows(o['vows']),
    rift: parseRift(o['rift']),
    armyMode: o['armyMode'] === 'garrison' ? 'garrison' : 'full',
    autoForge: parseAutoForge(o['autoForge']),
    alchemy: parseAlchemy(o['alchemy']),
    loadouts: parseLoadouts(o['loadouts']),
    desk: parseDesk(o['desk']),
    codex: parseCodex(o['codex']),
    dayLog: parseDayLog(o['dayLog']),
    book2: parseBookTwo(o['book2']),
  }
}
