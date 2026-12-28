import type { SaveSlot } from '../../shared/ipc'
import type { GameWorld } from '../game/GameWorld'
import { slotCard } from '../game/SavePreview'
import { SPECIES_IDS } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { crestArt } from '../render/Crest'
import { button, el, setText, tip } from './dom'
import type { UiActions } from './types'

/** (L5·92) Las tres partidas de esta computadora: qué hay en cada una, abrir otra y dejar libre una ranura. */
export function slotsBlock(world: GameWorld, actions: UiActions): HTMLElement {
  const root = el('div', 'tb-col')
  root.dataset['anchor'] = 'slots'
  const list = el('div', 'tb-col')
  root.append(el('div', 'tb-small tb-muted', t('ui.slot.note')), list)
  const when = (ms: number): string => new Date(ms).toLocaleDateString(LOCALE_INFO[getLocale()].htmlLang, { day: 'numeric', month: 'short', year: 'numeric' })

  const fill = (): void => {
    void actions.slots().then((slots) => {
      list.replaceChildren(...slots.map((s) => card(s.slot, s.text, s.broken)))
    })
  }
  const card = (slot: SaveSlot, text: string | null, broken: boolean): HTMLElement => {
    const open = slot === actions.slot()
    const c = slotCard(text)
    // Hay algo, pero esta versión no lo entiende: ni se abre ni se pisa.
    const odd = broken || (text !== null && c === null)
    const row = el('div', open ? 'tb-card tb-saved open' : 'tb-card tb-saved')
    const face = el('div', 'tb-saved-crest')
    if (c) face.append(crestArt(10, world.crestOf(c.livery, c.archive)))
    const body = el('div', 'tb-grow')
    const head = el('div', 'tb-row')
    head.append(el('span', 'tb-strong', t('ui.slot.name', { n: slot })))
    if (open) head.append(el('span', 'tb-tag active', t('ui.slot.open')))
    body.append(head)
    if (c) {
      body.append(
        el('div', 'tb-small', t('ui.slot.line', { seed: c.seed, n: c.species, total: SPECIES_IDS.length })),
        el('div', 'tb-small tb-muted', t('ui.slot.more', { level: c.parkLevel, h: Math.floor(c.focusHours), date: when(c.savedAt) })),
      )
    } else body.append(el('div', 'tb-small tb-muted', t(odd ? 'ui.slot.broken' : 'ui.slot.free')))
    const side = el('div', 'tb-saved-side')
    if (!open && !odd) side.append(button(t(c ? 'ui.slot.go' : 'ui.slot.new'), () => actions.openSlot(slot), c ? 'nav_play' : 'park'))
    if (!open && (c || odd)) {
      let armed = false
      const clear = button(t('ui.slot.clear'), () => {
        if (!armed) {
          armed = true
          setText(clear, t('ui.slot.sure'))
          clear.classList.add('tb-warn')
          return
        }
        void actions.clearSlot(slot).then(fill)
      })
      tip(clear, t('ui.slot.clearTip'))
      side.append(clear)
    }
    row.append(face, body, side)
    return row
  }
  fill()
  return root
}
