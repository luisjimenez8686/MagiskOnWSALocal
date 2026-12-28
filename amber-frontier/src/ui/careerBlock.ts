import type { GameWorld } from '../game/GameWorld'
import { beloved } from '../game/progression/Career'
import { SPECIES } from '../game/speciesCatalog'
import { t } from '../i18n'
import { careerShots, renderCareerCard } from '../render/CareerCardExport'
import { StripPress } from '../render/SafariStripArt'
import { button, el, inSlices, section, setDisabled } from './dom'
import type { UiActions } from './types'

const press = new StripPress()

/** (L5·99) Resumen de Carrera: una tarjeta vertical para compartir, con su muestra en pequeño. */
export function careerBlock(world: GameWorld, actions: UiActions): HTMLElement {
  const sec = section(t('career.title'), 'crest')
  sec.dataset['anchor'] = 'career'
  const row = el('div', 'tb-row')
  const view = el('div', 'tb-career wait')
  const side = el('div', 'tb-col tb-grow')
  // Se dibuja de nuevo al guardar: sale con lo último, aunque la pestaña lleve un rato abierta.
  const print = (): HTMLCanvasElement => renderCareerCard(world, press)
  const save = button(t('ui.career.save'), () => actions.exportCareer(print()), 'camera')
  const copy = button(t('ui.career.copy'), () => actions.copyCareer(print()), 'card')
  setDisabled(save, true)
  setDisabled(copy, true)
  const btns = el('div', 'tb-row tb-wrap')
  btns.append(save, ...(actions.desktop ? [copy] : []))
  side.append(el('div', 'tb-small tb-muted', t('ui.career.hint')), btns)
  row.append(view, side)
  sec.append(row)
  inSlices(sec, () => press.advance(careerShots(beloved(world))), () => {
    const img = print()
    img.className = 'tb-career-img'
    img.setAttribute('role', 'img')
    img.setAttribute('aria-label', [t('career.title'), ...beloved(world).map((d) => d.nickname ?? SPECIES[d.species].name)].join(', '))
    view.replaceChildren(img)
    view.classList.remove('wait')
    setDisabled(save, false)
    setDisabled(copy, false)
  })()
  return sec
}
