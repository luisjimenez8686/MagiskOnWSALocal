import { newRaidRecords, newRetoState, parseRaidRecords, parseReto, type RaidRecords, type RetoState } from '../endgame/Challenge'
import { newGrants, parseGrants, type GrantState } from '../endgame/Grants'
import { asRec } from '../ExpeditionSystem'
import { newBarter, parseBarter, type BarterState } from './Barter'
import { newRecycle, parseRecycle, type RecycleState } from './Recycle'
import { parseTech, type TechId } from './TechTree'

/**
 * (L4·71–77) Todo lo que guarda la economía científica: tecnologías, Barco de Suministros, reciclaje, subvenciones,
 * marcas de las incursiones y retos. Sección opcional `works`; sobrevive entera a la Nueva Reserva.
 */
export interface WorksState {
  tech: TechId[]
  barter: BarterState
  recycle: RecycleState
  grants: GrantState
  raids: RaidRecords
  reto: RetoState
}

export function newWorks(): WorksState {
  return { tech: [], barter: newBarter(), recycle: newRecycle(), grants: newGrants(), raids: newRaidRecords(), reto: newRetoState() }
}

/** Sección guardada → estado válido; lo ausente o roto empieza de cero sin afectar al resto. Nunca lanza. */
export function parseWorks(v: unknown): WorksState {
  const o = asRec(v)
  return {
    tech: parseTech(o['tech']),
    barter: parseBarter(o['barter']),
    recycle: parseRecycle(o['recycle']),
    grants: parseGrants(o['grants']),
    raids: parseRaidRecords(o['raids']),
    reto: parseReto(o['reto']),
  }
}
