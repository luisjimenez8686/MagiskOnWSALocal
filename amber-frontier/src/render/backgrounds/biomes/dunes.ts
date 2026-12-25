import { GAME_HEIGHT } from '../../../game/config'
import { hash } from '../../sprites/dino/Raster'
import { snag } from '../../art/flora'
import { arch, column } from '../../art/geo'
import { ground, rock, spread, tuft } from '../../art/nature'
import { bayer, clamp, ramp, rgb, tone, type Painter, type Ramp } from '../../art/Painter'
import { motion } from '../../Motion'
import { meadow, MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'
import { dunesCritters } from '../critters'

export const SAND = ramp('#e2ab63', 1, '#6a2f3a', '#fff4d0')
export const SAND2 = ramp('#d8955a', 1, '#5a2840', '#ffeac0')
export const SAND3 = ramp('#ebbf80', 0.9, '#8a4a48', '#fff8e0')
export const ROCK = [ramp('#c2663a'), ramp('#d98a4f'), ramp('#a9502e'), ramp('#e6ae72'), ramp('#8f4128')] as const
export const BONE = ramp('#e6dab8', 0.9, '#6a4a3a')
export const EGG = ramp('#e9dcc0', 0.9, '#7a5a4a')
export const SCRUB = ramp('#9a9450')

/** Duna: cara de barlovento encendida, cresta afilada y cara de avalancha en sombra, con rizos de viento. */
export function dune(p: Painter, cx: number, base: number, w: number, h: number, r: Ramp, seed: number, crest = 0.62): void {
  p.begin()
  p.area(cx - w / 2, base - h - 2, cx + w / 2, GAME_HEIGHT, (x, y) => {
    const t = (x - (cx - w / 2)) / w
    if (t < 0 || t > 1) return null
    const rise = t < crest ? Math.pow(Math.sin((t / crest) * Math.PI * 0.5), 1.35) : Math.pow(Math.cos(((t - crest) / (1 - crest)) * Math.PI * 0.5), 0.9)
    const top = base - h * rise
    if (y < top) return null
    const d = y - top
    // La línea de cresta baja serpenteando y separa luz y sombra.
    const edge = cx - w / 2 + crest * w + d * 0.55 * Math.sin(d * 0.09 + seed) + d * 0.32 + (p.noise(0, y, 16, seed) - 0.5) * 8
    if (x > edge) return tone(r, -0.5 - clamp((x - edge) / 60, 0, 0.25) + (p.noise(x, y * 0.5, 9, seed) - 0.5) * 0.3 + (x - edge < 2 ? 0.15 : 0))
    const rip = Math.sin(d * 1.15 + x * 0.1 + p.noise(x, y, 22, seed) * 7)
    return tone(r, 0.36 + (edge - x < 3 ? 0.4 : 0) + (d < 1.5 ? 0.3 : 0) - clamp(d / 60, 0, 0.35) + (rip > 0.72 ? 0.24 : rip < -0.8 ? -0.28 : 0) + (bayer(x, y) - 0.5) * 0.16)
  })
  p.end({ ink: 0, shadow: 0 })
}

/** Nido fósil de ovirraptor: anillo de arena con huevos alargados en espiral. */
export function nest(p: Painter, x: number, y: number, s: number): void {
  rock(p, x, y + 2, s * 1.35, s * 0.62, SAND2, Math.round(x), { facet: 30, end: { ink: 0.45, shadow: 0.2 } })
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.08 + (i / 6) * 0.84)
    const ex = x + Math.cos(a) * s * 0.82
    const ey = y - s * 0.42 + Math.sin(a) * s * 0.2
    p.begin()
    p.area(ex - 4, ey - 4, ex + 5, ey + 4, (px, py) => {
      const dx = (px - ex) / 3.4
      const dy = (py - ey) / 2.6
      return dx * dx + dy * dy > 1 ? null : tone(EGG, -dx * 0.5 - dy * 0.7 + (hash(px, py, i) - 0.5) * 0.4)
    })
    p.end({ ink: 0.6, shadow: 0.2 })
  }
}

