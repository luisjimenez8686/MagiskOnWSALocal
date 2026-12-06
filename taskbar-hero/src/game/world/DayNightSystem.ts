export type DayPhase = 'day' | 'dusk' | 'night'
export type DayPhaseOverride = DayPhase | 'auto'

export const DAY_NIGHT = {
  /** Horas (reloj local, 0-23). Día 06-17, atardecer 18-19, noche 20-05. */
  dayStart: 6,
  duskStart: 18,
  nightStart: 20,
  /** Cada cuánto se vuelve a mirar el reloj (s). */
  checkInterval: 30,
  /** Bonus de enemigos nocturnos. */
  nightGoldMult: 1.3,
  nightDropMult: 1.3,
  /** Probabilidad de que un enemigo normal sea nocturno de noche. */
  nightEnemyChance: 0.4,
} as const

export function phaseForHour(hour: number): DayPhase {
  if (hour >= DAY_NIGHT.dayStart && hour < DAY_NIGHT.duskStart) return 'day'
  if (hour >= DAY_NIGHT.duskStart && hour < DAY_NIGHT.nightStart) return 'dusk'
  return 'night'
}

export const PHASE_LABEL: Readonly<Record<DayPhase, string>> = {
  day: 'Día',
  dusk: 'Atardecer',
  night: 'Noche',
}

/**
 * Ciclo día/noche sincronizado con la hora real. La hora se inyecta (testeable en Node).
 * Solo cambia tintes del suelo/partículas y los enemigos: nunca oscurece el escritorio.
 */
export class DayNightSystem {
  phase: DayPhase
  override: DayPhaseOverride = 'auto'
  private timer = 0

  constructor(private readonly hourNow: () => number) {
    this.phase = phaseForHour(hourNow())
  }

  get isNight(): boolean {
    return this.phase === 'night'
  }

  /** Devuelve true si cambió de fase. */
  update(dt: number): boolean {
    this.timer -= dt
    if (this.timer > 0) return false
    this.timer = DAY_NIGHT.checkInterval
    return this.refresh()
  }

  setOverride(o: DayPhaseOverride): boolean {
    this.override = o
    return this.refresh()
  }

  /** Botón de prueba: auto → día → atardecer → noche → auto. */
  cycleOverride(): DayPhaseOverride {
    const order: DayPhaseOverride[] = ['auto', 'day', 'dusk', 'night']
    const next = order[(order.indexOf(this.override) + 1) % order.length] ?? 'auto'
    this.setOverride(next)
    return next
  }

  private refresh(): boolean {
    const next = this.override === 'auto' ? phaseForHour(this.hourNow()) : this.override
    if (next === this.phase) return false
    this.phase = next
    return true
  }
}
