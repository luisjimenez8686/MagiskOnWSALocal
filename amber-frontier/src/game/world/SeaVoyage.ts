import { VOYAGE } from '../config'
import type { PlayableBiomeId } from './biomes'

/**
 * (L5·3) Travesía marítima: al cambiar de isla, unos segundos con el barco de la Reserva en el mar. Es una pausa entre
 * dos islas: la expedición no corre mientras dura, un clic la salta y en Ajustes se quita. No se guarda.
 */
export class SeaVoyage {
  on = false
  /** Segundos navegados, de `VOYAGE.seconds`. */
  t = 0
  from: PlayableBiomeId = 'fern_valley'
  to: PlayableBiomeId = 'fern_valley'
  /** Etapa de la Travesía del Archipiélago (1..n); 0 = un viaje suelto. */
  leg = 0
  legs = 0
  /** Distinto en cada viaje: qué criatura pasa bajo el agua y por dónde. */
  seed = 0

  start(from: PlayableBiomeId, to: PlayableBiomeId, leg = 0, legs = 0): void {
    if (from === to) return
    this.on = true
    this.t = 0
    this.from = from
    this.to = to
    this.leg = leg
    this.legs = legs
    this.seed = (this.seed * 31 + from.length * 7 + to.length * 13 + 1) % 9973
  }

  /** Avanza; `true` en el instante en que se llega. */
  update(dt: number): boolean {
    if (!this.on) return false
    this.t += dt
    if (this.t < VOYAGE.seconds) return false
    this.on = false
    return true
  }

  /** La salta quien no quiera verla; `false` si no había ninguna. */
  skip(): boolean {
    const was = this.on
    this.on = false
    return was
  }

  /** De 0 (zarpa) a 1 (llega). */
  get k(): number {
    return Math.min(1, this.t / VOYAGE.seconds)
  }
}
