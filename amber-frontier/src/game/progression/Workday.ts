import type { CampAnecdote } from '../CampVisitor'
import { asRec, posInt } from '../ExpeditionSystem'
import { SPECIES_IDS, type SpeciesId } from '../speciesCatalog'

/**
 * (L4·80) La jornada: lo conseguido desde la última ausencia larga. Sin nadie delante no se gana nada (solo los huevos
 * siguen incubándose), así que el resumen de vuelta recuerda en qué punto se dejó el trabajo, quién nació y qué espera.
 */
export interface Workday {
  /** Segundos jugados con alguien delante. */
  seconds: number
  funds: number
  defeats: number
  dna: number
  wood: number
  stone: number
  /** Crías nacidas, de la incubadora y de los nidos. */
  hatched: number
  /** Especies nuevas que llegaron al Parque. */
  species: SpeciesId[]
  /** Último instante (ms) con alguien delante; 0 = todavía ninguno. */
  last: number
  /** Ausencias acumuladas (ms) desde el principio de la partida: los encargos y el barco no corren mientras tanto. */
  gone: number
}

/** Lo que enseña la tarjeta de vuelta. */
export interface ReturnReport {
  readonly day: Workday
  /** Segundos que ha descansado el equipo. */
  readonly away: number
  /** Crías que nacieron mientras tanto (los huevos no esperan a nadie), por orden de llegada. */
  readonly born: readonly SpeciesId[]
  /** Huevos en la incubadora y suministros del Parque que están bajos. */
  readonly eggs: number
  readonly low: number
  /** (L5·6) Quién se asomó al campamento. */
  readonly visit?: CampAnecdote | undefined
  /** Descanso corto: solo la anécdota, sin cerrar la jornada. */
  readonly brief?: boolean
}

export function newWorkday(last = 0, gone = 0): Workday {
  return { seconds: 0, funds: 0, defeats: 0, dna: 0, wood: 0, stone: 0, hatched: 0, species: [], last, gone }
}

/** Alguien ha vuelto en `now`: la ausencia se descuenta del reloj de los encargos. Devuelve cuánto duró (s). */
export function comeBack(d: Workday, now: number): number {
  const ms = d.last > 0 ? Math.max(0, now - d.last) : 0
  d.gone += ms
  d.last = now
  return ms / 1000
}

/** Sección opcional del guardado: lo que falte o esté roto empieza de cero. `saved` = instante del guardado. */
export function parseWorkday(raw: unknown, saved: number): Workday {
  const o = asRec(raw)
  const d = newWorkday(posInt(o['last'], saved, 0, Number.MAX_SAFE_INTEGER), posInt(o['gone'], 0, 0, Number.MAX_SAFE_INTEGER))
  for (const k of ['seconds', 'funds', 'defeats', 'dna', 'wood', 'stone', 'hatched'] as const) d[k] = posInt(o[k], 0, 0, Number.MAX_SAFE_INTEGER)
  const list: readonly unknown[] = Array.isArray(o['species']) ? o['species'] : []
  d.species = SPECIES_IDS.filter((id) => list.includes(id))
  return d
}
