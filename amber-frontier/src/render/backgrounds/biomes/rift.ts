import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { mushroom } from '../../art/flora'
import { basalt, crystals, fissure, hanging, lava } from '../../art/geo'
import { ground, mass, rock, spread } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { MID_BASE, W, wave, windy, type Recipe, type Stops } from '../biomeKit'
import { riftCritters } from '../critters'
import { CORE, CRUST, DEEP, HOT } from './peaks'

export const WALL = ramp('#6a4a5c', 1, '#140a1e', '#ffb884')
export const BASALT = ramp('#57506a', 1, '#100c1e', '#d8d0f4')
export const CYAN = ramp('#2fc9de', 1, '#0a3a5e', '#f0ffff')
export const VIOLET = ramp('#a06af0', 1, '#2a1060', '#fbe8ff')
export const STEM = ramp('#d6cbe8', 0.9, '#4a3a70')
export const DOTS = ramp('#eafcff', 0.6, '#5a9ac0')

const CAVE: Stops = [[0, '#12091c'], [0.35, '#2a1230'], [0.7, '#5e2030'], [1, '#a83c22']]
const FALLS = [[74, 40, 5], [238, 34, 9], [396, 46, 6]] as const
const CAPS: readonly (readonly [number, number, number, boolean])[] = [[36, 52, 40, false], [58, 30, 24, true], [168, 64, 48, true], [194, 36, 28, false], [300, 44, 34, false], [322, 70, 50, true], [420, 58, 44, false], [444, 32, 26, true]]

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const riftSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [0.8, 5, 1], [0.5, 12, 0]), GAME_HEIGHT, ramp('#3f3648', 1, '#0e0a16'), { turf: ramp('#6d6480', 1, '#1a1428', '#e8d8ff'), turfH: 3, stones: BASALT, stoneAmount: 0.08, path: { y: 3, h: 7, r: ramp('#5b5168', 0.9, '#191226') }, seed: 27 })

