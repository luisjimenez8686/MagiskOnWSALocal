import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { hash } from '../../sprites/dino/Raster'
import { snag } from '../../art/flora'
import { basalt, crystals, fissure, lava } from '../../art/geo'
import { cloud, ground, mass, rock, spread, tuft } from '../../art/nature'
import { ramp, rgb, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'

export const ASH = ramp('#6d6064', 1, '#1c1424', '#ffe2c8')
export const BASALT = ramp('#5d5865', 1, '#15111f', '#e6dcef')
export const CINDER = ramp('#8a4a3a', 1, '#2a1018', '#ffd0a0')
export const CHAR = ramp('#4a3c3c', 1, '#120c12', '#d9c2b0')
export const SULFUR = ramp('#d9c23a', 1, '#6a4a10', '#fffbd0')
export const CORE = rgb('#fff0a0')
export const HOT = rgb('#ff8a1e')
export const DEEP = rgb('#c22a12')
export const CRUST = rgb('#3a1418')

export const STREAMS = [
  [[243, 50], [236, 62], [224, 74], [219, 88], [202, 102], [196, 116]],
  [[256, 51], [262, 64], [259, 78], [274, 90], [282, 106], [298, 118]],
  [[262, 50], [282, 66], [296, 74], [318, 84]],
] as const

export function cone(x: number, cx: number, w: number, top: number, crater: number): number {
  const d = Math.abs(x - cx)
  if (d < crater) return top + (d < crater * 0.75 ? 3 : 0)
  return top + Math.pow((d - crater) / w, 0.82) * 62
}

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const peaksSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [0.8, 5, 0], [0.5, 11, 1]), GAME_HEIGHT, ramp('#4b3f44', 1, '#120c14'), { turf: ramp('#8d8084', 0.9, '#2a2030'), turfH: 4, stones: BASALT, stoneAmount: 0.09, path: { y: 4, h: 6, r: ramp('#75676a', 0.9, '#241a26') }, seed: 23 })

