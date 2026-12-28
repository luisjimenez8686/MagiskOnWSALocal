import { FOCUS_LOG } from '../config'

/**
 * (L3·35) Diario de enfoque: segundos de Pomodoro por día local y etiqueta. Lógica pura; se guarda en la
 * sección opcional `focusLog`. Solo se conservan los últimos `FOCUS_LOG.keepDays` días con actividad.
 */
export type FocusTag = 'work' | 'study' | 'code' | 'reading'
export const FOCUS_TAGS: readonly FocusTag[] = ['work', 'study', 'code', 'reading']

export function isFocusTag(v: unknown): v is FocusTag {
  return (FOCUS_TAGS as readonly unknown[]).includes(v)
}

export interface FocusDay {
  /** AAAA-MM-DD (hora local). */
  day: string
  /** Segundos por etiqueta (orden de FOCUS_TAGS). */
  secs: [number, number, number, number]
  /** (L5·79) Pomodoros acabados con cada etiqueta. Falta en los días de antes de anotarse así. */
  done?: [number, number, number, number]
}

/** Clave local del día `offset` días después de `d` (al mediodía: inmune al cambio de hora). */
export function dayKeyAt(d: Date, offset: number): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export function daySeconds(d: FocusDay): number {
  return d.secs[0] + d.secs[1] + d.secs[2] + d.secs[3]
}

export class FocusLog {
  constructor(public days: FocusDay[]) {}

  private at(day: string): FocusDay {
    let d = this.days.find((x) => x.day === day)
    if (!d) {
      d = { day, secs: [0, 0, 0, 0] }
      this.days.push(d)
      this.days.sort((a, b) => (a.day < b.day ? -1 : 1))
      if (this.days.length > FOCUS_LOG.keepDays) this.days.splice(0, this.days.length - FOCUS_LOG.keepDays)
    }
    return d
  }

  add(day: string, tag: FocusTag, seconds: number): void {
    if (seconds <= 0) return
    const d = this.at(day)
    const i = FOCUS_TAGS.indexOf(tag) as 0 | 1 | 2 | 3
    d.secs[i] = Math.min(86400, d.secs[i] + seconds)
  }

  /** (L5·79) Un Pomodoro acabado con esa etiqueta. */
  finish(day: string, tag: FocusTag): void {
    const d = this.at(day)
    const i = FOCUS_TAGS.indexOf(tag) as 0 | 1 | 2 | 3
    const done = (d.done ??= [0, 0, 0, 0])
    done[i] = Math.min(999, done[i] + 1)
  }

  /** Últimos 7 días (hoy el último), con ceros donde no hubo enfoque. */
  week(today: Date): FocusDay[] {
    const out: FocusDay[] = []
    for (let k = FOCUS_LOG.chartDays - 1; k >= 0; k--) {
      const day = dayKeyAt(today, -k)
      out.push(this.days.find((x) => x.day === day) ?? { day, secs: [0, 0, 0, 0] })
    }
    return out
  }
}

export function parseFocusLog(v: unknown): FocusDay[] {
  if (!Array.isArray(v)) return []
  const out: FocusDay[] = []
  const seen = new Set<string>()
  for (const raw of v.slice(-FOCUS_LOG.keepDays * 2)) {
    if (typeof raw !== 'object' || raw === null) continue
    const o = raw as Record<string, unknown>
    const day = o['day']
    const secs = o['secs']
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day) || seen.has(day) || !Array.isArray(secs)) continue
    const n = (from: readonly unknown[], i: number, max: number): number => {
      const x = from[i]
      return typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, Math.floor(x))) : 0
    }
    seen.add(day)
    const entry: FocusDay = { day, secs: [n(secs, 0, 86400), n(secs, 1, 86400), n(secs, 2, 86400), n(secs, 3, 86400)] }
    const done = o['done']
    if (Array.isArray(done)) entry.done = [n(done, 0, 999), n(done, 1, 999), n(done, 2, 999), n(done, 3, 999)]
    out.push(entry)
  }
  out.sort((a, b) => (a.day < b.day ? -1 : 1))
  return out.slice(-FOCUS_LOG.keepDays)
}
