import { PRESTIGE } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'

/**
 * (11) Prestigio «Nueva Reserva»: con 5 estrellas (o la Crónica principal completa) se puede fundar
 * una reserva nueva. Se conservan Enciclopedia/Álbum, logros, cosméticos y genoma; el resto vuelve a
 * empezar. Se ganan Patentes Genéticas: +5 % de fondos y +3 % de calma cada una, para siempre.
 */
export interface PrestigeState {
  count: number
  patents: number
}

export function newPrestigeState(): PrestigeState {
  return { count: 0, patents: 0 }
}

export function patentsFor(speciesInPark: number): number {
  return PRESTIGE.basePatents + Math.floor(speciesInPark / PRESTIGE.speciesPerPatent)
}

export function parsePrestige(v: unknown): PrestigeState {
  const o = asRec(v)
  return { count: posInt(o['count'], 0, 0, 1e6), patents: posInt(o['patents'], 0, 0, 1e6) }
}
