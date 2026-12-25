import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { broadleaf, cycad, fernBush, treeFern } from '../../art/flora'
import { waterfall } from '../../art/geo'
import { motion } from '../../Motion'
import { clump, ground, mass, rock, spread, tuft } from '../../art/nature'
import { ramp, tone, type Painter, type Rand, type Ramp } from '../../art/Painter'
import { meadow, MID_BASE, SKY, W, wave, windy, type Recipe } from '../biomeKit'
import { valleyCritters } from '../critters'

/** Paletas verdes compartidas por el Valle y el Parque. */
export const LEAF = ramp('#4f8f34')
export const LEAF_WARM = ramp('#7ba53a')
export const LEAF_DEEP = ramp('#2f7044')
export const FERN = ramp('#5a9c3a')
export const BARK = ramp('#7a5638')
export const BARK_RED = ramp('#8a4f34')
export const STONE = ramp('#8f8d86')
export const MOSS = ramp('#6d9a3e')
export const FALL: Ramp = ramp('#8fd0e4', 0.9, '#2a6a94', '#ffffff')

/** Bosque lejano: hileras de copas que se solapan sobre el perfil `y(x)`. */
export function woods(p: Painter, y: (x: number) => number, size: number, rows: number, ramps: readonly Ramp[], r: Rand, step = 0.75): void {
  for (let j = 0; j < rows; j++) for (const x of spread(W, Math.round(W / (size * step * 1.6)), r, 0.9)) {
    const s = size * (0.75 + r() * 0.5)
    const c = ramps[Math.floor(r() * ramps.length)]
    if (c) clump(p, x, y(x) + j * size * 0.62 - s * 0.35, s, s * 0.82, c, Math.round(x) + j * 31, { leaf: Math.max(2.4, size * 0.3), ragged: 0.4, end: { ink: 0.3, shadow: 0.2 } })
  }
}

const hill = (x: number): number => 92 + wave(x, [6, 3, 1], [3, 7, 0])

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const valleySoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [0.8, 5, 0]), GAME_HEIGHT, ramp('#7d5636'), { turf: ramp('#6fa63c'), blades: 6, turfH: 5, stones: ramp('#a59a8a'), stoneAmount: 0.06, path: { y: 5, h: 6, r: ramp('#b08a5e') }, seed: 5 })

