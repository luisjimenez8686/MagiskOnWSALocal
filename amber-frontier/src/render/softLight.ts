import { SOFT_NIGHT } from '../game/config'

/**
 * (L5·75) Cuánta fuerza conservan los destellos: 1 a plena luz y menos en la «noche de oficina». La fija el Renderer una vez por
 * fotograma y la leen quienes pintan relámpagos, flashes de cámara, faros y balizas.
 */
export const soft = { on: false, bolt: 1, flash: 1, beam: 1 }

export function setSoft(on: boolean): void {
  if (on === soft.on) return
  soft.on = on
  soft.bolt = on ? SOFT_NIGHT.bolt : 1
  soft.flash = on ? SOFT_NIGHT.flash : 1
  soft.beam = on ? SOFT_NIGHT.beam : 1
}
