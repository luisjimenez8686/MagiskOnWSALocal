import type { FocusReport } from '../game/FocusReportSystem'
import { FOCUS_TAGS, daySeconds } from '../game/wellbeing/FocusLog'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { el, tip } from './dom'
import { FOCUS_TAG_COLOR, formatMinutes } from './focusChart'

/** Alto de las barritas de los siete días (px). */
const BARS_H = 34

const dateOf = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1, 12)
}

/** (L5·73) Boletín semanal: lo enfocado de lunes a domingo, en qué, y lo que nació mientras tanto. Se cierra y no vuelve. */
export function bulletinCard(r: FocusReport, close: () => void): HTMLElement {
  const lang = LOCALE_INFO[getLocale()].htmlLang
  const root = el('div', 'week-card')
  root.setAttribute('role', 'status')
  const head = el('div', 'tb-row')
  const short = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' })
  const a = r.days[0]
  const b = r.days[r.days.length - 1]
  const x = el('button', 'tb-icon-btn week-close', '\u00d7')
  x.type = 'button'
  x.dataset['interactive'] = ''
  tip(x, t('ui.week.close'))
  x.addEventListener('click', (e) => {
    e.stopPropagation()
    close()
  })
  head.append(iconImg('calendar'), el('span', 'week-title tb-grow', t('ui.week.title')), el('span', 'tb-small tb-muted', a && b ? t('ui.week.range', { a: short.format(dateOf(a.day)), b: short.format(dateOf(b.day)) }) : ''), x)

  const main = el('div', 'week-main')
  const text = el('div', 'tb-grow tb-col')
  const total = el('div', 'week-total')
  total.append(el('span', 'week-hours', formatMinutes(r.seconds)), document.createTextNode(` ${t('ui.week.focus')}`))
  text.append(total)
  // Se compara solo para bien: si fue menos, se dice cuánto fue y ya está.
  if (r.before >= 60) text.append(el('div', r.seconds > r.before ? 'tb-small tb-good' : 'tb-small tb-muted', r.seconds > r.before ? t('ui.week.more', { t: formatMinutes(r.seconds - r.before) }) : t('ui.week.less', { t: formatMinutes(r.before) })))
  if (r.best !== null) {
    const line = el('div', 'tb-small week-best')
    const dot = el('span', 'tb-dot')
    dot.style.background = FOCUS_TAG_COLOR[r.best]
    line.append(dot, document.createTextNode(t('ui.week.best', { tag: t(`focus.${r.best}`), t: formatMinutes(r.bestSeconds) })))
    text.append(line)
  }
  const stat = (icon: IconId, label: string): HTMLElement => {
    const s = el('span', 'week-stat tb-small')
    s.append(iconImg(icon), document.createTextNode(label))
    return s
  }
  const stats = el('div', 'tb-row tb-wrap')
  stats.append(stat('timer', t('ui.week.pomodoros', { n: r.pomodoros })), stat('egg', t('ui.week.hatched', { n: r.hatched })))
  text.append(stats)

  // Los siete días, a escala del mejor.
  const plot = el('div', 'week-plot')
  const top = Math.max(1800, ...r.days.map(daySeconds))
  const narrow = new Intl.DateTimeFormat(lang, { weekday: 'narrow' })
  const long = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' })
  for (const d of r.days) {
    const col = el('div', 'week-col')
    const stack = el('div', 'week-stack')
    stack.style.height = `${BARS_H}px`
    FOCUS_TAGS.forEach((tag, i) => {
      const s = d.secs[i] ?? 0
      if (s <= 0) return
      const seg = el('div')
      seg.style.background = FOCUS_TAG_COLOR[tag]
      seg.style.height = `${Math.max(2, Math.round((s / top) * (BARS_H / 2)) * 2)}px`
      stack.prepend(seg)
    })
    const date = dateOf(d.day)
    col.append(stack, el('span', 'week-day', narrow.format(date)))
    tip(col, t('ui.pair', { a: long.format(date), b: formatMinutes(daySeconds(d)) }))
    plot.append(col)
  }
  main.append(text, plot)
  root.append(head, main)
  return root
}
