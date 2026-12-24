import { PRESENCE } from './config'

/**
 * ¿Hay alguien usando la computadora? La historia solo avanza mientras la respuesta es sí.
 *
 * Solo maneja segundos: los que lleva el sistema sin teclado ni ratón y si la sesión está bloqueada. Nunca sabe qué
 * tecla ni qué programa. Mientras nadie la arma (pruebas, simulaciones, un sistema que no informa del tiempo sin
 * uso) se da por hecho que hay alguien.
 */
export class Presence {
  armed = false
  /** Segundos sin uso a partir de los que el equipo vuelve a la base. */
  limit: number = PRESENCE.minutes * 60
  private idle = 0
  private locked = false
  /** Reloj real (ms) del paso anterior. */
  private last = 0

  get away(): boolean {
    return this.armed && (this.locked || this.idle >= this.limit)
  }

  /** Alguien acaba de tocar el teclado o el ratón. */
  seen(): void {
    this.idle = 0
  }

  /** El juego vuelve de una pausa pedida a mano: el tiempo parado no cuenta como ausencia. */
  resume(): void {
    this.idle = 0
    this.last = 0
  }

  /** Lo que informa el sistema operativo: segundos desde el último uso. */
  report(idleSeconds: number, locked: boolean): void {
    this.idle = Math.max(0, idleSeconds)
    this.locked = locked
  }

  /**
   * Avanza `dt` s de juego con el reloj real en `now` (ms). Un hueco grande entre dos pasos es la computadora
   * suspendida: cuenta entero como tiempo sin nadie. Devuelve los ms de reloj real desde el paso anterior.
   */
  step(dt: number, now: number): number {
    const gap = this.last > 0 ? Math.max(0, now - this.last) : 0
    this.last = now
    if (this.armed) this.idle += gap > PRESENCE.gapSeconds * 1000 ? gap / 1000 : dt
    return gap
  }
}
