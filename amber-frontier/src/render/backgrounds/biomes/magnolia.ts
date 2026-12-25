import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { hash } from '../../sprites/dino/Raster'
import { broadleaf, cycad, fernBush } from '../../art/flora'
import { clump, ground, mass, rock, spread, tuft, water } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { meadow, MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'
import { magnoliaCritters } from '../critters'
import { nightBlooms } from '../nightGlow'
import { flower, woods } from './valley'

export const PINK = ramp('#f0a3c0', 0.95, '#7a3a86', '#ffffff')
export const ROSE = ramp('#e27aa8', 1, '#5f2a78', '#fff0f6')
export const CREAM = ramp('#f6e3dc', 0.8, '#a06a9a', '#ffffff')
export const LEAF = ramp('#5f9a4a')
export const GRASS = ramp('#79ac48')
export const BARK = ramp('#7b6470', 1, '#1f1a38')
export const RIVER = ramp('#5fb4d4', 0.9, '#205a90', '#ffffff')

/** Flor de magnolia abierta: tépalos anchos alrededor de un centro dorado. */
const OPEN = ['..aba..', '.abbba.', 'abcdcba', 'bbdedbb', '.cbdbc.', '..cbc..'] as const
const BUD = ['..a..', '.abb.', 'aabbc', 'abbcc', '.bcc.'] as const
export function bloom(p: Painter, x: number, y: number, s: number, r = PINK): void {
  const map: readonly string[] = s > 3.6 ? OPEN : BUD
  p.begin()
  for (let j = 0; j < map.length; j++) {
    const row = map[j] ?? ''
    for (let i = 0; i < row.length; i++) {
      const c = row[i]
      if (c === '.') continue
      p.put(x - (row.length >> 1) + i, y - map.length + j + 1, c === 'a' ? r[6] : c === 'b' ? r[4] : c === 'c' ? r[3] : c === 'd' ? r[2] : [250, 206, 90])
    }
  }
  p.end({ ink: 0.4, shadow: 0.15 })
}

export function magnolia(p: Painter, x: number, h: number, w: number, seed: number): void {
  broadleaf(p, x, MID_BASE + 1, h, w, seed % 2 ? PINK : ROSE, BARK, seed, { dots: seed % 2 ? CREAM : PINK, dotAmount: 0.3 })
  for (let i = 0; i < 9; i++) {
    const a = hash(i, seed) * Math.PI * 2
    const d = Math.sqrt(hash(i, seed + 1))
    bloom(p, x + Math.cos(a) * d * w * 0.42, MID_BASE - h * 0.68 + Math.sin(a) * d * h * 0.22, 3 + hash(i, seed + 2) * 1.4, i % 3 ? CREAM : PINK)
  }
}

export const knoll = (x: number): number => 96 + wave(x, [6, 2, 2], [3, 6, 0])

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const magnoliaSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [0.8, 5, 1]), GAME_HEIGHT, ramp('#80594a', 1, '#20142c'), { turf: GRASS, blades: 6, turfH: 5, stones: ramp('#b0a4a4'), stoneAmount: 0.05, path: { y: 5, h: 6, r: ramp('#c09a80') }, seed: 41 })

