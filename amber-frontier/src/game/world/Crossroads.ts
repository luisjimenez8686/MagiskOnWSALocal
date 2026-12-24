import { CROSSROADS } from '../config'
import type { DestinationKind } from '../ExpeditionSystem'

/**
 * (Extra·5) Encrucijada: el cartel de madera que señala la guarida de su región y la de la siguiente. Hay uno en cada
 * región, siempre en el mismo sitio; este es el de la expedición en curso, el único que se puede girar mientras el
 * escuadrón no lo haya pasado. Aquí solo vive su sitio en pantalla y su animación: la elección se guarda en la expedición.
 */
export class Crossroads {
  /** Centro del poste (px). */
  x = 0
  /** Giro de las tablas al cambiar de rumbo (1 → 0). */
  turn = 0
  /** Lo que señalan las tablas: el rumbo elegido y el otro. */
  main: DestinationKind = 'cave'
  other: DestinationKind = 'cave'

  /** Pone el cartel de la región en la que empieza la expedición. */
  raise(main: DestinationKind, other: DestinationKind): void {
    this.main = main
    this.other = other
    this.turn = 0
  }

  /** Las tablas giran sobre el poste y se intercambian. */
  flip(main: DestinationKind, other: DestinationKind): void {
    this.main = main
    this.other = other
    this.turn = 1
  }

  /** `x` = su sitio en pantalla ahora mismo. */
  tick(dt: number, x: number): void {
    this.x = x
    if (this.turn > 0) this.turn = Math.max(0, this.turn - dt / CROSSROADS.turnSeconds)
  }

  /** El líder ya ha llegado al cartel. */
  passed(front: number): boolean {
    return this.x < front + CROSSROADS.reach
  }
}
