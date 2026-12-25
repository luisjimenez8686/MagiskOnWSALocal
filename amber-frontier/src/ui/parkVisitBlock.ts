import { VISIT } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { readPark, type ParkCard } from '../game/ParkVisitCodec'
import { SPECIES } from '../game/speciesCatalog'
import { t } from '../i18n'
import { button, copyText, el, section, setDisabled, setLabel, setText, tip } from './dom'
import { crestImg, dinoLookUrl, portraitImg } from './portraits'
import type { UiActions } from './types'

/** Lo pegado sobrevive a las reconstrucciones de la pestaña. */
let pasted = ''

/** Emblema, nivel y recintos de una Reserva, en miniatura. */
function preview(card: ParkCard): HTMLElement {
  const box = el('div', 'tb-row visit-card')
  const faces = el('div', 'visit-faces')
  for (const p of card.pens) {
    const img = portraitImg(dinoLookUrl(p.species, p), 'visit-face')
    tip(img, p.nickname ? `${p.nickname} \u00b7 ${SPECIES[p.species].name}` : SPECIES[p.species].name)
    faces.append(img)
  }
  const side = el('div', 'visit-crest')
  side.append(crestImg(card.crest, 11), el('span', 'tb-small tb-strong', t('ui.visit.level', { n: card.level })))
  box.append(side, faces)
  return box
}

/** (L5·8) Visita a otra Reserva: compartir la propia con un código y recorrer la de otra persona. */
export function parkVisitBlock(world: GameWorld, actions: UiActions): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.visit.title'), 'signpost')
  root.dataset['anchor'] = 'visit'
  root.append(el('div', 'tb-small tb-muted', t('ui.visit.hint', { n: VISIT.pens })))

  // La propia.
  const mine = el('div', 'tb-col')
  const code = world.parkCode()
  if (code) {
    const copy = button(t('ui.visit.copy'), () => {
      void copyText(world.parkCode()).then((ok) => setLabel(copy, t(ok ? 'ui.sector.shared' : 'ui.sector.shareFail')))
    }, 'export')
    mine.append(el('div', 'tb-small tb-strong', t('ui.visit.mine')), preview(world.parkCard()), copy)
  }

  // La de otra persona.
  const line = el('div', 'tb-row')
  const input = el('input', 'tb-input tb-grow')
  input.placeholder = t('ui.visit.placeholder')
  input.maxLength = VISIT.maxText
  input.value = pasted
  input.spellcheck = false
  input.dataset['interactive'] = ''
  input.setAttribute('aria-label', t('ui.visit.title'))
  const go = button(t('ui.visit.go'), () => {
    if (world.visitPark(input.value)) paint()
  }, 'vehicle')
  line.append(input, go)
  const note = el('div', 'tb-small tb-warn')
  const found = el('div', 'tb-col')
  const away = el('div', 'tb-row tb-wrap')
  away.append(button(t('ui.visit.back'), () => {
    world.leaveVisit()
    paint()
  }, 'park'), button(t('ui.visit.postcard'), () => actions.exportVisitPostcard(), 'card'))
  root.append(mine, el('div', 'tb-small tb-strong', t('ui.visit.other')), line, note, found, away)

  function paint(): void {
    pasted = input.value
    const card = pasted.trim() === '' ? null : readPark(pasted)
    found.replaceChildren(...(card ? [preview(card)] : []))
    update()
  }
  function update(): void {
    const bad = pasted.trim() !== '' && found.childElementCount === 0
    away.hidden = !world.visit.on
    note.hidden = !bad && world.canVisit
    setText(note, t(bad ? 'ui.visit.bad' : 'ui.visit.busy'))
    setDisabled(go, pasted.trim() === '' || bad || !world.canVisit)
  }
  input.addEventListener('input', paint)
  paint()
  return { root, update }
}
