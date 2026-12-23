import type { DayPhase } from '../../game/world/DayNightSystem'
import type { OuterBiomeId } from '../../game/world/biomes'
import type { SceneTiles } from './bakeKit'
import { bakeSteps } from './biomeKit'
import { RECIPES } from './biomes'

export { TILE_W, type SceneTiles } from './bakeKit'

/**
 * Escenarios procedurales de 4 planos (lejano, medio, suelo y primer plano) por lugar y fase del día.
 * Cada lugar tiene su receta en `biomes/`; se hornea una vez por combinación (tile de 480 px sin
 * costuras) y por frame solo se hace drawImage. Todo vive dentro de la franja de 140 px y el cielo se
 * desvanece a alfa 0 en sus 24 px superiores.
 */
export type Place = 'fern_valley' | 'amber_canyon' | 'tar_marsh' | 'frost_plateau' | 'coral_lagoon' | 'ash_peaks' | 'geothermal_rift' | 'park' | 'archipelago' | OuterBiomeId

/** Horneado por pasos: avanzar el generador uno a uno reparte el trabajo entre frames. */
export function sceneSteps(place: Place, phase: DayPhase, parkLevel = 1): Generator<void, SceneTiles> {
  return bakeSteps(RECIPES[place], phase, parkLevel)
}

export function bakeScene(place: Place, phase: DayPhase, parkLevel = 1): SceneTiles {
  const g = sceneSteps(place, phase, parkLevel)
  let r = g.next()
  while (!r.done) r = g.next()
  return r.value
}
