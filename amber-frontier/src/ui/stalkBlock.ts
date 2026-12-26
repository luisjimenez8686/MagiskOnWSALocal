import { t, type TranslationKey } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { isHunter, STUDY_KINDS, type StudyKind } from '../game/StalkSystem'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, section, setDisabled, setLabel, setText, tip } from './dom'

export const STUDY_ICON: Readonly<Record<StudyKind, IconId>> = { hunt: 'stalk_hunt', roar: 'stalk_roar', young: 'stalk_young' }

/** Todo lo que se puede presenciar: tres escenas de cada depredador de la partida. */
let total = -1
function studiesTotal(): number {
  if (total < 0) total = SPECIES_IDS.filter(isHunter).length * STUDY_KINDS.length
  return total
}

/** Lo que está haciendo el equipo mientras acecha. */
function stage(world: GameWorld): TranslationKey {
  const k = world.expedition.stalk
  return k.chased ? 'ui.stalk.now.flee' : k.phase === 'rest' ? 'ui.stalk.now.rest' : k.phase === 'watch' || k.phase === 'study' ? 'ui.stalk.now.watch' : 'ui.stalk.now.trail'
}

/** Botón que encarga un rastro (o lo deja). `id`: esa especie; sin ella, la primera que aparezca. */
function orderButton(world: GameWorld, id: SpeciesId | 'any'): { root: HTMLButtonElement; update: () => void } {
  const exp = world.expedition
  const mine = (): boolean => (id === 'any' ? exp.state.stalk.wanted !== null : exp.state.stalk.wanted === id)
  const root = button('', () => world.orderStalk(mine() ? null : id), 'station_stalk')
  const update = (): void => {
    setLabel(root, t(mine() ? 'ui.stalk.cancel' : 'ui.stalk.go'))
    root.classList.toggle('active', mine())
    setDisabled(root, !mine() && (exp.stalk.on || exp.raid !== null || exp.state.stalk.rest > 0 || !exp.canStalk(id)))
  }
  update()
  return { root, update }
}

/** «El Acecho» en el Mapa: qué es, por dónde va y el encargo de seguir un rastro. */
export function stalkBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const exp = world.expedition
  const root = section(t('ui.stalk.title'), 'station_stalk')
  const state = el('div', 'tb-small tb-strong')
  const order = orderButton(world, 'any')
  const row = el('div', 'tb-row')
  const count = el('div', 'tb-small tb-grow')
  row.append(count, order.root)
  root.append(el('div', 'tb-small tb-muted', t('ui.stalk.info')), state, row, el('div', 'tb-small tb-muted', t('ui.stalk.hint')))
  const update = (): void => {
    const k = exp.stalk
    const s = exp.state.stalk
    setText(count, t('ui.stalk.count', { n: world.album.studyCount, max: studiesTotal() }))
    setText(state, k.on ? t(stage(world), { name: SPECIES[k.species].name })
      : s.wanted !== null ? t('ui.stalk.wanted', { name: s.wanted === 'any' ? t('ui.stalk.any') : SPECIES[s.wanted].name })
        : s.rest > 0 ? t('ui.stalk.resting', { n: s.rest })
          : exp.canStalk() ? t('ui.stalk.ready') : t('ui.stalk.none'))
    order.update()
  }
  update()
  return { root, update }
}

/** Sellos de los tres estudios de un depredador, y el botón para ir a por los que falten. `null` si no caza. */
export function studySeals(world: GameWorld, id: SpeciesId): HTMLElement | null {
  if (!isHunter(id) || !world.expedition.stalkKnown) return null
  const seen = world.album.state.entries[id].studies
  const box = el('div', 'tb-col')
  box.append(el('div', 'tb-small tb-strong', t('ui.stalk.seals')))
  const row = el('div', 'tb-row tb-wrap')
  STUDY_KINDS.forEach((kind, i) => {
    const on = (seen & (1 << i)) !== 0
    const seal = el('span', on ? 'tb-seal on' : 'tb-seal')
    seal.append(iconImg(STUDY_ICON[kind]), document.createTextNode(t(on ? `stalk.kind.${kind}` : 'ui.stalk.unseen')))
    tip(seal, t(`stalk.kind.${kind}`))
    row.append(seal)
  })
  box.append(row)
  if (world.expedition.canStalk(id)) {
    const order = orderButton(world, id)
    // La ficha no se repinta sola: el botón se pone al día al pulsarlo.
    order.root.addEventListener('click', () => order.update())
    box.append(order.root)
  }
  return box
}
