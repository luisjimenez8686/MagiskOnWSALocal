import { STREAK, WEEKEND } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'

/**
 * Racha diaria por fecha local (`YYYY-MM-DD`). El día cuenta al cumplir el objetivo: 5 minutos
 * activos O 3 rescates/eclosiones. Bono pasivo de constancia: +5 % de fondos por día (tope +35 %).
 * Si el reloj retrocede se ignora (ni suma ni rompe).
 *
 * (L3·33) Con el Modo Días Laborales el sábado y el domingo no cuentan como ausencia (completarlos sí suma).
 * (L3·36) Cada día perdido gasta un Escudo; sin escudos suficientes la racha se rompe.
 */
export interface StreakState {
  current: number
  longest: number
  lastCompletedDate: string
  todayDate: string
  todayActiveSeconds: number
  todayRescues: number
  /** (L3·36) Escudos disponibles y último día ya cubierto (para no gastar dos veces por la misma ausencia). */
  shields: number
  coveredDate: string
  /** (L3·33) Segundos que quedan de Bien Descansado. */
  restedLeft: number
}

/** Lo que pasó al cambiar de día. */
export interface DayRoll {
  shieldsUsed: number
  rested: boolean
}

export function newStreakState(): StreakState {
  return { current: 0, longest: 0, lastCompletedDate: '', todayDate: '', todayActiveSeconds: 0, todayRescues: 0, shields: 0, coveredDate: '', restedLeft: 0 }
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

/** Día de la semana (0 = domingo) de una clave AAAA-MM-DD. */
export function weekday(key: string): number {
  return new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)), 12).getDay()
}

function isWeekend(key: string): boolean {
  const d = weekday(key)
  return d === 0 || d === 6
}

export function streakBonus(streak: number): number {
  return Math.min(STREAK.bonusCap, Math.max(0, streak) * STREAK.bonusPerDay)
}

export class StreakSystem {
  /** (L3·33) Modo Días Laborales (L–V) y (L3·36) tope de Escudos: los fija GameWorld. */
  weekdays = false
  shieldCap: number = STREAK.shieldCap
  /** Se ganó un Escudo al completar el último día (GameWorld lo lee y lo apaga). */
  shieldGained = false

  constructor(public state: StreakState) {}

  get bonus(): number {
    return streakBonus(this.state.current)
  }

  get todayDone(): boolean {
    return this.state.lastCompletedDate !== '' && this.state.lastCompletedDate === this.state.todayDate
  }

  /** Días sin completar entre el último cubierto y hoy (sin fines de semana en Modo Días Laborales). */
  private missed(today: string): number {
    const s = this.state
    let day = addDays(s.lastCompletedDate > s.coveredDate ? s.lastCompletedDate : s.coveredDate, 1)
    let n = 0
    for (let i = 0; i < 60 && day < today; i++) {
      if (!this.weekdays || !isWeekend(day)) n++
      day = addDays(day, 1)
    }
    return n
  }

  /** Cambia de día si toca. `today` = clave local de hoy. Devuelve qué pasó, o null si no cambió de día. */
  sync(today: string): DayRoll | null {
    const s = this.state
    if (s.todayDate === today) return null
    if (s.todayDate !== '' && today < s.todayDate) return null // reloj hacia atrás: se ignora
    s.todayDate = today
    s.todayActiveSeconds = 0
    s.todayRescues = 0
    const out: DayRoll = { shieldsUsed: 0, rested: false }
    if (s.lastCompletedDate === '' || s.current <= 0) return out
    // (L3·36) Cada día perdido gasta un Escudo; si no alcanzan, la racha vuelve a empezar (y se conservan).
    const missed = this.missed(today)
    if (missed > s.shields) {
      s.current = 0
      return out
    }
    s.shields -= missed
    out.shieldsUsed = missed
    s.coveredDate = addDays(today, -1)
    // (L3·33) Lunes con el fin de semana libre: Bien Descansado.
    if (this.weekdays && weekday(today) === 1 && s.lastCompletedDate < addDays(today, -2)) {
      s.restedLeft = WEEKEND.restedSeconds
      out.rested = true
    }
    return out
  }

  /** Devuelve true en el instante en que se completa el día. */
  tick(today: string, activeSeconds: number): boolean {
    this.sync(today)
    if (this.state.todayDate !== today) return false
    this.state.todayActiveSeconds += activeSeconds
    return this.checkComplete()
  }

  rescue(today: string): boolean {
    this.sync(today)
    if (this.state.todayDate !== today) return false
    this.state.todayRescues++
    return this.checkComplete()
  }

  private checkComplete(): boolean {
    const s = this.state
    if (this.todayDone) return false
    if (s.todayActiveSeconds < STREAK.activeSecondsGoal && s.todayRescues < STREAK.rescuesGoal) return false
    // `sync` ya puso la racha a cero si se rompió: aquí solo se suma.
    s.current++
    s.longest = Math.max(s.longest, s.current)
    s.lastCompletedDate = s.todayDate
    if (s.current % STREAK.shieldEvery === 0 && s.shields < this.shieldCap) {
      s.shields++
      this.shieldGained = true
    }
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
    shields: posInt(o['shields'], 0, 0, STREAK.shieldCapHigh),
    coveredDate: str(o['coveredDate']),
    restedLeft: posInt(o['restedLeft'], 0, 0, WEEKEND.restedSeconds),
  }
}
