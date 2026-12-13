import { t } from '../../i18n'
/** (F3·25) Amanecer, día, atardecer y noche. */
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'
export type DayPhaseOverride = DayPhase | 'auto'

export const DAY_NIGHT = {
  /** Horas decimales (reloj local). Amanecer 05:30–06:59, día 07:00–17:29, atardecer 17:30–19:29, noche 19:30–05:29. */
  dawnStart: 5.5,
  dayStart: 7,
  duskStart: 17.5,
  nightStart: 19.5,
  /** Cada cuánto se vuelve a mirar el reloj (s). */
  checkInterval: 30,
  /** Bonus de enemigos nocturnos. */
  nightGoldMult: 1.3,
  nightDropMult: 1.3,
  /** Probabilidad de que un enemigo normal sea nocturno de noche. */
  nightEnemyChance: 0.4,
} as const

export function phaseForHour(hour: number): DayPhase {
  if (hour >= DAY_NIGHT.dawnStart && hour < DAY_NIGHT.dayStart) return 'dawn'
  if (hour >= DAY_NIGHT.dayStart && hour < DAY_NIGHT.duskStart) return 'day'
  if (hour >= DAY_NIGHT.duskStart && hour < DAY_NIGHT.nightStart) return 'dusk'
  return 'night'
}

export const PHASE_LABEL: Readonly<Record<DayPhase, string>> = {
  get dawn() { return t('phase.dawn') },
  get day() { return t('phase.day') },
  get dusk() { return t('phase.dusk') },
  get night() { return t('phase.night') },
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

  /** Botón de prueba: auto → amanecer → día → atardecer → noche → auto. */
  cycleOverride(): DayPhaseOverride {
    const order: DayPhaseOverride[] = ['auto', 'dawn', 'day', 'dusk', 'night']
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
