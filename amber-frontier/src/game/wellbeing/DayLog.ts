import { DAY_REPORT, FOCUS_LOG } from '../config'
import { dayKeyAt, daySeconds, type FocusDay } from './FocusLog'

/**
 * (L4·85) Lo que se hizo cada día además de enfocar: Pomodoros completados, dinosaurios que llegaron (rescatados o nacidos)
 * y (L5·73) cuántos de ellos salieron de un huevo. Lógica pura; se guarda en la sección opcional `dayLog` y conserva los
 * mismos días que el diario de enfoque.
 */
export interface DayTally {
  /** AAAA-MM-DD (hora local). */
  day: string
  pomodoros: number
  rescued: number
  hatched: number
}
export type TallyKind = 'pomodoros' | 'rescued' | 'hatched'

/** Resumen de hoy y promedio de los días de uso entre los 7 anteriores (`days` = cuántos fueron). */
export interface DayReport {
  focus: number
  pomodoros: number
  rescued: number
  days: number
  avgFocus: number
  avgPomodoros: number
  avgRescued: number
}

const MAX = 9999

export class DayLog {
  constructor(public days: DayTally[]) {}

  add(day: string, kind: TallyKind, n = 1): void {
    if (n <= 0) return
    let d = this.days.find((x) => x.day === day)
    if (!d) {
      d = { day, pomodoros: 0, rescued: 0, hatched: 0 }
      this.days.push(d)
      this.days.sort((a, b) => (a.day < b.day ? -1 : 1))
      if (this.days.length > FOCUS_LOG.keepDays) this.days.splice(0, this.days.length - FOCUS_LOG.keepDays)
    }
    d[kind] = Math.min(MAX, d[kind] + n)
  }

  /**
   * Hoy frente a los 7 días anteriores. El promedio solo cuenta los días en que se usó el juego: descansar un domingo o
   * haberlo instalado ayer no lo falsea.
   */
  report(focus: readonly FocusDay[], today: Date, out: DayReport): DayReport {
    const at = (offset: number): void => {
      const key = dayKeyAt(today, offset)
      const f = focus.find((x) => x.day === key)
      const d = this.days.find((x) => x.day === key)
      const secs = f ? daySeconds(f) : 0
      if (offset === 0) {
        out.focus = secs
        out.pomodoros = d?.pomodoros ?? 0
        out.rescued = d?.rescued ?? 0
      } else if (secs > 0 || d) {
        out.days++
        out.avgFocus += secs
        out.avgPomodoros += d?.pomodoros ?? 0
        out.avgRescued += d?.rescued ?? 0
      }
    }
    out.days = out.avgFocus = out.avgPomodoros = out.avgRescued = 0
    for (let k = 0; k <= DAY_REPORT.days; k++) at(-k)
    const n = Math.max(1, out.days)
    out.avgFocus /= n
    out.avgPomodoros /= n
    out.avgRescued /= n
    return out
  }
}

export const newDayReport = (): DayReport => ({ focus: 0, pomodoros: 0, rescued: 0, days: 0, avgFocus: 0, avgPomodoros: 0, avgRescued: 0 })

export function parseDayLog(v: unknown): DayTally[] {
  if (!Array.isArray(v)) return []
  const out: DayTally[] = []
  const seen = new Set<string>()
  const n = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(MAX, Math.max(0, Math.floor(x))) : 0)
  for (const raw of v.slice(-FOCUS_LOG.keepDays * 2)) {
    if (typeof raw !== 'object' || raw === null) continue
    const o = raw as Record<string, unknown>
    const day = o['day']
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || seen.has(day)) continue
    seen.add(day)
    out.push({ day, pomodoros: n(o['pomodoros']), rescued: n(o['rescued']), hatched: n(o['hatched']) })
  }
  out.sort((a, b) => (a.day < b.day ? -1 : 1))
  return out.slice(-FOCUS_LOG.keepDays)
}
