import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { hash } from '../../sprites/dino/Raster'
import { anemone, brainCoral, branchCoral, fanCoral, kelp, tubes } from '../../art/flora'
import { ground, mass, rock, spread } from '../../art/nature'
import { bayer, clamp, ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { breath, MID_BASE, tide, W, wave, type Env, type Recipe } from '../biomeKit'
import { lagoonCritters } from '../critters'

export const REEF = ramp('#6f8f94', 1, '#123a5e', '#e8fff2')
export const ALGAE = ramp('#7f9c4a')
export const KELP = ramp('#7d9a35', 1, '#173f3a', '#f2ffb0')
export const PINK = ramp('#ec5f8f', 1, '#4a1450', '#ffe3ea')
export const ORANGE = ramp('#f08a3a', 1, '#6a1f3a', '#fff0c0')
export const PURPLE = ramp('#9a62d6', 1, '#2a1660', '#f3ddff')
export const YELLOW = ramp('#eac648', 1, '#7a4a20', '#fffbd8')
export const TEAL = ramp('#3fc3ae', 1, '#0c4a5c', '#e6fff4')
export const WHITE = ramp('#f4ece4', 0.8, '#7a86b0')
export const SAND = ramp('#dfcb98', 0.9, '#4f6f8a')

/** Rayos de sol que bajan en diagonal desde la superficie. */
function shafts(p: Painter, e: Env, a: number): void {
  const c = rgb(e.phase === 'dusk' ? '#ffd9a0' : e.night ? '#8fb4ff' : '#eafff4')
  for (let i = 0; i < 7; i++) {
    const x0 = 20 + i * 69 + hash(i, 3) * 30
    const w = 7 + hash(i, 5) * 13
    for (let y = 26; y < GROUND_Y; y++) {
      const t = (y - 26) / 98
      const cx = x0 + t * 34
      const hw = (w * (1 + t * 0.9)) / 2
      for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
        const d = 1 - Math.abs(x - cx) / hw
        p.put(x, y, c, a * (1 - t * 0.8) * (d > 0.35 + bayer(x, y) * 0.4 ? 1 : 0.45))
      }
    }
  }
}

export const ridge = (x: number): number => 94 + wave(x, [6, 3, 2], [3, 8, 0])
/** Arrecife lejano: lo blando (abanicos y tubos) se mece; lo duro, no. */
function reef(p: Painter, e: Env, soft: boolean): void {
  for (const x of spread(W, 13, e.r)) {
    const k = Math.floor(e.r() * 4)
    if (soft !== (k === 1 || k === 3)) continue
    if (k === 0) branchCoral(p, x, ridge(x) + 3, 17, ORANGE, WHITE, Math.round(x))
    else if (k === 1) fanCoral(p, x, ridge(x) + 3, 10, PURPLE, Math.round(x))
    else if (k === 2) brainCoral(p, x, ridge(x) + 5, 10, 8, YELLOW, Math.round(x))
    else tubes(p, x, ridge(x) + 4, 14, PINK, Math.round(x))
  }
}

const sand = (x: number): number => 121 + wave(x, [1, 3, 0], [0.6, 8, 1])

/** Fondo de arena con sus ondas, sin nada encima. */
export function lagoonSoil(p: Painter): void {
  ground(p, sand, GAME_HEIGHT, SAND, { stones: ramp('#a8a49a', 0.9, '#2f4f6e'), stoneAmount: 0.04, seed: 21 })
  for (let x = 0; x < W; x++) for (let y = Math.round(sand(x)); y < GAME_HEIGHT; y++) {
    const v = Math.sin((y - sand(x)) * 1.25 + wave(x, [2.2, 6, 0], [1.4, 13, 1]))
    if (v > 0.72) p.put(x, y, SAND[5])
    else if (v < -0.82) p.put(x, y, SAND[2])
  }
}

