import { SUNDAY } from '../config'

/**
 * Guardia Dominical: en domingo (día local) el Reino paga doble oro, XP y Piedra de Reino.
 * Nunca toca rarezas ni probabilidades de botín, y no se aplica al progreso offline.
 * Protección anti-reloj: si la hora retrocede respecto al último momento visto (o al último
 * guardado), el bono se suspende hasta que el reloj vuelva a estar por delante.
 */
export interface SundayMultipliers {
  isActive: boolean
  goldMultiplier: number
  xpMultiplier: number
  stoneMultiplier: number
}

const OFF: SundayMultipliers = { isActive: false, goldMultiplier: 1, xpMultiplier: 1, stoneMultiplier: 1 }
const ON: SundayMultipliers = { isActive: true, goldMultiplier: SUNDAY.mult, xpMultiplier: SUNDAY.mult, stoneMultiplier: SUNDAY.mult }

export class SundayBonusSystem {
  /** Debug: simula domingo cualquier día (no se guarda). */
  debugForceSunday = false
  /** Momento más avanzado visto por el reloj (ms). */
  private highWater = 0

  constructor(private readonly now: () => number) {}

  /** Al cargar: el último guardado marca el mínimo esperado del reloj. */
  setLastSaved(ts: number | null): void {
    if (ts !== null && Number.isFinite(ts)) this.highWater = Math.max(this.highWater, ts)
  }

  /** true si el reloj retrocedió más allá de la tolerancia. */
  get clockRewound(): boolean {
    return this.now() + SUNDAY.clockToleranceMs < this.highWater
  }

  /** Llamar con regularidad (1 Hz basta): registra el avance del reloj. */
  tick(): void {
    const t = this.now()
    if (t > this.highWater) this.highWater = t
  }

  get isSunday(): boolean {
    return this.debugForceSunday || new Date(this.now()).getDay() === 0
  }

  getSundayMultipliers(): SundayMultipliers {
    return this.isSunday && !this.clockRewound ? ON : OFF
  }
}
