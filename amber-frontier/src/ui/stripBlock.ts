import { STRIP } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { stripShots, type SafariShot } from '../game/SafariStrip'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { StripPress } from '../render/SafariStripArt'
import { button, el, section, setDisabled, tip } from './dom'
import { dinoPortraitUrl, portraitImg } from './portraits'
import type { UiActions } from './types'

/** Lo que se dedica por fotograma a revelar retratos (ms): el juego sigue moviéndose detrás. */
const BUDGET = 5
const press = new StripPress()
/** Los elegidos, por orden; null = los más vistosos. Sobrevive a las reconstrucciones de la pestaña. */
let picked: SpeciesId[] | null = null

/** (L5·57) Tira de Safari: los mejores retratos de tres estrellas; se eligen hasta cuatro y salen en una sola imagen. */
export function stripBlock(world: GameWorld, actions: UiActions): HTMLElement {
  const shots = world.album.state.shots
  const sec = section(t('ui.strip.title'), 'camera')
  sec.dataset['anchor'] = 'strip'
  if (shots.length === 0) {
    sec.append(el('div', 'tb-small tb-muted', t('ui.strip.empty')))
    return sec
  }
  sec.append(el('div', 'tb-small tb-muted', t('ui.strip.hint', { n: STRIP.pick })))
  const chosen = (): SafariShot[] => {
    const own = picked?.filter((id) => shots.some((s) => s.species === id)) ?? []
    return own.length > 0 ? stripShots(shots.filter((s) => own.includes(s.species)), own) : stripShots(shots, [])
  }
  const lang = LOCALE_INFO[getLocale()].htmlLang
  const grid = el('div', 'tb-grid tb-faces')
  const tiles = shots.map((s) => {
    const b = el('button', 'tb-tile')
    b.type = 'button'
    b.dataset['interactive'] = ''
    const label = t('ui.strip.shot', { name: SPECIES[s.species].name, biome: t(`biome.${s.biome}.name`), date: new Date(s.at).toLocaleDateString(lang) })
    tip(b, label)
    b.setAttribute('aria-label', label)
    b.append(portraitImg(dinoPortraitUrl(s.species, s.rare), 'tb-tile-img'), el('span', 'tb-tile-stars', '\u2605\u2605\u2605'))
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      const now = chosen().map((q) => q.species)
      // Queda siempre al menos uno; con cuatro ya elegidos, el nuevo ocupa el sitio del primero.
      if (now.includes(s.species)) picked = now.length > 1 ? now.filter((id) => id !== s.species) : now
      else picked = [...now.slice(now.length >= STRIP.pick ? 1 : 0), s.species]
      paint()
    })
    grid.append(b)
    return { id: s.species, b }
  })
  const view = el('div', 'tb-film')
  const ready = (): HTMLCanvasElement => press.print(chosen())
  const save = button(t('ui.strip.save'), () => actions.exportStrip(ready()), 'camera')
  const copy = button(t('ui.strip.copy'), () => actions.copyStrip(ready()), 'card')
  const row = el('div', 'tb-row tb-wrap')
  row.append(save, ...(actions.desktop ? [copy] : []))
  sec.append(grid, view, row)

  let asked = false
  const pump = (): void => {
    asked = false
    // La pestaña se ha cerrado o reconstruido: lo que quede lo revelará la siguiente.
    if (!sec.isConnected) return
    const list = chosen()
    const until = performance.now() + BUDGET
    let done = false
    while (!done && performance.now() < until) done = press.advance(list)
    if (!done) {
      ask()
      return
    }
    const img = press.print(list)
    img.className = 'tb-film-img'
    img.setAttribute('role', 'img')
    img.setAttribute('aria-label', list.map((s) => SPECIES[s.species].name).join(', '))
    view.replaceChildren(img)
    view.classList.remove('wait')
    setDisabled(save, false)
    setDisabled(copy, false)
  }
  const ask = (): void => {
    if (asked) return
    asked = true
    requestAnimationFrame(pump)
  }
  const paint = (): void => {
    const now = chosen().map((s) => s.species)
    for (const q of tiles) {
      q.b.classList.toggle('active', now.includes(q.id))
      q.b.setAttribute('aria-pressed', String(now.includes(q.id)))
    }
    view.classList.add('wait')
    setDisabled(save, true)
    setDisabled(copy, true)
    ask()
  }
  paint()
  return sec
}
