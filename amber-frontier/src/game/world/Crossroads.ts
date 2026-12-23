import { CROSSROADS } from '../config'
import type { DestinationKind } from '../ExpeditionSystem'

/**
 * (Extra·5) Encrucijada: el cartel de madera del camino que señala dos destinos. Está clavado en el suelo, así que
 * avanza con él; mientras el escuadrón no lo haya pasado se puede cambiar de rumbo. Aquí solo vive su posición y su
 * animación: la elección se guarda en la expedición.
 */
export class Crossroads {
  /** Centro del poste (px) y opacidad. */
  x = 0
  alpha = 0
  /** Giro de las tablas al cambiar de rumbo (1 → 0). */
  turn = 0
  /** Lo que señalan las tablas: el rumbo elegido y el otro. */
  main: DestinationKind = 'cave'
  other: DestinationKind = 'cave'
  /** Hay un cartel plantado en el camino. */
  up = false
  /** Espera a que el cartel anterior se desvanezca. */
  private pending = false

  /** Planta un cartel nuevo por delante del escuadrón. */
  raise(main: DestinationKind, other: DestinationKind): void {
    this.pending = true
    this.nextMain = main
    this.nextOther = other
  }

  private nextMain: DestinationKind = 'cave'
  private nextOther: DestinationKind = 'cave'

  clear(): void {
    this.up = this.pending = false
    this.alpha = this.turn = 0
  }

  /** El cartel que se ve es el de la encrucijada actual y no el de la anterior. */
  get current(): boolean {
    return this.up && !this.pending
  }

  /** Las tablas giran sobre el poste y se intercambian. */
  flip(main: DestinationKind, other: DestinationKind): void {
    if (this.pending) {
      this.nextMain = main
      this.nextOther = other
      return
    }
    this.main = main
    this.other = other
    this.turn = 1
  }

  tick(dt: number, front: number, width: number): void {
    if (this.turn > 0) this.turn = Math.max(0, this.turn - dt / CROSSROADS.turnSeconds)
    if (this.pending) {
      this.alpha = this.up ? this.alpha - dt / CROSSROADS.fadeSeconds : 0
      if (this.alpha > 0) return
      this.pending = false
      this.up = true
      this.alpha = this.turn = 0
      this.main = this.nextMain
      this.other = this.nextOther
      // En pantallas anchas aparece ya a la vista; en las estrechas entra por la derecha.
      this.x = Math.min(width + CROSSROADS.offscreen, front + CROSSROADS.run)
      return
    }
    if (!this.up) return
    this.alpha = Math.min(1, this.alpha + dt / CROSSROADS.fadeSeconds)
    if (this.x < -CROSSROADS.offscreen) this.clear()
  }

  /** El suelo avanza `step` px. */
  scroll(step: number): void {
    if (this.up) this.x -= step
  }

  /** El líder ya ha llegado al cartel. */
  passed(front: number): boolean {
    return this.current && this.x < front + CROSSROADS.reach
  }
}
