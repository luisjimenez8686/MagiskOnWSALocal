import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { fernBush, mangrove, snag } from '../../art/flora'
import { clump, ground, mass, spread, tuft, water } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { MID_BASE, W, wave, windy, type Env, type Recipe } from '../biomeKit'
import { marshCritters } from '../critters'
import { woods } from './valley'

export const LEAF = ramp('#5c7d3c')
export const LEAF2 = ramp('#44704a')
export const BARK = ramp('#6d5a48')
export const HANG = ramp('#9aa86a')
export const WATER = ramp('#5d8a78', 0.9, '#12312f', '#e6ffe0')
export const TAR = ramp('#2c2430', 0.9, '#08060c', '#c9b8d8')
export const REED = ramp('#8f9a4c')
export const HEAD = ramp('#6d4424')
export const LILY = ramp('#6fa04a')

/** Charco de brea: labio de barro, superficie espejeante y burbujas. */
export function tarPool(p: Painter, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  p.begin()
  p.area(cx - rx - 2, cy - ry - 1, cx + rx + 3, cy + ry + 2, (x, y) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (p.noise(x, y, 7, seed) - 0.5) * 0.25
    if (d > 1.12) return null
    if (d > 0.94) return tone(ramp('#5a4632'), y < cy ? -0.6 : 0.4)
    const s = p.noise(x * 0.5, y * 2.4, 8, seed + 2)
    return tone(TAR, s > 0.7 ? 0.8 : s > 0.6 ? 0.2 : -0.35 + (y - cy) / ry * 0.2)
  })
  p.end({ ink: 0, shadow: 0 })
  for (const [dx, s] of [[-0.45, 2], [0.2, 3], [0.6, 1.6]] as const) {
    const bx = cx + dx * rx
    p.area(bx - s, cy - s, bx + s + 1, cy + 1, (x, y) => {
      const d = Math.hypot((x - bx) / s, (y - cy) / s)
      return d > 1 ? null : tone(TAR, d > 0.72 ? 0.1 : x < bx && y < cy - s * 0.3 ? 1 : -0.3)
    })
  }
  for (const [dx, s] of [[-0.62, 3], [-0.18, 4], [0.42, 3]] as const) p.life.push(motion('boil', cx + dx * rx, cy + (s === 4 ? 1 : 0), s, s, '#c9b8d8', { c2: '#3a3042', s: seed + s + (dx > 0 ? 9 : 0) }))
}

export function lily(p: Painter, x: number, y: number, s: number, bloom: boolean): void {
  p.area(x - s, y - 1, x + s + 1, y + 2, (px, py) => (Math.hypot((px - x) / s, (py - y) / 1.4) > 1 || (px > x && py === y) ? null : tone(LILY, 0.4 - (px - x) / s * 0.5)))
  if (bloom) for (const [dx, dy] of [[0, -2], [-1, -1], [1, -1], [0, -1]] as const) p.put(x + dx, y + dy, dy === -2 ? [255, 246, 250] : [240, 170, 200])
}

/** Manglar del fondo: se pinta dos veces, una para el reflejo del agua y otra en la lámina que se mece. */
function grove(p: Painter, e: Env): void {
  for (const x of spread(W, 7, e.r)) mangrove(p, x, 111, 50 + e.r() * 16, 44, e.r() < 0.5 ? LEAF : LEAF2, BARK, HANG, Math.round(x))
}

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const marshSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [1, 4, 1]), GAME_HEIGHT, ramp('#5a4632'), { turf: ramp('#7b8f42'), blades: 6, turfH: 4, stones: ramp('#8a8070'), stoneAmount: 0.03, path: { y: 4, h: 6, r: ramp('#85694a') }, seed: 13 })

