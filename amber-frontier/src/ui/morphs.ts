import { bits, COMMON_MORPH_MASK, REGION_IDS, regionName, SPECIAL_MORPHS, morphName, traitName, type TraitId } from '../game/sanctuary/Genome'
import { LAB, MORPHS } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { button, el, setDisabled, tip } from './dom'

/** (L4·60) Diario de Mutaciones: piezas que comparten el Laboratorio y el Álbum. */

/** Una muestra de color por morfo, en el orden del sello: llena si ya se vio, hueca si falta. */
export function morphPips(world: GameWorld, id: SpeciesId): HTMLDivElement {
  const row = el('div', 'tb-morphs')
  const mask = world.album.state.entries[id].morphs
  SPECIAL_MORPHS.forEach((m, i) => {
    const on = (mask & (1 << i)) !== 0
    const pip = el('span', on ? `tb-morph on ${m}` : 'tb-morph')
    tip(pip, on ? morphName(m) : t('ui.morphs.missing', { list: morphName(m) }))
    row.append(pip)
  })
  return row
}

/** «Falta: Albino, Plumaje Luminoso» o «Los 5 morfos descubiertos». */
export function morphsText(world: GameWorld, id: SpeciesId): string {
  const mask = world.album.state.entries[id].morphs
  const miss = SPECIAL_MORPHS.filter((_, i) => !(mask & (1 << i)))
  return miss.length === 0 ? t('ui.morphs.all', { n: SPECIAL_MORPHS.length }) : t('ui.morphs.missing', { list: miss.map(morphName).join(', ') })
}

/** ¿Le falta alguno de los que puede dar el Catalizador de Morfo? (el mítico va por el Supremo) */
export function commonPending(world: GameWorld, id: SpeciesId): boolean {
  return bits(world.album.state.entries[id].morphs & COMMON_MORPH_MASK) < bits(COMMON_MORPH_MASK)
}

/** Especies con morfos pendientes, de la que está más cerca de completarse a la que menos. */
export function morphsQueue(world: GameWorld, ids: readonly SpeciesId[]): SpeciesId[] {
  return ids.filter((id) => world.album.morphsPending(id)).sort((a, b) => world.album.morphCount(b) - world.album.morphCount(a))
}

/** Botón «Huevo catalizado» y su refresco. */
export function catalystEggButton(world: GameWorld, id: SpeciesId): { root: HTMLButtonElement; update: () => void } {
  const b = button(t('ui.morphs.egg'), () => world.catalystEgg(id), 'egg')
  tip(b, t('ui.morphs.eggHint', { a: LAB.catalystAmber, f: LAB.catalystFossils, n: LAB.catalystMult }))
  return { root: b, update: () => setDisabled(b, !world.park.enclosure(id) || !world.incubator.canPrepare(id) || !world.canCatalyst) }
}

/** (L4·52) Adaptaciones regionales vistas en esa especie, o null si ninguna. */
export function regionsText(world: GameWorld, id: SpeciesId): string | null {
  const mask = world.album.state.entries[id].regions
  const got = REGION_IDS.filter((_, i) => mask & (1 << i))
  return got.length === 0 ? null : t('ui.regions.line', { list: `${got.map(regionName).join(', ')} (+${Math.round(MORPHS.regionAppeal * 100)} %)` })
}

/** (L4·53) Nombres de una combinación guardada. */
export const traitList = (traits: readonly TraitId[]): string => traits.map(traitName).join(' · ')
