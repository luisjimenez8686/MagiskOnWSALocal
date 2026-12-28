import { DIARY_LEVELS, SERVICE_GOAL, SQUAD_NAME_MAX } from '../game/config'
import { hasMedal, medalCount, SERVICE } from '../game/crew/SquadLife'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_COLOR, specialistTrade, type SpecialistId } from '../game/SpecialistSystem'
import { t, type TranslationKey } from '../i18n'
import { bar, button, el, setDisabled, setText, tip } from './dom'
import { portraitImg, serviceMedalUrl } from './portraits'

/**
 * (L5·61, 68, 70) La hoja personal de alguien del equipo: cómo se llama, sus tres insignias de servicio y las páginas de
 * su diario que ya se pueden leer.
 */
export function squadBlock(world: GameWorld, id: SpecialistId): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-col tb-squad')

  const nameRow = el('div', 'tb-row')
  const input = el('input', 'tb-input tb-grow')
  const trade = specialistTrade(id)
  input.maxLength = SQUAD_NAME_MAX
  input.placeholder = trade
  input.value = world.squad.names[id] ?? ''
  input.dataset['interactive'] = ''
  input.setAttribute('aria-label', `${t('ui.name.label')} · ${trade}`)
  input.addEventListener('change', () => {
    world.renameSpecialist(id, input.value)
    input.value = world.squad.names[id] ?? ''
  })
  const restore = button(t('ui.name.restore'), () => {
    input.value = ''
    world.renameSpecialist(id, '')
  }, 'rotate')
  tip(restore, t('ui.name.restoreTip', { name: trade }))
  nameRow.append(input, restore)
  root.append(el('div', 'tb-small tb-strong', t('ui.name.label')), nameRow)

  const medalTitle = el('div', 'tb-small tb-strong')
  root.append(medalTitle)
  const medals = SERVICE[id].map((k, i) => {
    const row = el('div', 'tb-row tb-service')
    const img = portraitImg('', 'tb-service-img')
    const body = el('div', 'tb-grow tb-col')
    const line = el('div', 'tb-row tb-small')
    const count = el('span', 'tb-muted tb-squad-count')
    line.append(el('span', 'tb-grow tb-strong', t(`medal.${k}`)), count)
    const progress = bar(SPECIALIST_COLOR[id])
    body.append(line, el('div', 'tb-small tb-muted', t(`medal.${k}.need`, { n: formatNumber(SERVICE_GOAL[k]) })), progress.root)
    row.append(img, body)
    root.append(row)
    return { k, i, row, img, count, progress }
  })

  const diaryTitle = el('div', 'tb-small tb-strong')
  root.append(diaryTitle)
  const pages = DIARY_LEVELS.map((level, i) => {
    const page = el('div', 'tb-squad-page')
    page.style.borderColor = SPECIALIST_COLOR[id]
    page.append(el('div', 'tb-small tb-muted', t('ui.diary.page', { n: level })), el('div', 'tb-small tb-fact', t(`diary.${id}.${i + 1}` as TranslationKey)))
    root.append(page)
    return page
  })
  const next = el('div', 'tb-small tb-muted')
  root.append(next)

  let shown = -1
  let pinned = -1
  const update = (): void => {
    setDisabled(restore, world.squad.names[id] === undefined)
    const won = world.squad.medals[id]
    if (won !== pinned) {
      pinned = won
      setText(medalTitle, t('ui.service.title', { n: medalCount(world.squad, id) }))
      for (const m of medals) {
        const has = hasMedal(world.squad, id, m.i)
        m.img.src = serviceMedalUrl(id, m.k, has)
        m.row.classList.toggle('won', has)
        m.progress.root.hidden = m.count.hidden = has
      }
    }
    for (const m of medals) {
      const n = world.serviceCount(m.k)
      setText(m.count, `${formatNumber(n)}/${formatNumber(SERVICE_GOAL[m.k])}`)
      m.progress.set(n / SERVICE_GOAL[m.k])
    }
    const n = world.squad.pages[id]
    if (n === shown) return
    shown = n
    setText(diaryTitle, t('ui.diary.count', { n, max: DIARY_LEVELS.length }))
    pages.forEach((p, i) => { p.hidden = i >= n })
    next.hidden = n >= DIARY_LEVELS.length
    setText(next, next.hidden ? '' : t('ui.diary.locked', { n: DIARY_LEVELS[n] ?? 0 }))
  }
  update()
  return { root, update }
}