export const MAGNOLIA: Recipe = {
  seed: 227,
  sky: {
    dawn: [[0, '#93a6ea'], [0.45, '#e6c0e2'], [1, '#ffe8d4']],
    day: [[0, '#5aa2e8'], [0.5, '#a9d6f4'], [1, '#fbeef2']],
    dusk: [[0, '#4a3590'], [0.4, '#b05a9c'], [0.72, '#f29a90'], [1, '#ffd9a8']],
    night: [[0, '#0a0c2a'], [0.5, '#22225e'], [1, '#5a4a8a']],
  },
  stars: 70,
  far: [
    {
      haze: 0.55,
      paint(p) {
        mass(p, 0, W, (x) => 66 + wave(x, [10, 2, 1], [6, 5, 0]) - Math.abs(p.noise(x, 0, 26, 3) - 0.5) * 16, GROUND_Y, ramp('#8f96bc', 1, '#3a3a80'), { facet: 11, cap: ramp('#f4eef8', 0.8, '#8a8ac4'), capTo: 11, relief: 22, gully: 0.4, seed: 3 })
      },
    },
    {
      haze: 0.24,
      paint(p) {
        mass(p, 0, W, knoll, GROUND_Y, GRASS, { relief: 22, seed: 8 })
        // Franjas de flores en las lomas y río que serpentea.
        for (let x = 0; x < W; x++) for (let k = 3; k < 24; k++) {
          const v = Math.sin(k * 0.7 + wave(x, [2, 3, 0], [1.4, 5, 1]))
          if (v > 0.35 && hash(x, k, 3) > 0.42) p.put(x, knoll(x) + k, tone(k % 3 ? PINK : CREAM, (hash(x, k, 5) - 0.4) * 1.2))
        }
        for (let q = 0; q < 26; q++) {
          const cx = 240 + Math.sin(q * 0.3) * (10 + q * 1.7)
          const hw = 2 + q * 0.75
          for (let j = -hw; j <= hw; j++) p.put(cx + j, 98 + q, tone(RIVER, (p.noise(cx + j, q * 3, 7, 2) - 0.45) * 2 - (Math.abs(j) > hw - 1 ? 0.6 : 0)))
        }
        p.life.push(motion('glint', 222, 104, 48, 18, '#ffffff', { s: 4 }), motion('glint', 226, 112, 60, 10, '#ffffff', { s: 9 }))
      },
    },
    { haze: 0.24, move: windy(0.9, 2), paint: (p, e) => woods(p, (x) => knoll(x) + 2, 7, 1, [ROSE, PINK, LEAF, PINK], e.r, 1.5) },
  ],
  mid: [
    {
      haze: 0.04,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [2.5, 3, 0], [1, 8, 1]), GAME_HEIGHT, GRASS, { relief: 12, seed: 14 })
        water(p, 118, 158, 114, GROUND_Y, RIVER, 5, { glint: rgb('#ffffff') })
        p.life.push(motion('glint', 119, 115, 38, 7, '#ffffff', { s: 6 }), motion('glint', 119, 115, 38, 7, '#ffffff', { s: 2 }))
        rock(p, 112, MID_BASE + 3, 13, 12, ramp('#9a94a4'), 4, { cap: GRASS })
        rock(p, 162, MID_BASE + 3, 11, 10, ramp('#9a94a4'), 8, { cap: GRASS })
      },
    },
    {
      haze: 0.04,
      move: windy(2.4),
      paint(p) {
        magnolia(p, 70, 80, 82, 5)
        magnolia(p, 317, 90, 90, 11)
      },
      glow(p, e) {
        if (e.night) nightBlooms(p, [[70, 62, 38, 18, 13], [317, 56, 42, 20, 15]])
      },
    },
    {
      haze: 0.04,
      move: windy(2.2, 2.1),
      paint(p) {
        magnolia(p, 196, 58, 66, 8)
        magnolia(p, 440, 62, 70, 14)
        cycad(p, 256, MID_BASE + 2, 30, ramp('#4f9a62'), ramp('#8a6a50'), 6)
        cycad(p, 382, MID_BASE + 2, 26, ramp('#4f9a62'), ramp('#8a6a50'), 9)
      },
      glow(p, e) {
        if (e.night) nightBlooms(p, [[196, 76, 30, 14, 9], [440, 72, 31, 14, 9]])
      },
    },
    {
      haze: 0.04,
      move: windy(1.7, 3.8),
      paint(p) {
        for (const [x, rx] of [[18, 14], [226, 12], [282, 12], [362, 13], [402, 12], [470, 13]] as const) clump(p, x, MID_BASE - 3, rx, 9, LEAF, x, { flat: true, dots: x % 4 ? PINK : CREAM, dotAmount: 0.28 })
        for (const x of [42, 100, 176, 270, 344, 420, 456]) fernBush(p, x, MID_BASE + 3, 11, ramp('#6fae52'), x)
      },
    },
  ],
  critters: magnoliaCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        magnoliaSoil(p)
        for (let i = 0; i < 150; i++) {
          const x = hash(i, 5) * W
          const y = 121 + hash(i, 7) * 13
          p.rect(x, y, 2, 1, (i % 3 ? PINK : CREAM)[i % 2 ? 5 : 4])
        }
      },
    },
    {
      haze: 0,
      move: windy(1.8, 0.8),
      paint(p, e) {
        meadow(p, e.r, [GRASS, ramp('#96c25a')], 28, 8)
        for (const x of [26, 112, 204, 286, 372, 448]) for (let k = 0; k < 4; k++) flower(p, x + k * 5, 120 - (k % 2) * 3, k % 2 ? PINK : ramp('#f6d060'))
      },
    },
  ],
  near: [
    {
      haze: 0,
      move: windy(1.6, 2.5),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          clump(p, x, GAME_HEIGHT - 3, 14, 8, LEAF, Math.round(x), { flat: true })
          for (let k = 0; k < 3; k++) bloom(p, x - 8 + k * 8, GAME_HEIGHT - 6 - (k & 1) * 3, 4, k & 1 ? PINK : CREAM)
          tuft(p, x + 24, GAME_HEIGHT + 1, 10, 7, GRASS, Math.round(x))
        }
      },
    },
  ],
}
