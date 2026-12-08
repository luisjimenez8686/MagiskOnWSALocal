/**
 * Inspiración del Escriba: solo usa el contador genérico de pulsos de actividad (nunca qué tecla).
 * Tras 5 min de actividad sostenida: +15% velocidad de ataque y +10% Energía con un aura dorada
 * sutil. Se desvanece tras 2 min sin actividad. Lógica pura, sin estado guardado.
 */
export const INSPIRATION = {
  /** Segundos de actividad sostenida para inspirarse. */
  buildSeconds: 300,
  /** Hueco máximo entre pulsos que aún cuenta como "sostenida". */
  gapSeconds: 60,
  /** Inactividad que la apaga. */
  fadeSeconds: 120,
  mods: { aspdPct: 0.15, energyPct: 0.1 },
} as const

export class InspirationTracker {
  private sincePulse = Number.POSITIVE_INFINITY
  private sustained = 0
  active = false

  pulse(): void {
    this.sincePulse = 0
  }

  /** Devuelve true si cambió el estado (para recalcular stats). */
  update(dt: number, tracking: boolean): boolean {
    if (!tracking) {
      this.sustained = 0
      this.sincePulse = Number.POSITIVE_INFINITY
      return this.set(false)
    }
    this.sincePulse += dt
    if (this.sincePulse <= INSPIRATION.gapSeconds) this.sustained += dt
    else if (!this.active) this.sustained = 0
    if (this.active && this.sincePulse >= INSPIRATION.fadeSeconds) {
      this.sustained = 0
      return this.set(false)
    }
    if (!this.active && this.sustained >= INSPIRATION.buildSeconds) return this.set(true)
    return false
  }

  /** 0..1 del progreso hacia la Inspiración (para la UI). */
  get progress(): number {
    return this.active ? 1 : Math.min(1, this.sustained / INSPIRATION.buildSeconds)
  }

  private set(on: boolean): boolean {
    if (this.active === on) return false
    this.active = on
    return true
  }
}
