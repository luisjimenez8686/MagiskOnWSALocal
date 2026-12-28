import { CARE } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { bondLevel, bondRatio, gestureOf, lovedWish, MAX_BOND, type GestureId } from '../game/park/Care'
import type { ParkWalker } from '../game/ParkSystem'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { iconOf } from '../render/CareArt'
import { bar, button, el, section, setText, tip } from './dom'

interface Block {
  readonly root: HTMLElement
  update(): void
}

/** El gesto que le gusta a una especie de adulta. */
function touch(id: SpeciesId): Exclude<GestureId, 'cub'> {
  const g = gestureOf(id)
  return g === 'cub' ? 'scratch' : g
}

/** Cinco corazones, encendidos hasta `n`. */
function hearts(): { root: HTMLElement; set(n: number): void } {
  const root = el('span', 'tb-hearts')
  const list = Array.from({ length: MAX_BOND }, () => iconImg('heart', 'tb-heart'))
  root.append(...list)
  return {
    root,
    set: (n) => list.forEach((h, i) => h.classList.toggle('off', i >= n)),
  }
}

/** (Extra·5) Vínculo de una especie en la tarjeta de su recinto: corazones, avance y lo que más le gusta. */
export function bondRow(world: GameWorld, id: SpeciesId): Block {
  const root = el('div', 'tb-col tb-bond')
  const line = el('div', 'tb-row tb-small')
  const h = hearts()
  const loves = lovedWish(id)
  const like = el('span', 'tb-grow tb-muted', loves === 'caress' ? t(`ui.care.adores.${touch(id)}`) : t(`ui.care.loves.${loves === 'gift' ? 'food' : loves}`))
  line.append(h.root, like)
  const progress = bar('#fb7185')
  root.append(line, progress.root)
  return {
    root,
    update: () => {
      const e = world.park.enclosure(id)
      if (!e) return
      const n = bondLevel(e.trust)
      h.set(n)
      tip(h.root, t('ui.care.level', { n, max: MAX_BOND }))
      progress.set(bondRatio(e.trust))
    },
  }
}

/** Cabecera del vínculo: corazones de todo el Parque y quién pide algo ahora mismo. */
export function careBlock(world: GameWorld): Block {
  const root = section(t('ui.care.title'), 'heart')
  root.dataset['anchor'] = 'care'
  const total = el('div', 'tb-small tb-strong')
  const quiet = el('div', 'tb-small tb-muted', t('ui.care.quiet'))
  const rows = Array.from({ length: CARE.maxWishes }, () => {
    const row = el('div', 'tb-row tb-small')
    const icon = el('span')
    const text = el('span', 'tb-grow')
    let who: ParkWalker | null = null
    row.append(icon, text, button(t('ui.park.see'), () => {
      if (!who) return
      if (world.mode !== 'park') world.setMode('park')
      world.park.lookAt(who.species)
    }, 'eye'))
    return { row, set: (w: ParkWalker | null): void => {
      row.hidden = w === null
      if (w && (w !== who || !icon.firstChild)) icon.replaceChildren()
      who = w
      if (!w || w.wish === 'none') return
      const name = world.park.nickname(w.species) ?? SPECIES[w.species].name
      setText(text, w.wish === 'caress' ? t(`ui.care.touch.${gestureOf(w.species, w.baby)}`, { name }) : t(`ui.care.asks.${w.wish}`, { name }))
      if (!icon.firstChild) icon.append(iconImg(iconOf(w.wish, w.species, w.baby)))
    } }
  })
  root.append(el('div', 'tb-small tb-muted', t('ui.care.hint')), total, quiet, ...rows.map((r) => r.row))
  return {
    root,
    update: () => {
      let n = 0
      const list = world.park.exhibited()
      for (const id of list) n += bondLevel(world.park.enclosure(id)?.trust ?? 0)
      setText(total, t('ui.care.total', { n, m: list.length * MAX_BOND, c: world.park.state.cares }))
      let k = 0
      for (const s of world.wishes) if (s.walker) rows[k++]?.set(s.walker)
      quiet.hidden = k > 0
      for (; k < rows.length; k++) rows[k]?.set(null)
      root.hidden = list.length === 0
    },
  }
}
