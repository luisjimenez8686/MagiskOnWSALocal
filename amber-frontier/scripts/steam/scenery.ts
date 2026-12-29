import type { DayPhase } from '../../src/game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../src/game/world/biomes'
import { bakeSteps } from '../../src/render/backgrounds/biomeKit'
import { RECIPES } from '../../src/render/backgrounds/biomes'
import type { SceneTiles } from '../../src/render/backgrounds/bakeKit'
import { createCanvas, ctx2d } from '../../src/render/sprites/pixelArt'

/** (L5·91) Los paisajes del juego, planos de verdad y sin equipo delante, para usarlos de fondo en las imágenes de Steam. */
export const SCENE_W = 480
export const SCENE_H = 140
export const GROUND = 124

/** Termina de golpe un horneado por pasos. */
export function bakeAll<T>(g: Generator<void, T>): T {
  let s = g.next()
  while (!s.done) s = g.next()
  return s.value
}

const tiles = new Map<string, SceneTiles>()
export function tilesOf(biome: PlayableBiomeId, phase: DayPhase): SceneTiles {
  const key = `${biome}:${phase}`
  let t = tiles.get(key)
  if (!t) tiles.set(key, (t = bakeAll(bakeSteps(RECIPES[biome], phase))))
  return t
}

/** Un trozo de `w` px de paisaje desde la columna `x` (da la vuelta al llegar al borde). El plano de delante solo si se pide. */
export function scenery(biome: PlayableBiomeId, phase: DayPhase, x: number, w: number, near = false): HTMLCanvasElement {
  const c = createCanvas(w, SCENE_H)
  const g = ctx2d(c)
  const t = tilesOf(biome, phase)
  g.fillStyle = RECIPES[biome].sky[phase][0]?.[1] ?? '#000000'
  g.fillRect(0, 0, w, SCENE_H)
  for (const plane of near ? [t.far, t.mid, t.ground, t.near] : [t.far, t.mid, t.ground]) for (const s of plane) {
    for (let at = -(((x % SCENE_W) + SCENE_W) % SCENE_W); at < w; at += SCENE_W) g.drawImage(s.img, at, 0)
  }
  return c
}