export const LAGOON: Recipe = {
  seed: 53,
  sky: {
    dawn: [[0, '#8fd8ea'], [0.3, '#5fb8cc'], [0.75, '#2f7f9e'], [1, '#2a6f8c']],
    day: [[0, '#8ff0e0'], [0.3, '#4fcdd0'], [0.75, '#1f8fae'], [1, '#1c7a9a']],
    dusk: [[0, '#e7a5c0'], [0.3, '#9a78c4'], [0.75, '#3f5f9c'], [1, '#2c5a8a']],
    night: [[0, '#234a94'], [0.4, '#142f66'], [1, '#0c2748']],
  },
  clouds: 'none',
  grade: 0.55,
  air: [
    ...[0, 1].map((n) => ({
      haze: 0,
      move: breath(5 - n * 9, n * 2.6),
      // Superficie vista desde abajo: dos redes de luz que se cruzan.
      paint(p: Painter, e: Env): void {
        const hi = rgb(e.night ? '#9fc0ff' : e.phase === 'dusk' ? '#ffe6c8' : '#f4fffb')
        for (let y = 22; y < 40; y++) for (let x = 0; x < W; x++) {
          const v = Math.abs(p.noise(x, y * 3.2 + wave(x, [3, 5, n]), 15, 4 + n * 7) - 0.5) + Math.abs(p.noise(x, y * 3, 9, 9 + n * 5) - 0.5) * 0.6
          const a = clamp(1 - (y - 24) / 16, 0, 1)
          if (v < 0.13 * a + 0.03) p.put(x, y, hi, a * (v < 0.06 ? 0.8 : 0.36))
        }
      },
    })),
    { haze: 0, move: breath(7, 1), paint: (p, e) => shafts(p, e, e.night ? 0.12 : 0.24) },
  ],
  far: [
    {
      haze: 0.72,
      paint(p) {
        mass(p, 0, W, (x) => 74 + wave(x, [11, 2, 1], [6, 5, 0], [3, 11, 2]), GROUND_Y, REEF, { facet: 13, relief: 24, seed: 4 })
        p.life.push(motion('fish', 20, 44, 260, 14, '#d8ecd0', { c2: '#ffffff', s: 5 }))
      },
    },
    {
      haze: 0.72,
      move: { ...tide(2.4, 0.8), root: 96 },
      paint(p) {
        for (const x of [120, 134, 356, 372]) kelp(p, x, 96, 44, KELP, x)
      },
    },
    {
      haze: 0.46,
      paint(p, e) {
        mass(p, 0, W, ridge, GROUND_Y, REEF, { facet: 10, moss: ALGAE, relief: 18, seed: 9 })
        reef(p, e, false)
        p.life.push(motion('fish', 60, 56, 300, 18, '#f0c040', { c2: '#fff4c0', s: 3 }))
        p.life.push(motion('fish', 200, 72, 270, 14, '#ec7890', { c2: '#ffe0e4', s: 6 }))
      },
    },
    { haze: 0.46, move: tide(1.1, 2), paint: (p, e) => reef(p, e, true) },
  ],
  mid: [
    ...[0, 1].map((n) => ({
      haze: 0.12,
      move: tide(5 - n, n * 2.1),
      paint(p: Painter): void {
        for (const [x, h] of [[22, 76], [32, 90], [43, 66], [250, 82], [261, 94], [272, 70], [402, 74], [412, 88]] as const) if ((h % 4 === 0 ? 1 : 0) === n) kelp(p, x, MID_BASE + 3, h, KELP, x)
        for (const x of n ? [36] : [262, 407]) p.life.push(motion('bubbles', x, 116, 14, 84, '#ecfff8', { s: x % 11 }))
      },
    })),
    {
      haze: 0.12,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [3, 3, 1], [1.5, 8, 0]), GAME_HEIGHT, SAND, { relief: 14, seed: 12 })
        rock(p, 92, MID_BASE + 4, 33, 40, REEF, 6, { cap: ALGAE, facet: 9 })
        branchCoral(p, 80, 92, 24, ORANGE, WHITE, 4)
        brainCoral(p, 128, MID_BASE + 3, 17, 15, YELLOW, 5)
        tubes(p, 66, MID_BASE + 2, 24, PINK, 3, 4)
        branchCoral(p, 182, MID_BASE + 3, 36, PINK, WHITE, 9)
        tubes(p, 236, MID_BASE + 3, 19, YELLOW, 8, 3)
        rock(p, 320, MID_BASE + 4, 38, 47, REEF, 15, { cap: ALGAE, facet: 10 })
        brainCoral(p, 304, 92, 14, 11, PINK, 14)
        branchCoral(p, 350, 102, 25, PURPLE, WHITE, 19)
        tubes(p, 372, MID_BASE + 3, 28, PURPLE, 12, 5)
        brainCoral(p, 438, MID_BASE + 3, 20, 16, TEAL, 21)
        branchCoral(p, 464, MID_BASE + 3, 30, ORANGE, WHITE, 24)
        for (const x of [88, 318, 440]) p.life.push(motion('bubbles', x, 112, 10, 76, '#ecfff8', { s: x % 9 }))
      },
      glow(p, e) {
        if (e.night) for (const [x, y, c] of [[66, 102, '#ff7ab8'], [372, 98, '#b98aff'], [464, 98, '#ffa060']] as const) {
          p.glow(x, y, 16, 14, rgb(c), 0.28)
          p.life.push(motion('glow', x, y, 40, 34, c, { s: x % 7 }))
        }
      },
    },
    {
      haze: 0.12,
      move: tide(1.8, 3.4),
      paint(p) {
        fanCoral(p, 104, 98, 15, PURPLE, 7)
        fanCoral(p, 212, MID_BASE + 3, 21, ORANGE, 12)
        fanCoral(p, 330, 86, 17, YELLOW, 17)
        anemone(p, 150, MID_BASE + 3, 12, TEAL, PINK, 4)
        anemone(p, 284, MID_BASE + 3, 11, ORANGE, YELLOW, 8)
        for (const x of [12, 168, 196, 388]) anemone(p, x, MID_BASE + 3, 8, x % 3 ? PINK : TEAL, WHITE, x)
        p.life.push(motion('fish', 40, 66, 400, 22, '#f08a3a', { c2: '#fff0dc', s: 7 }))
      },
      glow(p, e) {
        if (e.night) for (const [x, y, c] of [[150, 112, '#5dffd8'], [212, 104, '#ffb060'], [330, 74, '#ffe070']] as const) {
          p.glow(x, y, 16, 14, rgb(c), 0.28)
          p.life.push(motion('glow', x, y, 40, 34, c, { s: x % 7 }))
        }
      },
    },
  ],
  critters: lagoonCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        lagoonSoil(p)
        for (const [x, y] of [[70, 130], [196, 134], [308, 129], [424, 133]] as const) star(p, x, y, x % 4 ? ORANGE : PINK)
        for (const [x, y] of [[118, 134], [250, 130], [366, 135]] as const) shell(p, x, y)
      },
    },
    ...[0, 1].map((n) => ({
      haze: 0,
      move: breath(6 - n * 11, n * 2.9),
      // Cáusticas: dos redes de luz que se deslizan en sentidos opuestos.
      paint(p: Painter): void {
        for (let x = 0; x < W; x++) for (let y = Math.round(sand(x)) + 1; y < GAME_HEIGHT; y++) {
          const c = Math.abs(p.noise(x, y * 2.2, 13, 31 + n * 6) - 0.5) + Math.abs(p.noise(x, y * 2.2, 8, 35 + n * 6) - 0.5) * 0.6
          if (c < 0.06) p.put(x, y, rgb('#f6fff0'), c < 0.03 ? 0.6 : 0.36)
        }
      },
    })),
    {
      haze: 0,
      move: tide(2.4, 1.3),
      paint(p) {
        for (const x of [28, 160, 282, 392, 460]) for (let k = 0; k < 5; k++) for (let j = 0; j < 7 + (k * 3) % 5; j++) p.put(x + k * 2 + Math.sin(j * 0.5 + k) * 1.4, 122 - j, tone(ALGAE, -0.4 + j * 0.13))
      },
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          branchCoral(p, x, GAME_HEIGHT + 2, 15, PINK, PINK, Math.round(x))
          brainCoral(p, x + 17, GAME_HEIGHT + 1, 9, 8, PURPLE, Math.round(x))
        }
      },
    },
    {
      haze: 0,
      move: tide(2.6, 0.4),
      paint(p, e) {
        for (const x of spread(W, 7, e.r)) for (let k = 0; k < 5; k++) for (let j = 0; j < 9 + ((k * 5 + Math.round(x)) % 7); j++) p.put(x + 34 + k * 3, GAME_HEIGHT - j, tone(ALGAE, -0.5 + j * 0.11))
      },
    },
  ],
}

export function star(p: Painter, x: number, y: number, r: typeof PINK): void {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5
    for (let k = 0; k <= 4; k++) p.put(x + Math.cos(a) * k, y + Math.sin(a) * k * 0.7, tone(r, 0.5 - k * 0.12 - Math.sin(a) * 0.3))
  }
}

export function shell(p: Painter, x: number, y: number): void {
  for (let j = 0; j < 4; j++) for (let i = -3 + (j >> 1); i <= 3 - (j >> 1); i++) p.put(x + i, y - j, tone(WHITE, (i & 1 ? -0.4 : 0.5) + j * 0.1))
}
