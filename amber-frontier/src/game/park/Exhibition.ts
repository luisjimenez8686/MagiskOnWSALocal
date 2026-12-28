import { EXHIBITION } from '../config'
import { CLADE_IDS, type CladeId, cladeOf } from '../progression/Cladogram'
import { SKELETON_IDS, type SkeletonId } from '../sanctuary/Lab'
import type { SpeciesId } from '../speciesCatalog'
import { rota } from './Survey'

/**
 * (L5·44) Exposición Temática del Museo: cada semana (de lunes a domingo, hora local) una rama del Cladograma ocupa la
 * sala principal. Cada ocho semanas pasan todas, en un orden distinto y sin repetir dos seguidas. La semana la da el
 * calendario del juego, que nunca retrocede aunque se atrase el reloj. Lógica pura.
 */
export function exhibitionClade(week: number): CladeId {
  return rota(CLADE_IDS, week, EXHIBITION.salt)
}

/** Días que le quedan a la exposición, contando el de hoy (`weekday`: 0 = lunes). */
export const exhibitionDays = (weekday: number): number => 7 - weekday

/** ¿Forma parte esta especie de la exposición? */
export const exhibits = (clade: CladeId | null, id: SpeciesId): boolean => clade !== null && cladeOf(id) === clade

/** Esqueletos de la rama que está en la sala principal. */
export function featured(clade: CladeId | null, complete: (id: SkeletonId) => boolean): number {
  if (clade === null) return 0
  let n = 0
  for (const id of SKELETON_IDS) if (complete(id) && cladeOf(id) === clade) n++
  return n
}
