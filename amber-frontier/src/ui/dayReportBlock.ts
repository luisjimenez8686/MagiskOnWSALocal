import type { GameWorld } from '../game/GameWorld'
import { getLocale, LOCALE_INFO, t, type TranslationKey } from '../i18n'
import type { IconId } from '../render/IconArt'
import { iconImg } from '../render/IconArt'
import { el, section, setText, tip } from './dom'
import { formatMinutes } from './focusChart'

/** Un promedio pequeño con un decimal; el del enfoque va en minutos. */
function average(v: number): string {
  return v.toLocaleString(LOCALE_INFO[getLocale()].htmlLang, { maximumFractionDigits: 1 })
}

/**
 * (L4·85) Tu día en tres cifras: minutos de enfoque, Pomodoros y dinosaurios rescatados, cada una junto a su media de los
 * últimos 7 días de uso. Solo compara contigo y nunca regaña: por debajo de la media no se pinta de rojo.
 */
export function dayReportBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.day.title'), 'calendar')
  root.dataset['anchor'] = 'day'
  const grid = el('div', 'tb-day')
  const cell = (icon: IconId, name: TranslationKey): { box: HTMLElement; now: HTMLElement; avg: HTMLElement } => {
    const box = el('div', 'tb-day-cell')
    const now = el('span', 'tb-day-now')
    const avg = el('span', 'tb-day-avg')
    box.append(iconImg(icon), now, el('span', 'tb-day-name', t(name)), avg)
    grid.append(box)
    return { box, now, avg }
  }
  const focus = cell('timer', 'ui.day.focus')
  const pomodoros = cell('bell', 'ui.day.pomodoros')
  const rescued = cell('heart', 'ui.day.rescued')
  const none = el('div', 'tb-small tb-muted', t('ui.day.none'))
  root.append(grid, none)
  const put = (c: typeof focus, now: number, avg: number, text: (v: number) => string, exact: (v: number) => string, days: number): void => {
    setText(c.now, text(now))
    c.box.classList.toggle('up', days > 0 && now > 0 && now >= avg)
    setText(c.avg, days > 0 ? t('ui.day.avg', { v: exact(avg) }) : '')
    tip(c.box, days > 0 ? t('ui.day.tip', { n: days, v: exact(avg) }) : '')
  }
  const update = (): void => {
    const r = world.dayReport(Date.now())
    put(focus, r.focus, r.avgFocus, formatMinutes, formatMinutes, r.days)
    put(pomodoros, r.pomodoros, r.avgPomodoros, String, average, r.days)
    put(rescued, r.rescued, r.avgRescued, String, average, r.days)
    none.hidden = r.days > 0
  }
  update()
  return { root, update }
}
