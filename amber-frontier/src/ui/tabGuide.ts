import { t, type TranslationKey } from '../i18n'
import type { IconId } from '../render/IconArt'
import { iconImg } from '../render/IconArt'
import { el } from './dom'
import type { TabId } from './tabIds'

/** (L5·97) Pestañas con guía: su ciclo en cuatro pasos, del primero al que vuelve a empezar. */
export const TAB_GUIDES: Readonly<Partial<Record<TabId, readonly (readonly [IconId, TranslationKey])[]>>> = {
  map: [
    ['expedition', 'ui.guide.map.1'],
    ['dna', 'ui.guide.map.2'],
    ['trophy', 'ui.guide.map.3'],
    ['map', 'ui.guide.map.4'],
  ],
  park: [
    ['egg', 'ui.guide.park.1'],
    ['heart', 'ui.guide.park.2'],
    ['funds', 'ui.guide.park.3'],
    ['park', 'ui.guide.park.4'],
  ],
  lab: [
    ['dna', 'ui.guide.lab.1'],
    ['egg', 'ui.guide.lab.2'],
    ['sun', 'ui.guide.lab.3'],
    ['park', 'ui.guide.lab.4'],
  ],
}

/** La guía desplegada (`null` = ninguna): se recuerda aunque la pestaña se reconstruya, y se pliega al cambiar de pestaña. */
let shown: TabId | null = null

export const hasGuide = (tab: TabId): boolean => TAB_GUIDES[tab] !== undefined
export const guideOpen = (tab: TabId): boolean => shown === tab && hasGuide(tab)
export function setGuide(tab: TabId | null): void {
  shown = tab
}

/** Las cuatro líneas de la pestaña. */
export function guideCard(tab: TabId): HTMLElement {
  const root = el('section', 'tb-card tb-guide')
  root.setAttribute('aria-label', t('ui.guide.title', { name: t(`ui.tab.${tab}`) }))
  root.append(el('div', 'tb-strong', t('ui.guide.title', { name: t(`ui.tab.${tab}`) })))
  const list = el('ol', 'tb-guide-steps')
  for (const [icon, key] of TAB_GUIDES[tab] ?? []) {
    const li = el('li', 'tb-small')
    li.append(iconImg(icon), el('span', '', t(key)))
    list.append(li)
  }
  root.append(list)
  return root
}