/** Esqueleto semienterrado: espinazo, costillas y cráneo asomando de la arena. */
export function buried(p: Painter, x: number, base: number, s: number): void {
  p.begin()
  for (let k = 0; k < 9; k++) {
    const rx = x + k * s * 0.19
    const len = s * (0.3 + Math.sin(((k + 1) / 10) * Math.PI) * 0.5)
    for (let j = 0; j < len; j++) {
      const q = j / len
      p.put(rx + Math.sin(q * 2.2) * s * 0.13, base - j, tone(BONE, 0.7 - (1 - q) * 0.6))
      p.put(rx + 1 + Math.sin(q * 2.2) * s * 0.13, base - j, tone(BONE, 0.1 - (1 - q) * 0.6))
    }
  }
  p.end({ ink: 0.55, shadow: 0.1 })
}

/** Arena con sus rizos, sin nada encima. */
export function dunesSoil(p: Painter): void {
  const top = (x: number): number => 121 + wave(x, [1.2, 3, 0], [0.5, 9, 1])
  ground(p, top, GAME_HEIGHT, ramp('#d08c50', 1, '#5a2838'), { turf: SAND, turfH: 6, stones: ROCK[0], stoneAmount: 0.035, seed: 31 })
  for (let x = 0; x < W; x++) for (let y = Math.round(top(x)) + 2; y < GAME_HEIGHT; y++) {
    const d = y - top(x)
    const v = Math.sin(d * 1.35 + wave(x, [2.6, 5, 0], [1.2, 14, 2]) + p.noise(x, y, 30, 4) * 3)
    if (v > 0.7) p.put(x, y, SAND[d > 9 ? 4 : 5])
    else if (v < -0.8) p.put(x, y, SAND2[2])
  }
}

