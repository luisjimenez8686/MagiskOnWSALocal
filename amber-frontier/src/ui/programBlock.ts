import { t } from '../i18n'
import { EXHIBITION, GUIDE, OPEN_DAYS } from '../game/config'
import { formatClock } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { GuidedTour } from '../game/park/GuidedTour'
import { SPECIES } from '../game/speciesCatalog'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, section, setText } from './dom'

/** (L5·41, 42, 44, 50) Programa del día: la próxima Hora de Comida, la visita guiada, la exposición y las Puertas Abiertas. */
export function programBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const park = world.park
  const root = section(t('ui.program.title'), 'calendar')
  root.dataset['anchor'] = 'program'
  const line = (icon: IconId): { row: HTMLElement; text: HTMLSpanElement } => {
    const row = el('div', 'tb-row tb-small')
    const text = el('span', 'tb-grow')
    row.append(iconImg(icon), text)
    root.append(row)
    return { row, text }
  }
  const doors = line('garland')
  doors.text.classList.add('tb-good', 'tb-strong')
  const meal = line('show_meal')
  const see = button(t('ui.program.see'), () => {
    const id = park.meals.plot?.id
    if (id) world.focusEnclosure(id)
  }, 'eye')
  meal.row.append(see)
  const guide = line('show_guide')
  const show = line('museum')
  const update = (): void => {
    const st = park.state
    doors.row.hidden = !park.isOpenDay
    if (park.isOpenDay) setText(doors.text, t('ui.program.doors', { t: formatClock(st.openDoors), n: OPEN_DAYS.visitors }))
    const m = park.meals
    const eater = m.plot?.id ?? null
    see.hidden = eater === null
    meal.text.classList.toggle('tb-good', m.on)
    setText(meal.text, eater !== null
      ? t('ui.program.mealNow', { name: SPECIES[eater].name, t: formatClock(m.left) })
      : st.meal.wait > 0 ? t('ui.program.mealWait', { t: formatClock(st.meal.wait) }) : t('ui.program.mealSoon'))
    const tour = park.guide
    guide.text.classList.toggle('tb-good', tour.on)
    setText(guide.text, st.level < GUIDE.level
      ? t('ui.program.guideLocked', { n: GUIDE.level })
      : tour.on ? t('ui.program.guideNow', { n: tour.size - 1 }) : t(GuidedTour.ready(park) ? 'ui.program.guide' : 'ui.program.guideNone', { n: st.guided }))
    const c = park.exhibit
    show.text.classList.toggle('tb-good', c !== null)
    const d = world.exhibitDays
    setText(show.text, c === null
      ? t('ui.program.exhibitLocked')
      : t(d === 1 ? 'ui.program.exhibitLast' : 'ui.program.exhibit', { clade: t(`clade.${c}`), p: Math.round(EXHIBITION.bonus * 100), d }))
  }
  update()
  return { root, update }
}