export const VALLEY: Recipe = {
  seed: 11,
  sky: SKY,
  stars: 60,
  far: [
    {
      haze: 0.5,
      paint(p) {
        const top = (x: number): number => 58 + wave(x, [11, 2, 0.6], [7, 5, 2], [3, 11, 1]) - p.noise(x, 0, 24, 5) * 10
        mass(p, 0, W, top, GROUND_Y, ramp('#8d9aa6', 0.95, '#3a4a78'), { facet: 12, moss: ramp('#6f9a68', 0.8), relief: 26, gully: 0.35, seed: 3 })
        for (const x of [96, 318]) waterfall(p, x, top(x) + 7, 104, 5, FALL, x)
      },
    },
    {
      haze: 0.24,
      paint: (p) => mass(p, 0, W, (x) => hill(x) + 3, GROUND_Y, ramp('#4f8444', 0.9), { relief: 22, seed: 8 }),
    },
    { haze: 0.24, move: windy(1, 1.4), paint: (p, e) => woods(p, hill, 8, 4, [ramp('#4c8a44'), ramp('#5f9a48'), ramp('#3d7a4a'), ramp('#79a648')], e.r) },
  ],
  mid: [
    {
      haze: 0.07,
      paint(p) {
        mass(p, 0, W, (x) => 112 + wave(x, [3, 3, 2], [1.5, 8, 0]), GAME_HEIGHT, ramp('#5b8f3c'), { relief: 12, seed: 14 })
        rock(p, 384, MID_BASE + 2, 27, 40, STONE, 21, { cap: MOSS, facet: 9 })
        rock(p, 412, MID_BASE + 2, 20, 27, STONE, 24, { cap: MOSS, facet: 8 })
        waterfall(p, 397, 88, 119, 6, FALL, 5)
        p.life.push(motion('mist', 372, 110, 52, 8, '#f2fbff', { s: 4 }))
        rock(p, 165, MID_BASE + 2, 14, 15, STONE, 31, { cap: MOSS })
      },
    },
    {
      haze: 0.07,
      move: windy(2.4),
      paint(p) {
        broadleaf(p, 44, MID_BASE, 82, 62, LEAF, BARK, 4)
        broadleaf(p, 212, MID_BASE, 72, 56, LEAF_WARM, BARK, 9)
        broadleaf(p, 345, MID_BASE, 60, 46, LEAF_DEEP, BARK, 15)
        cycad(p, 262, MID_BASE + 1, 34, ramp('#4f9a58'), ramp('#8a6a44'), 6)
      },
    },
    {
      haze: 0.07,
      move: windy(3.2, 1.9),
      paint(p) {
        treeFern(p, 108, MID_BASE, 62, FERN, BARK_RED, 3)
        treeFern(p, 128, MID_BASE + 1, 44, ramp('#6fae3e'), BARK_RED, 8)
        treeFern(p, 300, MID_BASE, 70, FERN, BARK_RED, 12)
        treeFern(p, 446, MID_BASE + 1, 56, ramp('#6fae3e'), BARK_RED, 17)
      },
    },
    {
      haze: 0.07,
      move: windy(1.8, 3.6),
      paint(p) {
        for (const [x, s] of [[78, 17], [150, 14], [186, 15], [240, 13], [284, 15], [326, 14], [366, 16], [424, 17], [470, 15]] as const) fernBush(p, x, MID_BASE + 2, s, x % 4 ? FERN : ramp('#7fb84a'), x)
        for (const [x, rx] of [[20, 13], [92, 11], [196, 12], [312, 12], [460, 12]] as const) clump(p, x, MID_BASE - 3, rx, 8, LEAF, x, { flat: true, dots: ramp('#e879a8'), dotAmount: 0.07 })
      },
    },
  ],
  critters: valleyCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        valleySoil(p)
        ammonite(p, 118, 135, 4)
        ammonite(p, 371, 136, 3)
      },
    },
    {
      haze: 0,
      move: windy(1.7, 0.7),
      paint(p, e) {
        meadow(p, e.r, [ramp('#6fa63c'), ramp('#8dbb4c')], 34, 8)
        for (const x of [38, 176, 300, 432]) for (let k = 0; k < 3; k++) flower(p, x + k * 5, 121 - (k % 2) * 2, x % 3 === 0 ? ramp('#f4c23c') : x % 3 === 1 ? ramp('#f083ac') : ramp('#f2f4ff', 0.6))
      },
    },
  ],
  near: [
    {
      haze: 0,
      move: windy(2, 2.4),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          fernBush(p, x, GAME_HEIGHT + 3, 15, ramp('#3f7a34'), Math.round(x))
          tuft(p, x + 20, GAME_HEIGHT + 1, 10, 7, ramp('#4f8a34'), Math.round(x))
        }
      },
    },
  ],
}

/** Ammonites enterrado en el corte del suelo. */
export function ammonite(p: Painter, x: number, y: number, s: number): void {
  const r = ramp('#d6c3a0')
  for (let j = -s; j <= s; j++) for (let i = -s; i <= s; i++) {
    const d = Math.hypot(i, j)
    if (d > s) continue
    const a = Math.atan2(j, i) / (Math.PI * 2)
    const ring = (((d / s) * 2.2 - a) % 1 + 1) % 1
    p.put(x + i, y + j, tone(r, ring < 0.25 ? -0.9 : 0.3 - (i + j) / (s * 3)))
  }
}

export function flower(p: Painter, x: number, y: number, r: Ramp): void {
  p.put(x, y + 1, [58, 110, 44])
  p.put(x, y + 2, [58, 110, 44])
  p.put(x - 1, y, r[4])
  p.put(x + 1, y, r[3])
  p.put(x, y - 1, r[5])
  p.put(x, y, [250, 214, 80])
}
