import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { Painter } from '../art/Painter'
import { benchOf, FAR_BASE, finish, MID_BASE, skySteps, stack, type Bench } from '../backgrounds/biomeKit'
import { fadeTop, type Sheet } from '../backgrounds/bakeKit'
import { RECIPES } from '../backgrounds/biomes'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { SCAPES } from './biomes'
import type { BakedLayer, Layer, PlaneId, Sprite, Stamp } from './scapeKit'

/** El paisaje de un bioma a una hora: su cielo y sus planos, con cada planta ya pintada y teñida. */
export interface BakedScape {
  readonly sky: readonly Sheet[]
  readonly layers: readonly BakedLayer[]
}

/** Pie de lo que crece en cada plano: de ahí para abajo, el viento no lo mueve. */
const FOOT: Readonly<Record<PlaneId, number>> = { far: FAR_BASE, hills: FAR_BASE, mid: MID_BASE + 1, ground: GROUND_Y, near: GAME_HEIGHT }
/** Variedades de cada planta si no dice otra cosa. */
const SORTS = 2

/** Hornea por pasos (una planta por paso), para repartir el trabajo entre fotogramas. */
export function* scapeSteps(biome: PlayableBiomeId, phase: DayPhase): Generator<void, BakedScape> {
  const recipe = RECIPES[biome]
  const bench = benchOf(recipe, phase)
  const sky = yield* skySteps(recipe, phase)
  const layers: BakedLayer[] = []
  for (const [i, layer] of SCAPES[biome].entries()) layers.push(yield* bakeLayer(layer, bench, i))
  return { sky, layers }
}

function* bakeLayer(layer: Layer, k: Bench, i: number): Generator<void, BakedLayer> {
  const root = FOOT[layer.plane]
  const o = { near: layer.plane === 'near', fade: layer.plane !== 'near' && layer.plane !== 'ground' }
  const base: Sheet[] = []
  yield* stack(k, base, layer.base ?? [], 40 + i, root, { ...o, ...(layer.critters ? { extra: layer.critters } : {}) })
  const tiers: (readonly Sprite[])[][] = []
  for (const [j, t] of layer.tiers.entries()) {
    const kinds: (readonly Sprite[])[] = []
    for (const [n, stamp] of t.of.entries()) {
      const sorts: Sprite[] = []
      for (let v = 0; v < (stamp.n ?? SORTS); v++) {
        const q = bakeStamp(stamp, layer, k, 1 + i * 401 + j * 97 + n * 23 + v * 7, root, o)
        if (q) sorts.push(q)
        yield
      }
      kinds.push(sorts)
    }
    tiers.push(kinds)
  }
  const over: Sheet[] = []
  yield* stack(k, over, layer.over ?? [], 60 + i, root, { ...o, raw: true })
  return { layer, base, tiers, over }
}

function bakeStamp(stamp: Stamp, layer: Layer, k: Bench, s: number, root: number, o: { near: boolean; fade: boolean }): Sprite | null {
  const w = Math.ceil(stamp.box ?? stamp.w * 1.5 + 30)
  const x = Math.round(w / 2)
  const e = k.env(s)
  const p = new Painter(w, GAME_HEIGHT)
  stamp.paint(p, x, s, e)
  finish(p, k, layer.haze, o, () => stamp.glow?.(p, x, s, e))
  p.carry(0, -x)
  const full = p.canvas()
  if (o.fade) fadeTop(full)
  const b = bounds(full)
  if (!b) return null
  const [x0, y0, x1, y1] = b
  const img = createCanvas(x1 - x0, y1 - y0)
  ctx2d(img).drawImage(full, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0)
  const m = stamp.move
  const r = m?.root ?? root
  const amp = m?.amp ?? 0
  let reach = Math.max(x - x0, x1 - x) + Math.ceil(amp * 1.4)
  for (const f of p.life) reach = Math.max(reach, Math.abs(f.x) + Math.abs(f.w))
  return { img, dx: x0 - x, top: y0, bottom: y1, move: m?.k ?? 'still', amp, s: m?.s ?? 0, root: r, tip: Math.abs(y0 - r) > Math.abs(y1 - r) ? y0 : y1, life: p.life, reach }
}

/** Rectángulo de lo pintado, o null si no hay nada. */
function bounds(c: HTMLCanvasElement): readonly [number, number, number, number] | null {
  const { width: w, height: h } = c
  const d = ctx2d(c).getImageData(0, 0, w, h).data
  let x0 = w
  let y0 = h
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ((d[(y * w + x) * 4 + 3] ?? 0) === 0) continue
    if (x < x0) x0 = x
    if (x >= x1) x1 = x + 1
    if (y < y0) y0 = y
    y1 = y + 1
  }
  return x1 > x0 ? [x0, y0, x1, y1] : null
}