/** (L3·27) Sima Geotérmica: gran caverna con cortinas de magma, columnas y setas gigantes. Sin fases. */
export const RIFT: Recipe = {
  seed: 97,
  sky: { dawn: CAVE, day: CAVE, dusk: CAVE, night: CAVE },
  clouds: 'none',
  grade: 0,
  far: [
    {
      haze: 0.3,
      paint(p) {
        // Pared del fondo con bóveda: solo queda abierto el hueco del centro.
        const roof = (x: number): number => 42 + wave(x, [9, 3, 1], [5, 7, 0], [2, 13, 2])
        const floor = (x: number): number => 84 + wave(x, [8, 3, 2], [4, 7, 1])
        mass(p, 0, W, () => 8, 140, ramp('#4a3048', 1, '#12081a', '#ff9a5a'), { facet: 14, relief: 30, seed: 4, gully: 0.3 })
        mass(p, 0, W, floor, GROUND_Y, WALL, { facet: 11, relief: 20, seed: 6, gully: 0.4 })
        p.begin()
        p.area(0, 0, W, 76, (x, y) => (y > roof(x) ? null : tone(WALL, p.relief(x, y, 14, 8) - 0.35 - (roof(x) - y) * 0.012 + (y > roof(x) - 2 ? -0.4 : 0))))
        p.end({ ink: 0.4, shadow: 0.25 })
        hanging(p, 0, W, roof, 24, WALL, 7, 12, { ink: 0.4, shadow: 0.15 })
        for (const x of [28, 146, 190, 312, 352, 452]) p.life.push(motion('drip', x, roof(x) + 16, 1, 40, '#9fe8ff', { s: x % 7 }))
      },
      glow(p) {
        for (const [x, y, w] of FALLS) {
          p.glow(x, 86, 52, 44, HOT, 0.42)
          for (let k = y; k < 112; k++) for (let j = -w * 2; j <= w * 2; j++) {
            const hw = w * (0.55 + ((k - y) / (112 - y)) * 0.75) * (0.7 + p.noise(j < 0 ? 5 : 60, k, 9, x) * 0.6)
            const t = Math.abs(j + (p.noise(0, k, 22, x + 3) - 0.5) * 5) / hw
            if (t > 1.25) continue
            const v = p.noise((x + j) * 1.8, k * 0.12, 3, x)
            p.put(x + j, k, t > 1 ? CRUST : t > 0.72 ? DEEP : v > 0.55 ? CORE : HOT)
          }
          p.glow(x, 112, w * 5, 12, CORE, 0.5)
          p.life.push(motion('glow', x, 84, 96, 88, '#ff8a1e', { s: 10 + (x % 5) }), motion('fall', x - w, y + 2, w * 2, 108 - y, '#fff6c8', { c2: '#ffe07a', s: x }), motion('ember', x - 26, 112, 52, 60, '#ff8a1e', { c2: '#fff0a0', s: x }))
        }
        p.life.push(motion('glint', 0, 113, W, 9, '#fff0a0', { s: 5 }), motion('glint', 0, 112, W, 11, '#ff8a1e', { s: 9 }))
        for (let x = 0; x < W; x++) for (let y = 110; y < GROUND_Y; y++) {
          const v = p.noise(x * 0.6, y * 2.6, 9, 5)
          if (y > 111 + wave(x, [2, 5, 1])) p.put(x, y, v > 0.62 ? CORE : v > 0.42 ? HOT : v > 0.3 ? DEEP : CRUST)
        }
      },
    },
  ],
  mid: [
    {
      haze: 0,
      paint(p) {
        mass(p, 0, W, (x) => 116 + wave(x, [2.5, 4, 0], [1, 9, 1]), GAME_HEIGHT, BASALT, { facet: 8, relief: 10, seed: 13 })
        basalt(p, 104, MID_BASE + 2, 48, 64, BASALT, 4)
        basalt(p, 256, MID_BASE + 2, 36, 46, BASALT, 9)
        basalt(p, 374, MID_BASE + 2, 54, 72, BASALT, 14)
        rock(p, 138, MID_BASE + 3, 18, 20, WALL, 6)
        rock(p, 474, MID_BASE + 3, 23, 27, WALL, 10)
        crystals(p, 226, MID_BASE + 2, 27, CYAN, 5, 5)
        crystals(p, 278, MID_BASE + 2, 15, VIOLET, 8, 4)
        crystals(p, 346, MID_BASE + 2, 17, CYAN, 11, 4)
        crystals(p, 10, MID_BASE + 2, 21, VIOLET, 3, 4)
      },
      glow(p) {
        for (const [x, y, s, c] of [[226, 106, 20, '#5defff'], [278, 113, 11, '#c08aff'], [346, 112, 13, '#5defff'], [10, 110, 15, '#c08aff']] as const) p.glow(x, y, s, s, rgb(c), 0.36)
        lava(p, [[116, 66], [118, 84], [114, 100], [120, 120]], 3, 4, CORE, HOT, DEEP, CRUST)
        lava(p, [[388, 60], [386, 80], [391, 98], [386, 120]], 3, 8, CORE, HOT, DEEP, CRUST)
        p.glow(117, 94, 14, 30, HOT, 0.3)
        p.glow(388, 90, 14, 32, HOT, 0.3)
      },
    },
    // Setas en dos láminas: se cimbrean, laten y sueltan esporas.
    ...[0, 1].map((n) => ({
      haze: 0,
      move: windy(1.5, n * 2.2),
      paint(p: Painter): void {
        for (const [x, h, w, v] of CAPS) if ((v ? 1 : 0) === n) mushroom(p, x, MID_BASE + 2, h, w, v ? VIOLET : CYAN, STEM, x, DOTS)
        for (const [x, h, v] of [[24, 11, 1], [78, 13, 0], [150, 10, 0], [212, 12, 1], [340, 11, 0], [404, 13, 1], [458, 10, 0]] as const) if (v === n) mushroom(p, x, MID_BASE + 3, h, h, v ? VIOLET : CYAN, STEM, x)
      },
      glow(p: Painter): void {
        const c = n ? '#c08aff' : '#5defff'
        for (const [x, h, w, v] of CAPS) {
          if ((v ? 1 : 0) !== n) continue
          const y = MID_BASE + 2 - h * 0.72
          p.glow(x, y + 6, w * 0.8, h * 0.5, rgb(c), 0.24)
          for (let k = -w / 2 + 2; k < w / 2 - 1; k += 2) p.put(x + k, y + 1, rgb(v ? '#f3ddff' : '#d8ffff'))
          p.life.push(motion('glow', x, y + 5, w * 1.9, h * 1.1, c, { s: x % 7 }), motion('ember', x - w / 2, y, w, 40, c, { c2: '#f4ffff', s: x }))
        }
      },
    })),
  ],
  critters: riftCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        riftSoil(p)
      },
      glow(p) {
        for (const [x, l] of [[18, 74], [142, 58], [252, 88], [386, 70]] as const) river(p, x, 134, l)
        for (const [x, c] of [[110, '#5defff'], [226, '#c08aff'], [360, '#5defff'], [470, '#c08aff']] as const) {
          p.glow(x, 119, 9, 6, rgb(c), 0.5, true)
          for (let k = -1; k <= 1; k++) for (let j = 0; j < 4 - Math.abs(k) * 2; j++) p.put(x + k * 3, 121 - j, rgb(j > 1 ? '#f4ffff' : c))
        }
      },
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 6, e.r)) {
          rock(p, x, GAME_HEIGHT + 2, 9, 15, ramp('#3a3048', 1, '#0a0612'), Math.round(x), { sharp: 1.2, facet: 6 })
          rock(p, x + 13, GAME_HEIGHT + 2, 7, 9, ramp('#3a3048', 1, '#0a0612'), Math.round(x) + 5, { sharp: 1.3, facet: 5 })
        }
      },
      glow(p, e) {
        for (const x of spread(W, 6, e.r)) for (let k = 0; k < 7; k++) p.put(x + 2 + k * 0.4, GAME_HEIGHT - 9 + k, k & 1 ? HOT : DEEP)
      },
    },
  ],
}

/** Río de magma que corre por el corte del suelo. */
export function river(p: Painter, x: number, y: number, l: number): void {
  p.glow(x + l / 2, y, l * 0.62, 9, HOT, 0.5)
  for (let k = 0; k < l; k++) {
    const hw = 0.6 + Math.sin((k / l) * Math.PI) * (2.2 + p.noise(x + k, 1, 7, 3) * 1.6)
    const cy = y + Math.sin(k * 0.16) * 1.4
    for (let j = -hw - 1; j <= hw + 1; j++) {
      const v = p.noise((x + k) * 0.8, (cy + j) * 2, 6, 9)
      p.put(x + k, cy + j, Math.abs(j) > hw ? CRUST : Math.abs(j) > hw - 1 ? DEEP : v > 0.55 ? CORE : HOT)
    }
  }
  fissure(p, x + l - 2, y, 14, x, HOT, DEEP, CRUST)
}
