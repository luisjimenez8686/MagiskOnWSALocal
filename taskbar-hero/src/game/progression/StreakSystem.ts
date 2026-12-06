import { STREAK } from '../config'
import type { GameEventBus } from '../events/GameEventBus'

/**
 * Rachas diarias por fecha calendario local (`YYYY-MM-DD`). Lógica pura.
 *  - El día cuenta al cumplir el objetivo: 5 minutos activos de juego O 15 enemigos.
 *  - Si el reloj retrocede, se ignora (no suma ni rompe).
 *  - Días perdidos: el Refugio de Fin de Semana (modo Lunes–Viernes) perdona sábados y domingos;
 *    el resto se cubre con Escudos de Racha. Sin escudos suficientes, la racha vuelve a 0.
 */
export interface StreakState {
  currentStreak: number
  longestStreak: number
  /** Último día en que se cumplió el objetivo. */
  lastCompletedDate: string
  /** Último día que no rompe la racha (completado o cubierto por escudo/refugio). */
  anchorDate: string
  shields: number
  /** Día de los contadores de hoy. */
  todayDate: string
  todayActiveSeconds: number
  todayKills: number
  /** Último día en que se revisaron los huecos (una vez por día). */
  checkedDate: string
  daysCompleted: number
}

export function newStreakState(): StreakState {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: '',
    anchorDate: '',
    shields: 0,
    todayDate: '',
    todayActiveSeconds: 0,
    todayKills: 0,
    checkedDate: '',
    daysCompleted: 0,
  }
}

// ---------- Fechas locales (YYYY-MM-DD) ----------

function parseKey(key: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!m) return null
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)
}

function keyOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(key: string, days: number): string {
  const d = parseKey(key)
  if (!d) return key
  d.setDate(d.getDate() + days)
  return keyOf(d)
}

/** 0 = domingo … 6 = sábado. */
export function weekdayOf(key: string): number {
  return parseKey(key)?.getDay() ?? -1
}

export const isWeekend = (key: string): boolean => {
  const d = weekdayOf(key)
  return d === 0 || d === 6
}

/** Resultado de revisar los días perdidos al empezar un día nuevo. */
export type GapOutcome =
  | { kind: 'none' }
  | { kind: 'weekendRefuge'; streak: number; days: number }
  | { kind: 'shieldUsed'; streak: number; shields: number }
  | { kind: 'broken'; previous: number }

export class StreakSystem {
  constructor(
    public state: StreakState,
    private readonly bus: GameEventBus,
  ) {}

  attach(): void {
    this.bus.on('enemy_killed', () => {
      this.state.todayKills++
    })
  }

  get completedToday(): boolean {
    return this.state.lastCompletedDate !== '' && this.state.lastCompletedDate === this.state.todayDate
  }

  /** Progreso del objetivo de hoy (0..1, el mejor de los dos caminos). */
  get todayProgress(): number {
    const s = this.state
    return Math.min(1, Math.max(s.todayActiveSeconds / STREAK.activeSecondsGoal, s.todayKills / STREAK.killsGoal))
  }

  /**
   * Cambio de día y revisión de huecos. Devuelve el resultado la primera vez que se revisa `today`.
   * Reloj hacia atrás → no hace nada.
   */
  ensureToday(today: string, workdayMode: boolean, maxShields: number): GapOutcome {
    const s = this.state
    if (s.todayDate !== '' && today < s.todayDate) return { kind: 'none' }
    if (s.todayDate !== today) {
      s.todayDate = today
      s.todayActiveSeconds = 0
      s.todayKills = 0
    }
    if (s.checkedDate === today) return { kind: 'none' }
    s.checkedDate = today
    return this.checkGap(today, workdayMode, maxShields)
  }

  private checkGap(today: string, workdayMode: boolean, maxShields: number): GapOutcome {
    const s = this.state
    if (s.currentStreak <= 0 || s.anchorDate === '' || today <= s.anchorDate) return { kind: 'none' }
    const yesterday = addDays(today, -1)
    if (s.anchorDate >= yesterday) return { kind: 'none' }
    // Días entre el ancla y hoy (exclusivos).
    let weekend = 0
    let needed = 0
    for (let d = addDays(s.anchorDate, 1), guard = 0; d < today && guard < 400; d = addDays(d, 1), guard++) {
      if (workdayMode && isWeekend(d)) weekend++
      else needed++
    }
    if (needed === 0) {
      s.anchorDate = yesterday
      return weekend > 0 ? { kind: 'weekendRefuge', streak: s.currentStreak, days: weekend } : { kind: 'none' }
    }
    if (s.shields >= needed) {
      s.shields = Math.min(maxShields, s.shields - needed)
      s.anchorDate = yesterday
      return { kind: 'shieldUsed', streak: s.currentStreak, shields: needed }
    }
    const previous = s.currentStreak
    s.currentStreak = 0
    return { kind: 'broken', previous }
  }

  /**
   * Avanza los contadores del día. `active` = el héroe está jugando (no AFK ni en el Bastión).
   * Devuelve true en el instante en que se completa el día.
   */
  update(dt: number, active: boolean, maxShields: number): boolean {
    const s = this.state
    if (s.todayDate === '' || this.completedToday) return false
    if (active) s.todayActiveSeconds += dt
    if (s.todayActiveSeconds < STREAK.activeSecondsGoal && s.todayKills < STREAK.killsGoal) return false
    this.completeDay(maxShields)
    return true
  }

  private completeDay(maxShields: number): void {
    const s = this.state
    const today = s.todayDate
    const consecutive = s.anchorDate !== '' && s.currentStreak > 0 && addDays(s.anchorDate, 1) >= today
    s.currentStreak = consecutive ? s.currentStreak + 1 : 1
    s.longestStreak = Math.max(s.longestStreak, s.currentStreak)
    s.lastCompletedDate = today
    s.anchorDate = today
    s.daysCompleted++
    if (s.currentStreak % STREAK.shieldEvery === 0 && s.shields < maxShields) s.shields++
    this.bus.emit({ type: 'streak_day_completed', streak: s.currentStreak, date: today })
  }

  /** Compra 1 escudo. Devuelve false si ya está al tope. (El oro lo cobra quien llama.) */
  addShield(maxShields: number): boolean {
    if (this.state.shields >= maxShields) return false
    this.state.shields++
    return true
  }

  /** Debug: completa el objetivo de hoy. */
  debugComplete(maxShields: number): boolean {
    if (this.state.todayDate === '' || this.completedToday) return false
    this.completeDay(maxShields)
    return true
  }
}

const nonNegInt = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
const dateStr = (v: unknown): string => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '')

export function parseStreak(raw: unknown): StreakState {
  const s = newStreakState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const o = raw as Record<string, unknown>
  s.currentStreak = nonNegInt(o['currentStreak'])
  s.longestStreak = Math.max(s.currentStreak, nonNegInt(o['longestStreak']))
  s.lastCompletedDate = dateStr(o['lastCompletedDate'])
  s.anchorDate = dateStr(o['anchorDate']) || s.lastCompletedDate
  s.shields = Math.min(STREAK.courtyardMaxShields, nonNegInt(o['shields']))
  s.todayDate = dateStr(o['todayDate'])
  s.todayActiveSeconds = typeof o['todayActiveSeconds'] === 'number' && o['todayActiveSeconds'] > 0 ? o['todayActiveSeconds'] : 0
  s.todayKills = nonNegInt(o['todayKills'])
  s.checkedDate = dateStr(o['checkedDate'])
  s.daysCompleted = nonNegInt(o['daysCompleted'])
  return s
}
