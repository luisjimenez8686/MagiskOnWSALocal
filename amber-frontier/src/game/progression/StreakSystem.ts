import { STREAK } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'

/**
 * Racha diaria por fecha local (`YYYY-MM-DD`). El día cuenta al cumplir el objetivo: 5 minutos
 * activos O 3 rescates/eclosiones. Bono pasivo de constancia: +5 % de fondos por día (tope +35 %).
 * Si el reloj retrocede se ignora (ni suma ni rompe).
 */
export interface StreakState {
  current: number
  longest: number
  lastCompletedDate: string
  todayDate: string
  todayActiveSeconds: number
  todayRescues: number
}

export function newStreakState(): StreakState {
  return { current: 0, longest: 0, lastCompletedDate: '', todayDate: '', todayActiveSeconds: 0, todayRescues: 0 }
}

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDays(key: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!m) return key
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days, 12)
  return dateKey(d)
}

export function streakBonus(streak: number): number {
  return Math.min(STREAK.bonusCap, Math.max(0, streak) * STREAK.bonusPerDay)
}

export class StreakSystem {
  constructor(public state: StreakState) {}

  get bonus(): number {
    return streakBonus(this.state.current)
  }

  get todayDone(): boolean {
    return this.state.lastCompletedDate !== '' && this.state.lastCompletedDate === this.state.todayDate
  }

  /** Cambia de día si toca. `today` = clave local de hoy. */
  private roll(today: string): void {
    const s = this.state
    if (s.todayDate === today) return
    if (s.todayDate !== '' && today < s.todayDate) return // reloj hacia atrás: se ignora
    s.todayDate = today
    s.todayActiveSeconds = 0
    s.todayRescues = 0
    // Se rompe si ayer no se completó.
    if (s.lastCompletedDate !== '' && s.lastCompletedDate < addDays(today, -1)) s.current = 0
  }

  /** Devuelve true en el instante en que se completa el día. */
  tick(today: string, activeSeconds: number): boolean {
    this.roll(today)
    if (this.state.todayDate !== today) return false
    this.state.todayActiveSeconds += activeSeconds
    return this.checkComplete()
  }

  rescue(today: string): boolean {
    this.roll(today)
    if (this.state.todayDate !== today) return false
    this.state.todayRescues++
    return this.checkComplete()
  }

  private checkComplete(): boolean {
    const s = this.state
    if (this.todayDone) return false
    if (s.todayActiveSeconds < STREAK.activeSecondsGoal && s.todayRescues < STREAK.rescuesGoal) return false
    s.current = s.lastCompletedDate === addDays(s.todayDate, -1) ? s.current + 1 : 1
    s.longest = Math.max(s.longest, s.current)
    s.lastCompletedDate = s.todayDate
    return true
  }
}

export function parseStreak(v: unknown): StreakState {
  const o = asRec(v)
  const str = (x: unknown): string => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '')
  return {
    current: posInt(o['current'], 0, 0, 1e6),
    longest: posInt(o['longest'], 0, 0, 1e6),
    lastCompletedDate: str(o['lastCompletedDate']),
    todayDate: str(o['todayDate']),
    todayActiveSeconds: posInt(o['todayActiveSeconds'], 0, 0, 86400),
    todayRescues: posInt(o['todayRescues'], 0, 0, 1e6),
  }
}