export const PEAKS: Recipe = {
  seed: 83,
  sky: {
    dawn: [[0, '#8a6f94'], [0.5, '#d6968a'], [1, '#ffcf9a']],
    day: [[0, '#8f8792'], [0.45, '#c9a594'], [1, '#f7d9ae']],
    dusk: [[0, '#351638'], [0.4, '#8a2a3e'], [0.72, '#e05a2a'], [1, '#ffb04a']],
    night: [[0, '#0c0610'], [0.55, '#2a0f20'], [1, '#6a2420']],
  },
  clouds: 'none',
  stars: 24,
  air: [
    {
      haze: 0,
      move: { k: 'drift', amp: 4.5 },
      // Velos de ceniza que arrastra el viento.
      paint(p, e) {
        const smoke = e.night ? ramp('#4a3038', 0.6, '#140a12', '#c05a3a') : ramp('#8b7f84', 0.8, '#4a3a4a', '#f2dcc8')
        for (const [x, y, w] of [[60, 52, 74], [420, 60, 74], [150, 44, 60], [320, 40, 66]] as const) cloud(p, x, y, w, 11, smoke, x, 0.38)
      },
    },
  ],
  far: [
    {
      haze: 0.12,
      paint(p) {
        mass(p, 0, W, (x) => 92 + wave(x, [7, 3, 1], [4, 7, 0]) - p.noise(x, 0, 16, 3) * 6, GROUND_Y, ramp('#7a6a74', 1, '#2a1c38'), { facet: 11, relief: 18, seed: 3 })
        mass(p, 100, 400, (x) => cone(x, 250, 150, 46, 13), GROUND_Y, ASH, { facet: 9, relief: 20, gully: 0.7, strata: [ASH, ASH, CINDER, ASH], band: 9, seed: 7, ridge: 0.4 })
      },
      glow(p, e) {
        // Penacho que sube del cráter y se tumba con el viento; fuente de lava y brasas.
        p.life.push(motion('plume', 250, 47, 170, 15, e.night ? '#5a3c44' : e.phase === 'dusk' ? '#8a6a72' : '#94888c', { c2: e.night ? '#1a0e16' : '#4a3a4a', s: 1 }))
        p.life.push(motion('jet', 248, 48, -15, 13, '#ff9a3a', { s: 1 }), motion('jet', 252, 48, 17, 16, '#ffd070', { s: 4 }), motion('jet', 250, 48, 6, 19, '#ff7a2a', { s: 7 }))
        p.life.push(motion('ember', 226, 50, 50, 26, '#ff8a1e', { c2: '#fff0a0', s: 5 }), motion('glow', 250, 46, 90, 46, '#ff8a1e', { s: 12 }))
        p.glow(250, 47, 34, 20, HOT, 0.6, true)
        for (let x = 239; x <= 261; x++) for (let y = 46; y < 50; y++) p.put(x, y, y < 48 ? CORE : HOT)
        for (const s of STREAMS) {
          for (const [x, y] of s) p.glow(x, y, 13, 9, HOT, 0.34)
          lava(p, s, 2.6, 5, CORE, HOT, DEEP, CRUST)
        }
      },
    },
    {
      haze: 0.16,
      paint(p) {
        mass(p, 0, W, (x) => 106 + wave(x, [4, 4, 0], [2, 9, 2]), GROUND_Y, ASH, { facet: 8, relief: 12, seed: 11 })
        for (const [x, w, h] of [[24, 38, 26], [128, 30, 20], [330, 44, 30], [420, 30, 22]] as const) basalt(p, x, 116, w, h, BASALT, x, { ink: 0.45, shadow: 0.2 })
      },
    },
  ],
  mid: [
    {
      haze: 0.03,
      paint(p) {
        mass(p, 0, W, (x) => 116 + wave(x, [2, 5, 1], [1, 9, 0]), GAME_HEIGHT, ramp('#574a4e', 1, '#160f1a'), { relief: 9, facet: 8, seed: 16 })
        basalt(p, 58, MID_BASE + 2, 62, 58, BASALT, 3)
        basalt(p, 100, MID_BASE + 2, 26, 27, BASALT, 6)
        snag(p, 146, MID_BASE + 1, 58, CHAR, 5, 6)
        snag(p, 168, MID_BASE + 1, 36, CHAR, 9, 4)
        rock(p, 214, MID_BASE + 3, 27, 25, CINDER, 8, { facet: 8 })
        crystals(p, 236, MID_BASE + 2, 13, SULFUR, 4, 4)
        basalt(p, 306, MID_BASE + 2, 48, 70, BASALT, 12)
        basalt(p, 344, MID_BASE + 2, 30, 40, BASALT, 15)
        snag(p, 388, MID_BASE + 1, 66, CHAR, 13, 7)
        rock(p, 430, MID_BASE + 3, 25, 32, ASH, 19, { facet: 9 })
        crystals(p, 456, MID_BASE + 2, 11, SULFUR, 8, 4)
        // Fumarolas entre las rocas.
        for (const x of [196, 276, 420]) p.life.push(motion('smoke', x, 118, 16, 30, '#c9bcc0', { c2: '#a4969c', s: x % 5 }))
      },
      glow(p) {
        // Venas de lava entre las columnas y brasas en los troncos.
        for (const [x, y, l] of [[116, 117, 26], [246, 118, 34], [404, 117, 22]] as const) {
          p.glow(x + l / 2, y, l * 0.8, 9, HOT, 0.45)
          fissure(p, x, y, l, x, CORE, HOT, CRUST)
        }
        lava(p, [[318, 72], [320, 88], [317, 100], [323, 118]], 3, 9, CORE, HOT, DEEP, CRUST)
        p.glow(319, 98, 15, 26, HOT, 0.3)
        embers(p, 146, 90, 7)
        embers(p, 388, 84, 9)
        p.life.push(motion('ember', 138, 106, 18, 40, '#ff8a1e', { c2: '#fff0a0', s: 3 }), motion('ember', 379, 102, 20, 44, '#ff8a1e', { c2: '#fff0a0', s: 8 }))
        p.life.push(motion('glow', 146, 92, 30, 44, '#ff6a1e', { s: 11 }), motion('glow', 388, 86, 30, 48, '#ff6a1e', { s: 14 }))
      },
    },
    {
      haze: 0.03,
      move: windy(1.8, 0.9),
      paint(p) {
        for (const x of [20, 122, 190, 262, 368, 474]) tuft(p, x, MID_BASE + 2, 9, 6, ramp('#9a8a5a'), x)
      },
    },
  ],
  ground: [
    {
      haze: 0,
      paint(p) {
        peaksSoil(p)
      },
      glow(p) {
        for (const [x, y, l] of [[34, 134, 46], [158, 136, 38], [274, 133, 58], [402, 135, 44]] as const) {
          p.glow(x + l / 2, y, l * 0.62, 7, HOT, 0.42)
          fissure(p, x, y, l, x, CORE, HOT, CRUST)
          fissure(p, x + l * 0.4, y + 2, l * 0.3, x + 3, HOT, DEEP, CRUST)
        }
      },
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 6, e.r)) rock(p, x, GAME_HEIGHT + 2, 14, 10, BASALT, Math.round(x), { facet: 6 })
      },
      glow(p, e) {
        for (const x of spread(W, 6, e.r)) for (let k = 0; k < 3; k++) p.put(x - 4 + k * 4, GAME_HEIGHT - 3 - (k & 1), k & 1 ? CORE : HOT)
      },
    },
  ],
}

export function embers(p: Painter, x: number, y: number, seed: number): void {
  for (let i = 0; i < 7; i++) p.put(x + (hash(i, seed) - 0.5) * 14, y + (hash(i, seed + 1) - 0.5) * 26, i % 2 ? HOT : CORE)
}
