import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { canStage, HERD_KINDS, herdBit, herdMask, type HerdKind } from '../game/HerdScene'
import { SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { iconImg, type IconId } from '../render/IconArt'
import { el, tip } from './dom'

const HERD_ICON: Readonly<Record<HerdKind, IconId>> = { courtship: 'herd_court', sentinel: 'herd_watch', waterhole: 'herd_drink', flyby: 'herd_flyby' }

/** Sellos del Álbum: uno por cosa que se puede llegar a ver; los que faltan, en gris y sin desvelar qué son hasta señalarlos. */
export function sealRow(items: readonly { readonly icon: IconId; readonly name: string; readonly on: boolean }[]): HTMLElement {
  const row = el('div', 'tb-row tb-wrap')
  for (const i of items) {
    const seal = el('span', i.on ? 'tb-seal on' : 'tb-seal')
    seal.append(iconImg(i.icon), document.createTextNode(i.on ? i.name : t('ui.stalk.unseen')))
    tip(seal, i.name)
    row.append(seal)
  }
  return row
}

/** (L5·22) Escenas de manada fotografiadas de una especie, y las que le faltan. */
export function herdSeals(world: GameWorld, id: SpeciesId): HTMLElement {
  const seen = world.album.state.entries[id].scenes
  const box = el('div', 'tb-col')
  const title = el('div', 'tb-small tb-strong', t('ui.herd.seals'))
  tip(title, t('ui.herd.hint'))
  // (L5·23) Con ellas, el sello de haber puesto a salvo a una madre con su cría.
  const family = { icon: 'family' as const, name: t('ui.pair.seal'), on: world.album.state.entries[id].family > 0 }
  box.append(title, sealRow([...HERD_KINDS.filter((k) => canStage(id, k)).map((k) => ({ icon: HERD_ICON[k], name: t(`herd.kind.${k}`), on: (seen & herdBit(k)) !== 0 })), family]))
  return box
}

let total = -1
/** Cuántas se han fotografiado de todas las que hay. */
export function herdCount(world: GameWorld): HTMLElement {
  if (total < 0) total = SPECIES_IDS.reduce((n, id) => n + HERD_KINDS.filter((k) => herdMask(id) & herdBit(k)).length, 0)
  const line = el('div', 'tb-small tb-muted', t('ui.herd.count', { n: world.album.sceneCount, max: total }))
  tip(line, t('ui.herd.hint'))
  return line
}
