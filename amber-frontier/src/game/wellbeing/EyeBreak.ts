import { EYE_BREAK } from '../config'

/**
 * (L3·34) Pausa visual 20-20-20: al terminar un Pomodoro se ofrece mirar lejos 20 s. El contador solo
 * avanza mientras no hay actividad de teclado/ratón (si vuelves al trabajo, espera; nunca castiga) y el
 * aviso se retira solo pasado un rato.
 */
export class EyeBreak {
  active = false
  /** Segundos de descanso que faltan. */
  left = 0
  private ttl = 0

  start(): void {
    this.active = true
    this.left = EYE_BREAK.seconds
    this.ttl = EYE_BREAK.offerSeconds
  }

  cancel(): void {
    this.active = false
  }

  /** 0..1 completado. */
  get progress(): number {
    return this.active ? 1 - this.left / EYE_BREAK.seconds : 0
  }

  /** Devuelve 'done' en el instante en que se completan los 20 s y 'expired' si se dejó pasar. */
  update(dt: number, sinceActivity: number): 'done' | 'expired' | null {
    if (!this.active) return null
    if (sinceActivity >= EYE_BREAK.stillSeconds) this.left -= dt
    this.ttl -= dt
    if (this.left <= 0) {
      this.active = false
      return 'done'
    }
    if (this.ttl <= 0) {
      this.active = false
      return 'expired'
    }
    return null
  }
}
