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

  add(day: string, tag: FocusTag, seconds: number): void {
    if (seconds <= 0) return
    let d = this.days.find((x) => x.day === day)
    if (!d) {
      d = { day, secs: [0, 0, 0, 0] }
      this.days.push(d)
      this.days.sort((a, b) => (a.day < b.day ? -1 : 1))
      if (this.days.length > FOCUS_LOG.keepDays) this.days.splice(0, this.days.length - FOCUS_LOG.keepDays)
    }
    const i = FOCUS_TAGS.indexOf(tag)
    d.secs[i as 0 | 1 | 2 | 3] = Math.min(86400, d.secs[i as 0 | 1 | 2 | 3] + seconds)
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
    const n = (i: number): number => {
      const x: unknown = secs[i]
      return typeof x === 'number' && Number.isFinite(x) ? Math.min(86400, Math.max(0, Math.floor(x))) : 0
    }
    seen.add(day)
    out.push({ day, secs: [n(0), n(1), n(2), n(3)] })
  }
  out.sort((a, b) => (a.day < b.day ? -1 : 1))
  return out.slice(-FOCUS_LOG.keepDays)
}
