import type { DayTally } from './DayLog'
import { FOCUS_TAGS, type FocusDay, type FocusTag } from './FocusLog'

/**
 * (L5·79) El diario de enfoque como tabla: una fila por día y etiqueta, con sus minutos y sus Pomodoros. Los Pomodoros de
 * antes de anotarse por etiqueta van con la que más se usó ese día, así que la suma de cada día siempre cuadra.
 */
export function focusRows(focus: readonly FocusDay[], tallies: readonly DayTally[], head: readonly [string, string, string, string], name: (tag: FocusTag) => string): string[][] {
  const out: string[][] = [[...head]]
  const keys = new Set<string>()
  for (const d of focus) keys.add(d.day)
  for (const d of tallies) if (d.pomodoros > 0) keys.add(d.day)
  for (const day of [...keys].sort()) {
    const f = focus.find((x) => x.day === day)
    const done = FOCUS_TAGS.map((_, i) => f?.done?.[i] ?? 0)
    const loose = (tallies.find((x) => x.day === day)?.pomodoros ?? 0) - done.reduce((a, b) => a + b, 0)
    let main = 0
    FOCUS_TAGS.forEach((_, i) => {
      if ((f?.secs[i] ?? 0) > (f?.secs[main] ?? 0)) main = i
    })
    if (loose > 0) done[main] = (done[main] ?? 0) + loose
    FOCUS_TAGS.forEach((tag, i) => {
      const min = Math.round((f?.secs[i] ?? 0) / 60)
      const n = done[i] ?? 0
      // Sin minutos anotados no se sabe con qué etiqueta fue.
      if (min > 0 || n > 0) out.push([day, String(min), min > 0 || (f?.done?.[i] ?? 0) > 0 ? name(tag) : '', String(n)])
    })
  }
  return out
}
