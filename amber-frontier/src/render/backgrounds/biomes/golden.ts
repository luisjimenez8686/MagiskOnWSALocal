import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { dawnRedwood, leafCarpet, leafPile } from '../../art/floraAutumn'
import { broadleaf, fernBush, mushroom } from '../../art/flora'
import { ginkgo } from '../../art/floraTrees'
import { ground, mass, rock, spread, tuft, water } from '../../art/nature'
import { ramp, rgb, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { meadow, MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'
import { goldenCritters } from '../critters'
import { nightBlooms } from '../nightGlow'
import { woods } from './valley'

export const GINKGO = ramp('#f2c23a', 0.95, '#9a4c24', '#fff8c0')
export const COPPER = ramp('#e08434', 1, '#6a2430', '#ffe6a0')
export const CRIMSON = ramp('#c8402e', 1, '#4a1430', '#ffc48a')
export const RUSSET = ramp('#b05a2e', 1, '#36162c', '#ffc07a')
/** Verde de los pocos árboles que no cambian de hoja: hace que el oro destaque. */
export const PINE = ramp('#4f7a56', 1, '#142a3a', '#d8e8a0')
export const BARK = ramp('#7a5a4a', 1, '#22142c')
export const PALE_BARK = ramp('#8f8684', 1, '#2a2438')
export const TURF = ramp('#b8a042', 1, '#4a3428', '#fff2a8')
export const STRAW = ramp('#dcb45a', 0.95, '#7a4a30', '#fff6c8')
export const STONE = ramp('#8f8a92', 1, '#2a2840')
export const SOIL = ramp('#74503c', 1, '#1e1226')
export const MERE = ramp('#6fa6bc', 0.9, '#2c5478', '#fff8e0')
export const LEAVES = [GINKGO, COPPER, GINKGO, CRIMSON] as const

export const knoll = (x: number): number => 97 + wave(x, [5, 2, 2], [3, 5, 0])

/** Suelo del bioma en corte, con su alfombra de hojas: lo comparten la lámina y el paisaje por semilla. */
export function goldenSoil(p: Painter): void {
  ground(p, (x) => 121 + wave(x, [0.8, 5, 1]), GAME_HEIGHT, SOIL, { turf: TURF, blades: 5, turfH: 5, stones: ramp('#a09890'), stoneAmount: 0.05, path: { y: 5, h: 6, r: ramp('#a8805a', 0.9) }, seed: 29 })
  for (const x of [60, 180, 300, 420]) leafCarpet(p, x, 190, 121, 15, 70, LEAVES, x)
}

export const GOLDEN: Recipe = {
  seed: 311,
  sky: {
    dawn: [[0, '#8a9ed8'], [0.45, '#e8bcb8'], [1, '#ffe2ae']],
    day: [[0, '#5f9fd8'], [0.5, '#b4d6ea'], [1, '#fdf0d0']],
    dusk: [[0, '#4a3272'], [0.4, '#b4546c'], [0.72, '#f08e4c'], [1, '#ffd486']],
    night: [[0, '#0b0d28'], [0.5, '#2a2650'], [1, '#6a4c5c']],
  },
  clouds: 'thin',
  stars: 70,
  far: [
    {
      haze: 0.58,
      paint(p) {
        mass(p, 0, W, (x) => 70 + wave(x, [9, 2, 1], [6, 5, 0]) - Math.abs(p.noise(x, 0, 30, 3) - 0.5) * 14, GROUND_Y, ramp('#7f8ab0', 1, '#2c2f66'), { facet: 12, cap: ramp('#f4f0f0', 0.8, '#8a8ec0'), capTo: 8, relief: 22, gully: 0.4, seed: 4 })
      },
    },
    {
      haze: 0.26,
      paint(p) {
        mass(p, 0, W, knoll, GROUND_Y, TURF, { relief: 20, seed: 8 })
        p.life.push(motion('mist', 20, 104, 180, 9, '#fff4dc', { s: 3 }), motion('mist', 260, 100, 190, 10, '#fff4dc', { s: 7 }))
      },
    },
    { haze: 0.26, move: windy(0.8, 2), paint: (p, e) => woods(p, (x) => knoll(x) + 2, 8, 1, [GINKGO, COPPER, RUSSET, GINKGO, CRIMSON], e.r, 1.5) },
  ],
  mid: [
    {
      haze: 0.05,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [2.5, 3, 0], [1, 8, 1]), GAME_HEIGHT, TURF, { relief: 12, seed: 14 })
        water(p, 210, 276, 114, GROUND_Y, MERE, 5, { glint: rgb('#fff2c0') })
        p.life.push(motion('glint', 212, 115, 62, 7, '#fff6d0', { s: 6 }), motion('glint', 212, 115, 62, 7, '#fff6d0', { s: 2 }))
        rock(p, 204, MID_BASE + 3, 12, 11, STONE, 4, { cap: TURF })
        rock(p, 282, MID_BASE + 3, 10, 9, STONE, 8, { cap: TURF })
      },
    },
    {
      haze: 0.05,
      move: windy(2),
      paint(p) {
        ginkgo(p, 74, MID_BASE + 1, 86, 74, GINKGO, PALE_BARK, 5, { fallen: true })
        dawnRedwood(p, 162, MID_BASE + 1, 102, 44, RUSSET, BARK, 3)
        dawnRedwood(p, 336, MID_BASE + 1, 88, 40, COPPER, BARK, 8)
      },
      glow(p, e) {
        if (e.night) nightBlooms(p, [[74, 58, 30, 18, 10]])
      },
    },
    {
      haze: 0.05,
      move: windy(2.1, 2.1),
      paint(p) {
        broadleaf(p, 412, MID_BASE + 1, 66, 62, CRIMSON, BARK, 5, { dots: COPPER, dotAmount: 0.3 })
        broadleaf(p, 18, MID_BASE + 1, 54, 52, COPPER, BARK, 12, { dots: GINKGO, dotAmount: 0.3 })
      },
    },
    {
      haze: 0.05,
      move: windy(1.6, 3.8),
      paint(p) {
        for (const x of [44, 118, 196, 304, 372, 452]) fernBush(p, x, MID_BASE + 3, 11, x % 3 ? STRAW : COPPER, x)
        for (const [x, h] of [[134, 11], [140, 8], [390, 12]] as const) mushroom(p, x, MID_BASE + 3, h, h, CRIMSON, STONE, x, STONE)
      },
    },
  ],
  critters: goldenCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        goldenSoil(p)
        for (const x of [96, 344]) leafPile(p, x, 124, 30, 8, LEAVES, x)
      },
    },
    { haze: 0, move: windy(1.8, 0.8), paint: (p, e) => meadow(p, e.r, [TURF, STRAW], 26, 8) },
  ],
  near: [
    {
      haze: 0,
      move: windy(1.6, 2.5),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          fernBush(p, x, GAME_HEIGHT + 3, 14, RUSSET, Math.round(x))
          tuft(p, x + 26, GAME_HEIGHT + 1, 12, 7, STRAW, Math.round(x))
        }
      },
    },
  ],
}
