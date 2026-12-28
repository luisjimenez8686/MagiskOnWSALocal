import { FOCUS_LOG, FOCUS_REPORT } from './config'
import type { DayTally } from './wellbeing/DayLog'
import { dayKeyAt, daySeconds, FOCUS_TAGS, type FocusDay, type FocusTag } from './wellbeing/FocusLog'

/** (L5·73) El resumen de una semana, de lunes a domingo. */
export interface FocusReport {
  /** Lunes en que se enseña. */
  readonly monday: string
  /** Los siete días que resume, con ceros donde no hubo enfoque. */
  readonly days: readonly FocusDay[]
  readonly seconds: number
  /** Etiqueta con más minutos (null si no hubo enfoque) y cuántos fueron. */
  readonly best: FocusTag | null
  readonly bestSeconds: number
  readonly pomodoros: number
  readonly hatched: number
  /** Enfoque de la semana anterior a esa (s), para comparar. */
  readonly before: number
}

/** Lo que se guarda: el lunes del último boletín cerrado. */
export interface FocusReportState {
  seen: string
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/

export function parseFocusReport(v: unknown): FocusReportState {
  const seen = typeof v === 'object' && v !== null ? (v as Record<string, unknown>)['seen'] : ''
  return { seen: typeof seen === 'string' && DAY_KEY.test(seen) ? seen : '' }
}

/** Lunes de la semana de `d` (día local). */
export function mondayOf(d: Date): string {
  return dayKeyAt(d, -((d.getDay() + 6) % 7))
}

/** `n` días después de una clave de día. */
function shift(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKeyAt(new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1, 12), n)
}

/** Resumen de los siete días anteriores al lunes `monday`. */
export function weekReport(monday: string, focus: readonly FocusDay[], tallies: readonly DayTally[]): FocusReport {
  const days: FocusDay[] = []
  let pomodoros = 0
  let hatched = 0
  let before = 0
  for (let k = FOCUS_LOG.chartDays; k > 0; k--) {
    const day = shift(monday, -k)
    days.push(focus.find((x) => x.day === day) ?? { day, secs: [0, 0, 0, 0] })
    const t = tallies.find((x) => x.day === day)
    pomodoros += t?.pomodoros ?? 0
    hatched += t?.hatched ?? 0
    const old = shift(monday, -k - FOCUS_LOG.chartDays)
    const o = focus.find((x) => x.day === old)
    if (o) before += daySeconds(o)
  }
  let best: FocusTag | null = null
  let bestSeconds = 0
  FOCUS_TAGS.forEach((tag, i) => {
    const s = days.reduce((n, d) => n + (d.secs[i] ?? 0), 0)
    if (s > bestSeconds) {
      best = tag
      bestSeconds = s
    }
  })
  return { monday, days, seconds: days.reduce((n, d) => n + daySeconds(d), 0), best, bestSeconds, pomodoros, hatched, before }
}

/**
 * (L5·73) Boletín semanal de enfoque. La primera vez que se abre el juego cada semana (a partir del lunes) resume la anterior.
 * Una semana ya cerrada no vuelve aunque el reloj retroceda, y una sin nada que contar se salta sin molestar.
 */
export class FocusReportSystem {
  state: FocusReportState = { seen: '' }
  /** El que espera a que lo cierren. */
  ready: FocusReport | null = null

  /** Una vez por segundo. true = acaba de salir uno. */
  check(today: Date, focus: readonly FocusDay[], tallies: readonly DayTally[]): boolean {
    const monday = mondayOf(today)
    // Un reloj que estuvo muy adelantado no puede dejar sin boletines durante meses: no dan premio, así que no hay trampa.
    if (this.state.seen > shift(monday, FOCUS_REPORT.skewDays)) this.state.seen = monday
    if (monday <= this.state.seen || (this.ready && this.ready.monday >= monday)) return false
    const r = weekReport(monday, focus, tallies)
    if (r.seconds < FOCUS_REPORT.minSeconds && r.pomodoros === 0 && r.hatched === 0) {
      this.state.seen = monday
      return false
    }
    this.ready = r
    return true
  }

  /** Lo han cerrado: esa semana no se repite. */
  dismiss(): void {
    if (this.ready && this.ready.monday > this.state.seen) this.state.seen = this.ready.monday
    this.ready = null
  }
}
