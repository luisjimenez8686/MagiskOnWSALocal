import { SOFT_NIGHT } from '../game/config'

/**
 * (L5·75) Cuánta fuerza conservan los destellos: 1 a plena luz y menos en la «noche de oficina». La fija el Renderer una vez por
 * fotograma y la leen quienes pintan relámpagos, flashes de cámara, faros y balizas.
 */
export const soft = { on: false, bolt: 1, flash: 1, beam: 1, still: false }

/** (L5·96) Con menos movimiento no hay relámpagos ni flashes, de día ni de noche, y nada se mece (`still`). */
export function setSoft(on: boolean, still: boolean): void {
  if (on === soft.on && still === soft.still) return
  soft.on = on
  soft.still = still
  soft.bolt = still ? 0 : on ? SOFT_NIGHT.bolt : 1
  soft.flash = still ? 0 : on ? SOFT_NIGHT.flash : 1
  soft.beam = on ? SOFT_NIGHT.beam : 1
}

/** Vaivén de lo que cabecea o se balancea: se queda en su sitio con menos movimiento. */
export const rocking = (v: number): number => (soft.still ? 0 : v)
