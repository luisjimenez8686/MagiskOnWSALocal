import { FOCUS_TAGS, daySeconds, type FocusDay, type FocusTag } from '../game/wellbeing/FocusLog'
import type { GameWorld } from '../game/GameWorld'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { el, tip } from './dom'

/**
 * Color fijo de cada etiqueta. Paleta categórica comprobada sobre la pizarra #1a2421: separación con
 * daltonismo ΔE ≥ 11 entre vecinas y contraste ≥ 3:1. El orden no cambia nunca.
 */
export const FOCUS_TAG_COLOR: Readonly<Record<FocusTag, string>> = { work: '#c98500', study: '#3987e5', code: '#008300', reading: '#9085e9' }

/** Alto útil de las barras (px) y tamaño de bloque: las alturas caen en múltiplos (aspecto pixel art). */
const CHART_H = 56
const BLOCK = 2

function minutes(sec: number): number {
  return Math.round(sec / 60)
}

/** "1 h 25 min" o "25 min". */
export function formatMinutes(sec: number): string {
  const m = minutes(sec)
  return m >= 60 ? t('ui.focus.hm', { h: Math.floor(m / 60), m: m % 60 }) : t('ui.focus.min', { m })
}

/** (L3·35) Barras apiladas de los últimos 7 días con leyenda y totales por etiqueta. */
export function focusChart(world: GameWorld): { root: HTMLDivElement; update: () => void } {
  const root = el('div', 'tb-focus')
  const plot = el('div', 'tb-focus-plot')
  const legend = el('div', 'tb-focus-legend')
  const summary = el('div', 'tb-small tb-strong')
  root.append(summary, plot, legend)
  let last = ''
  const update = (): void => {
    const now = new Date()
    const week = world.focusLog.week(now)
    // Solo se repinta si cambió algún minuto (o el día).
    const key = week.map((d) => d.day + d.secs.map(minutes).join('.')).join('|')
    if (key === last) return
    last = key
    render(week)
  }
  const render = (week: readonly FocusDay[]): void => {
    const fmt = new Intl.DateTimeFormat(LOCALE_INFO[getLocale()].htmlLang, { weekday: 'short' })
    const long = new Intl.DateTimeFormat(LOCALE_INFO[getLocale()].htmlLang, { weekday: 'long', day: 'numeric', month: 'long' })
    // Escala propia: como mínimo 30 min, para que un foco corto no llene la barra.
    const max = Math.max(1800, ...week.map(daySeconds))
    const totals = FOCUS_TAGS.map((_, i) => week.reduce((n, d) => n + (d.secs[i] ?? 0), 0))
    const total = totals.reduce((a, b) => a + b, 0)
    summary.textContent = total > 0 ? t('ui.focus.week', { t: formatMinutes(total) }) : t('ui.focus.none')
    plot.replaceChildren(
      ...week.map((d, k) => {
        const [y, m, dd] = d.day.split('-').map(Number)
        const date = new Date(y ?? 2000, (m ?? 1) - 1, dd ?? 1, 12)
        const col = el('div', k === week.length - 1 ? 'tb-focus-col today' : 'tb-focus-col')
        const sum = daySeconds(d)
        const lines = [t('ui.pair', { a: long.format(date), b: formatMinutes(sum) })]
        const stack = el('div', 'tb-focus-stack')
        FOCUS_TAGS.forEach((tag, i) => {
          const s = d.secs[i] ?? 0
          if (s <= 0) return
          lines.push(t('ui.pair', { a: t(`focus.${tag}`), b: formatMinutes(s) }))
          const seg = el('div', 'tb-focus-seg')
          seg.style.background = FOCUS_TAG_COLOR[tag]
          seg.style.height = `${Math.max(BLOCK * 2, Math.round((s / max) * (CHART_H / BLOCK)) * BLOCK)}px`
          // La primera etiqueta queda abajo.
          stack.prepend(seg)
        })
        tip(col, lines.join('\n'))
        col.append(el('div', 'tb-focus-val', sum >= 30 ? String(minutes(sum)) : ''), stack, el('div', 'tb-focus-day', fmt.format(date).replace('.', '').slice(0, 3)))
        return col
      }),
    )
    legend.replaceChildren(
      ...FOCUS_TAGS.map((tag, i) => {
        const item = el('span', 'tb-focus-key')
        const dot = el('span', 'tb-dot')
        dot.style.background = FOCUS_TAG_COLOR[tag]
        item.append(dot, document.createTextNode(`${t(`focus.${tag}`)} ${formatMinutes(totals[i] ?? 0)}`))
        return item
      }),
    )
  }
  return { root, update }
}
