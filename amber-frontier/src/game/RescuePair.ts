import { RESCUE_PAIR } from './config'
import { halfOf } from './HerdScene'
import type { SpeciesId } from './speciesCatalog'

/** Medio cuerpo de una cría de esa especie (px). */
export const cubHalf = (id: SpeciesId): number => Math.round(halfOf(id) * RESCUE_PAIR.half)

/**
 * Px de la madre a su cría atrapada: detrás de la cola si cabe, o arrimada a su costado; en una ventana en la que ya no hay
 * sitio a la derecha, delante de ella (negativo). `stopX`: dónde se queda la madre; `width`: lo que se ve de la escena.
 */
export function cubGap(id: SpeciesId, stopX: number, width: number): number {
  const mother = halfOf(id)
  const cub = cubHalf(id)
  const beside = mother * RESCUE_PAIR.beside
  const room = Math.min(mother + cub + RESCUE_PAIR.gap, width - RESCUE_PAIR.edge - cub - stopX)
  return room >= beside ? room : -beside
}

/**
 * (L5·23) Rescate doble: la madre no está sola, su cría ha quedado atrapada a su lado. El equipo se reparte entre las dos
 * y saca primero a la pequeña, que corre junto a su madre; con las dos a salvo se marchan juntas.
 *
 * Aquí está solo el estado de la pequeña. Lo mueve `ExpeditionSystem`, que es quien lleva la cuenta del rescate.
 */
export class RescuePair {
  on = false
  /** Ya se ha dicho que son dos. */
  met = false
  freed = false
  soothed = false
  /** Px desde la madre. */
  dx = 0
  /** Lo que la tiene presa todavía (1–0). */
  trap = 1
  /** Va hacia su madre. */
  running = false
  /** s desde que está libre. */
  since = 0
  private side = 0

  begin(id: SpeciesId, stopX: number, width: number): void {
    this.on = true
    this.met = this.freed = this.soothed = this.running = false
    this.trap = 1
    this.since = 0
    this.dx = cubGap(id, stopX, width)
    this.side = halfOf(id) * RESCUE_PAIR.beside
  }

  stop(): void {
    this.on = false
  }

  /** `left`: lo que falta para poner a salvo a las dos (1–0). Devuelve true en el momento en que la cría queda libre. */
  step(dt: number, left: number): boolean {
    if (!this.freed) {
      this.trap = Math.max(0, Math.min(1, (left - 1 + RESCUE_PAIR.first) / RESCUE_PAIR.first))
      if (this.trap > 0) return false
      return (this.freed = true)
    }
    this.since += dt
    // Primero se sacude; luego, derecha con ella.
    this.running = this.since > RESCUE_PAIR.shake && this.dx > this.side
    if (this.running) this.dx = Math.max(this.side, this.dx - RESCUE_PAIR.run * dt)
    return false
  }

  /** Consolar a la pequeña: una vez por rescate, mientras siga presa. */
  soothe(): boolean {
    if (!this.on || this.freed || this.soothed) return false
    return (this.soothed = true)
  }
}
