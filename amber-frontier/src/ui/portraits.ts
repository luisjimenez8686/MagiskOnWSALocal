import type { SpecialistState } from '../game/SpecialistSystem'
import type { SpecialistId } from '../game/SpecialistSystem'
import type { SpeciesId } from '../game/speciesCatalog'
import { shownGear, type Cosmetic } from '../game/progression/Wardrobe'
import { dinoPortrait } from '../render/sprites/HdDinosaurs'
import { specialistPortrait } from '../render/sprites/SpecialistPaperDoll'

/** Retratos para la Tableta como data URL (se hornean una vez; un <img> nuevo por pestaña es barato). */
const cache = new Map<string, string>()

function cached(key: string, make: () => HTMLCanvasElement): string {
  let url = cache.get(key)
  if (url === undefined) {
    url = make().toDataURL()
    if (cache.size > 128) cache.clear()
    cache.set(key, url)
  }
  return url
}

export function portraitImg(url: string, cls = 'tb-portrait'): HTMLImageElement {
  const img = document.createElement('img')
  img.className = cls
  img.src = url
  img.alt = ''
  img.draggable = false
  return img
}

export function specialistPortraitUrl(id: SpecialistId, m: SpecialistState, c: Cosmetic): string {
  const g = shownGear(m.gear, c)
  return cached(`s:${id}:${g.gear}:${g.outfit}:${g.gadget}:${c.palette}:${c.hideHat ? 1 : 0}`, () => specialistPortrait(id, { ...g, ...c }))
}

export function dinoPortraitUrl(id: SpeciesId, rare: boolean): string {
  return cached(`d:${id}:${rare ? 1 : 0}`, () => dinoPortrait(id, rare))
}
