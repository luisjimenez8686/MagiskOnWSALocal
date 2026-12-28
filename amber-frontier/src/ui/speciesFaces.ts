import type { GameWorld } from '../game/GameWorld'
import { PLANTS, type PlantId } from '../game/paleoFlora'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { el, tip } from './dom'
import { dinoPortraitUrl, plantThumbUrl, portraitImg } from './portraits'

export interface FaceOptions {
  /** Texto al pasar el cursor; si falta, el nombre. */
  label?(id: SpeciesId): string
  /** Con borde claro. */
  mark?(id: SpeciesId): boolean
}

/** Rejilla de retratos que se pulsan; los de especies aún sin ver, desvaídos. */
export function speciesFaces(world: GameWorld, ids: readonly SpeciesId[], onPick: (id: SpeciesId) => void, o: FaceOptions = {}): HTMLElement {
  const grid = el('div', 'tb-grid tb-faces')
  for (const id of ids) {
    const b = el('button', 'tb-tile')
    b.type = 'button'
    b.dataset['interactive'] = ''
    if (!world.album.state.entries[id].seen) b.classList.add('faint')
    if (o.mark?.(id)) b.classList.add('near')
    const label = o.label?.(id) ?? SPECIES[id].name
    tip(b, label)
    b.setAttribute('aria-label', label)
    b.append(portraitImg(dinoPortraitUrl(id, false), 'tb-tile-img'))
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      onPick(id)
    })
    grid.append(b)
  }
  return grid
}

/** Miniatura de una planta con su nombre al pasar el cursor. */
export function plantFace(id: PlantId, known = true): HTMLImageElement {
  const img = portraitImg(plantThumbUrl(id), known ? 'tb-tile-img' : 'tb-tile-img unknown')
  tip(img, known ? `${t(`plant.${id}`)} (${PLANTS[id].sci})` : t('ui.plants.unknown'))
  return img
}