export const MARSH: Recipe = {
  seed: 61,
  sky: {
    dawn: [[0, '#8fb0a8'], [0.5, '#d6d8b8'], [1, '#fbe6c0']],
    day: [[0, '#6fae9e'], [0.5, '#a9d2ba'], [1, '#e8f1d2']],
    dusk: [[0, '#3f3a6e'], [0.45, '#9a5a6e'], [0.75, '#e0935e'], [1, '#f6cf8a']],
    night: [[0, '#061418'], [0.55, '#10302e'], [1, '#2a5a4c']],
  },
  clouds: 'thin',
  stars: 40,
  far: [
    { haze: 0.62, move: windy(0.9, 2.2), paint: (p, e) => woods(p, (x) => 74 + wave(x, [5, 3, 0], [3, 7, 1]), 11, 5, [ramp('#4f7c5c'), ramp('#5f8a5c')], e.r) },
    {
      haze: 0.36,
      paint(p, e) {
        grove(p, e)
        water(p, 0, W, 108, GROUND_Y, WATER, 7, { mirror: 0.55, glint: rgb('#e4ffe8'), calm: 0.8 })
        p.clear((_x, y) => y < 108)
        p.life.push(motion('glint', 0, 110, W, 9, '#e4ffe8', { s: 3 }))
      },
    },
    {
      haze: 0.36,
      move: windy(1.4, 0.6, 108),
      paint(p, e) {
        grove(p, e)
        p.clear((_x, y) => y >= 109)
        p.life.push(motion('mist', 0, 98, W, 12, e.night ? '#9fd8c0' : '#eef7e6', { s: 8 }))
      },
    },
  ],
  mid: [
    {
      haze: 0.06,
      paint(p) {
        mass(p, 0, W, (x) => 118 + wave(x, [2, 4, 0], [1, 9, 1]), GAME_HEIGHT, ramp('#5f6a3c'), { relief: 10, seed: 6 })
        snag(p, 262, MID_BASE + 1, 60, ramp('#7d705e'), 7, 6)
      },
    },
    {
      haze: 0.06,
      move: windy(2.2),
      paint(p) {
        mangrove(p, 58, MID_BASE + 1, 84, 72, LEAF, BARK, HANG, 5)
        mangrove(p, 336, MID_BASE + 1, 88, 76, LEAF, BARK, HANG, 14)
      },
    },
    {
      haze: 0.06,
      move: windy(2, 2.3),
      paint(p) {
        mangrove(p, 196, MID_BASE + 1, 68, 58, LEAF2, BARK, HANG, 9)
        mangrove(p, 446, MID_BASE + 1, 62, 52, LEAF2, BARK, HANG, 22)
      },
    },
    {
      haze: 0.06,
      move: windy(3, 1.2),
      paint(p, e) {
        for (const x of [16, 108, 124, 148, 238, 284, 296, 384, 404, 470]) tuft(p, x, MID_BASE + 3, 22 + (x % 9), 8, REED, x, { spread: 0.3, head: HEAD })
        for (const x of [92, 164, 222, 308, 372, 420]) fernBush(p, x, MID_BASE + 3, 13, ramp('#6d9444'), x)
        clump(p, 140, MID_BASE - 1, 15, 8, LEAF, 3, { flat: true })
        clump(p, 396, MID_BASE - 1, 13, 7, LEAF2, 6, { flat: true })
        p.life.push(motion('mist', 0, 106, W, 12, e.night ? '#9fd8c0' : '#eef7e6', { s: 5 }))
      },
    },
  ],
  critters: marshCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        marshSoil(p)
        tarPool(p, 92, 133, 27, 4, 3)
        tarPool(p, 262, 134, 34, 4, 7)
        tarPool(p, 412, 133, 22, 4, 11)
        water(p, 158, 208, 134, GAME_HEIGHT, WATER, 5, { glint: rgb('#e4ffe8') })
        lily(p, 170, 136, 5, true)
        lily(p, 190, 137, 4, false)
        // Costillar atrapado en la brea.
        for (let k = 0; k < 5; k++) for (let j = 0; j < 7 - Math.abs(k - 2); j++) p.put(252 + k * 5 + Math.sin(j * 0.4) * 2, 131 - j, tone(ramp('#d8cba8'), 0.4 - j * 0.08))
        p.life.push(motion('glint', 160, 135, 46, 4, '#e4ffe8', { s: 2 }))
      },
    },
    {
      haze: 0,
      move: windy(2.6, 0.5),
      paint(p) {
        for (const x of [30, 48, 140, 152, 220, 316, 330, 366, 456, 470]) tuft(p, x, 123, 9 + (x % 6), 7, REED, x, { spread: 0.4 })
      },
    },
  ],
  near: [
    {
      haze: 0,
      move: windy(3, 2.8),
      paint(p, e) {
        for (const x of spread(W, 6, e.r)) tuft(p, x, GAME_HEIGHT + 2, 17, 9, ramp('#7a8a44'), Math.round(x), { spread: 0.4, head: HEAD, w: 2 })
      },
    },
  ],
}