export const DUNES: Recipe = {
  seed: 211,
  sky: {
    dawn: [[0, '#8a9ae0'], [0.45, '#e2b6cc'], [1, '#ffe0b0']],
    day: [[0, '#3f8fd0'], [0.5, '#9ad0e4'], [1, '#fdeec4']],
    dusk: [[0, '#472a7a'], [0.4, '#b8476c'], [0.72, '#f7854a'], [1, '#ffd27c']],
    night: [[0, '#070822'], [0.5, '#1a1a52'], [1, '#53407c']],
  },
  clouds: 'thin',
  stars: 170,
  backdrop: milkyWay,
  far: [
    {
      haze: 0.5,
      paint(p) {
        for (const [x, w, h] of [[60, 220, 38], [250, 250, 50], [410, 230, 40]] as const) dune(p, x, 112, w, h, SAND3, x)
        column(p, 160, 66, 116, 34, 48, ROCK, { band: 4, seed: 5, talus: 12, end: { ink: 0.25, shadow: 0.1 } })
        column(p, 192, 80, 116, 14, 24, ROCK, { band: 4, seed: 9, talus: 8, end: { ink: 0.25, shadow: 0.1 } })
        // Penachos de arena que el viento arranca de las crestas.
        for (const [x, y] of [[86, 74], [280, 62], [438, 72]] as const) p.life.push(motion('dust', x, y, 54, 7, '#fff0cc', { s: x }))
      },
    },
    {
      haze: 0.2,
      paint(p) {
        arch(p, 344, 120, 58, 36, 13, ROCK, 8, { ink: 0.4, shadow: 0.2 })
        for (const [x, w, h] of [[20, 230, 30], [176, 210, 24], [330, 180, 15], [452, 200, 27]] as const) dune(p, x, 118, w, h, SAND, x + 3)
        for (const [x, y] of [[48, 88], [201, 94], [476, 91]] as const) p.life.push(motion('dust', x, y, 60, 7, '#fff0cc', { s: x }))
      },
    },
  ],
  mid: [
    {
      haze: 0.04,
      paint(p) {
        dune(p, 120, 120, 260, 22, SAND2, 4)
        dune(p, 370, 120, 280, 26, SAND2, 7)
        column(p, 40, 56, MID_BASE + 2, 26, 40, ROCK, { band: 6, seed: 3, talus: 13, waist: 0.26 })
        column(p, 72, 84, MID_BASE + 2, 15, 26, ROCK, { band: 6, seed: 7, talus: 9, waist: 0.3 })
        snag(p, 122, MID_BASE + 1, 44, ramp('#8f7a62'), 5, 5)
        nest(p, 166, MID_BASE + 1, 17)
        buried(p, 206, MID_BASE + 2, 34)
        column(p, 278, 70, MID_BASE + 2, 44, 60, ROCK, { band: 6, seed: 13, talus: 14 })
        rock(p, 318, MID_BASE + 3, 17, 15, ROCK[0], 5, { facet: 8 })
        nest(p, 352, MID_BASE + 1, 14)
        column(p, 418, 50, MID_BASE + 2, 20, 36, ROCK, { band: 6, seed: 19, talus: 13, waist: 0.36 })
        rock(p, 450, MID_BASE + 3, 19, 20, ROCK[2], 11, { facet: 8 })
        snag(p, 470, MID_BASE + 1, 30, ramp('#8f7a62'), 11, 4)
        for (const [x, y, w] of [[150, 98, 70], [404, 94, 70]] as const) p.life.push(motion('dust', x, y, w, 8, '#fff4d8', { s: x }))
      },
    },
    {
      haze: 0.04,
      move: windy(2.4, 1.3),
      paint(p) {
        for (const x of [12, 96, 146, 190, 246, 304, 336, 380, 396]) tuft(p, x, MID_BASE + 3, 12, 8, x % 3 ? SCRUB : ramp('#cda850'), x)
      },
    },
  ],
  critters: dunesCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        dunesSoil(p)
        buried(p, 96, 134, 17)
        for (const [x, y] of [[214, 132], [348, 134], [452, 131]] as const) for (let k = 0; k < 6; k++) p.put(x + k, y - (k === 0 || k === 5 ? 1 : 0), BONE[k < 3 ? 6 : 4])
        // Arena que corre a ras de suelo.
        for (const [x, w] of [[10, 130], [170, 130], [330, 130]] as const) p.life.push(motion('dust', x, 122, w, 5, '#fff2d0', { s: x }))
      },
    },
    {
      haze: 0,
      move: windy(2.2, 0.3),
      paint: (p, e) => meadow(p, e.r, [SCRUB, ramp('#cda850')], 13, 8),
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          rock(p, x, GAME_HEIGHT + 2, 13, 8, ROCK[2], Math.round(x), { facet: 7 })
        }
      },
    },
    {
      haze: 0,
      move: windy(2.4, 2.7),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) tuft(p, x + 20, GAME_HEIGHT + 1, 12, 8, ramp('#b89c4e'), Math.round(x))
      },
    },
  ],
}

/** Vía Láctea de los cielos limpios: banda diagonal de polvo de estrellas que envuelve el tile. */
export function milkyWay(p: Painter, e: { night: boolean; r: () => number }): void {
  if (!e.night) return
  const c = ['#f0abfc', '#a5b4fc', '#e0e7ff', '#67e8f9'].map(rgb)
  for (let x = 0; x < W; x++) for (let y = 20; y < 104; y++) {
    const d = Math.abs(y - 62 - wave(x, [17, 1, 0], [4, 3, 1])) / 22
    if (d > 1) continue
    const n = p.fbm(x, y, 26, 3)
    p.put(x, y, c[n > 0.55 ? 0 : 1] ?? [160, 170, 240], (1 - d) * (n > 0.42 ? n * 0.3 : 0.04))
    if (hash(x, y, 9) > 0.965 + d * 0.03) p.put(x, y, c[(x + y) & 3] ?? [255, 255, 255], 0.35 + hash(x, y, 4) * 0.6)
  }
}
