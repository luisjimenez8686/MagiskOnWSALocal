import { JOURNEY } from '../config'
import type { EnemyAffix } from '../combat/Combat'
import type { SpeciesId } from '../speciesCatalog'

/**
 * El viaje de una expedición: cuánto camino hay entre estación y estación, cómo se anda y qué se ve venir a lo lejos.
 * Todo lo que hay en la isla (yacimientos, animal atrapado, guarida, parajes, cartel) está clavado en el suelo: solo
 * cambia de sitio en pantalla porque el equipo camina. Lógica pura.
 */

/** Marcha de `ground` px: el equipo echa a andar, el encuadre lo sigue, coge el paso y afloja al llegar (s). */
export function marchSeconds(ground: number): number {
  const { pace, ramp, lead } = JOURNEY
  if (ground <= 0) return lead
  // Un tramo corto no llega a coger el paso: acelera la mitad y frena la otra mitad.
  return lead + (ground >= pace * ramp ? ramp + ground / pace : 2 * Math.sqrt((ground * ramp) / pace))
}

/** Fracción (0–1) del camino que ha pasado a los `t` s de una marcha de `total` s. */
export function marchAt(t: number, total: number): number {
  const span = total - JOURNEY.lead
  const s = t - JOURNEY.lead
  if (s <= 0) return t >= total ? 1 : 0
  if (s >= span) return 1
  const r = Math.min(JOURNEY.ramp, span / 2)
  const v = 1 / (span - r)
  if (s < r) return (v * s * s) / (2 * r)
  if (s > span - r) return 1 - (v * (span - s) * (span - s)) / (2 * r)
  return v * (s - r / 2)
}

/** Camino (px) que queda después de la estación `stage` (1–6), sin contar lo que falte de la marcha en curso. */
export function trailAfter(stage: number): number {
  let px = 0
  for (let s = stage + 1; s <= JOURNEY.march.length; s++) px += (JOURNEY.march[s - 1] ?? 0) + (JOURNEY.roams[s - 1] ? JOURNEY.herd.ground : 0)
  return px
}

/** Camino entero de una expedición (px), desde la guarida anterior hasta la siguiente. */
export const TRAIL_LENGTH = JOURNEY.explore.ground + trailAfter(0)

/** Lo que espera en la estación siguiente: se ve venir de lejos y no se mueve del sitio. */
export interface AheadStation {
  on: boolean
  /** Estación a la que pertenece (1–6). */
  stage: number
  /** Yacimientos (o uno colosal); si no, un animal atrapado. */
  site: boolean
  boss: boolean
  /** Dónde está el primero (px de la pantalla) y su opacidad (solo sube si no cabía fuera de la vista). */
  x: number
  fade: number
  n: number
  readonly species: SpeciesId[]
  readonly elite: boolean[]
  readonly affix: EnemyAffix[]
}

export function newAhead(): AheadStation {
  return {
    on: false, stage: 0, site: false, boss: false, x: 0, fade: 0, n: 0,
    species: ['triceratops', 'triceratops', 'triceratops', 'triceratops'], elite: [false, false, false, false], affix: ['none', 'none', 'none', 'none'],
  }
}
