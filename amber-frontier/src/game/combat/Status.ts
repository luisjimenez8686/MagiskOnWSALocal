import { STATUS } from '../config'

/**
 * (L4·3) Los cinco estados alterados de un dinosaurio. Un solo objeto por enemigo, reciclado con `reset()`:
 * aplicar, avanzar y consultar no asigna memoria. Los campos son segundos restantes (0 = inactivo).
 */
export type StatusId = 'stun' | 'slow' | 'disorient' | 'static' | 'deep'
export const STATUS_IDS: readonly StatusId[] = ['stun', 'slow', 'disorient', 'static', 'deep']

export class StatusSet {
  /** Aturdido: no ataca. */
  stun = 0
  /** Ralentizado: ataca más despacio. */
  slow = 0
  /** Desorientado: puede fallar. */
  disorient = 0
  /** Sobrecarga Estática: acumula parte del daño recibido y estalla al expirar. */
  static = 0
  /** Sedación Profunda: parado del todo. */
  deep = 0
  /** Cargas de Sedación Profunda (0–3). */
  charges = 0
  private chargeT = 0
  private deepCd = 0
  private stored = 0

  reset(): void {
    this.stun = this.slow = this.disorient = this.static = this.deep = 0
    this.charges = this.chargeT = this.deepCd = this.stored = 0
  }

  /** Alarga un estado (nunca lo acorta). La Sobrecarga no se renueva: si no, no llegaría a estallar. */
  apply(id: StatusId, seconds: number): void {
    if (!(seconds > 0) || (id === 'static' && this.static > 0)) return
    this[id] = Math.max(this[id], seconds)
  }

  /** Dosis del Veterinario. Devuelve true si con ella entra en Sedación Profunda. */
  dose(): boolean {
    if (this.deep > 0 || this.deepCd > 0) return false
    this.charges++
    this.chargeT = STATUS.deepChargeSeconds
    if (this.charges < STATUS.deepCharges) return false
    this.charges = 0
    this.deep = STATUS.deepSeconds
    this.deepCd = STATUS.deepSeconds + STATUS.deepCooldown
    return true
  }

  /** El dinosaurio recibe daño: la Sobrecarga guarda una parte. */
  hurt(damage: number): void {
    if (this.static > 0 && damage > 0) this.stored += damage * STATUS.staticShare
  }

  /** Avanza `dt` s. Devuelve el daño de la Sobrecarga si acaba de estallar (0 si no). */
  tick(dt: number): number {
    this.stun = Math.max(0, this.stun - dt)
    this.slow = Math.max(0, this.slow - dt)
    this.disorient = Math.max(0, this.disorient - dt)
    this.deep = Math.max(0, this.deep - dt)
    this.deepCd = Math.max(0, this.deepCd - dt)
    if (this.charges > 0) {
      this.chargeT -= dt
      if (this.chargeT <= 0) this.charges = 0
    }
    if (this.static <= 0) return 0
    this.static = Math.max(0, this.static - dt)
    if (this.static > 0) return 0
    const burst = this.stored
    this.stored = 0
    return burst
  }
}
