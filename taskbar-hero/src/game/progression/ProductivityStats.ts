import { t } from '../../i18n'
import type { GameEventBus } from '../events/GameEventBus'

export const STAT_COUNTERS = ['pulses', 'crits', 'kills', 'pomodoros', 'bosses', 'perfectParries'] as const
export type StatCounter = (typeof STAT_COUNTERS)[number]
export type Counters = Record<StatCounter, number>

export const COUNTER_LABELS: Readonly<Record<StatCounter, string>> = {
  get pulses() {
    return t('counter.pulses')
  },
  get crits() {
    return t('counter.crits')
  },
  get kills() {
    return t('counter.kills')
  },
  get pomodoros() {
    return t('counter.pomodoros')
  },
  get bosses() {
    return t('counter.bosses')
  },
  get perfectParries() {
    return t('counter.perfectParries')
  },
}

export interface ProductivityState {
  /** Día local (YYYY-MM-DD) al que pertenece `today`. */
  day: string
  today: Counters
  total: Counters
}

export function emptyCounters(): Counters {
  return { pulses: 0, crits: 0, kills: 0, pomodoros: 0, bosses: 0, perfectParries: 0 }
}

export function newProductivityState(day = ''): ProductivityState {
  return { day, today: emptyCounters(), total: emptyCounters() }
}

/** Clave de día en hora local. */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

/**
 * Estadísticas de productividad (diarias + históricas), alimentadas por el GameEventBus.
 * Nunca registra QUÉ se tecleó: solo cuántos pulsos genéricos de actividad hubo.
 */
export class ProductivityStats {
  constructor(
    public state: ProductivityState,
    private readonly now: () => number,
  ) {}

  attach(bus: GameEventBus): void {
    bus.on('activity_pulse', () => this.add('pulses'))
    bus.on('crit_hit', () => this.add('crits'))
    bus.on('enemy_killed', () => this.add('kills'))
    bus.on('pomodoro_completed', () => this.add('pomodoros'))
    bus.on('boss_killed', () => this.add('bosses'))
    bus.on('parry_success', () => this.add('perfectParries'))
  }

  get today(): Counters {
    this.rollDay()
    return this.state.today
  }

  get total(): Counters {
    return this.state.total
  }

  add(counter: StatCounter, amount = 1): void {
    this.rollDay()
    this.state.today[counter] += amount
    this.state.total[counter] += amount
  }

  /** Al cambiar de día, los contadores diarios empiezan de cero. */
  private rollDay(): void {
    const day = dayKey(this.now())
    if (day === this.state.day) return
    this.state.day = day
    this.state.today = emptyCounters()
  }
}
