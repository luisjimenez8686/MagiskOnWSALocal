import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { horsetail, scaleTree, treeFern } from '../../art/flora'
import { column, crystals } from '../../art/geo'
import { ground, mass, rock, spread, tuft } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { meadow, MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'
import { permianCritters } from '../critters'

export const RED = [ramp('#b04a34'), ramp('#c96a44'), ramp('#93392c'), ramp('#dc946a'), ramp('#a8543c'), ramp('#e8b48c')] as const
export const LEAF = ramp('#6f8f3c')
export const FERN = ramp('#87963c')
export const BARK = ramp('#8a7058')
export const STEM = ramp('#7f9a58')
export const MINERAL = ramp('#dcb890', 0.9, '#6a3040', '#fffbe8')
export const POOL = ramp('#37b8b4', 1, '#0c3f66', '#eafff0')

/** Conos de géiser del plano medio: [x, alto]. El vapor animado sale de aquí. */
const PERMIAN_VENTS: ReadonlyArray<readonly [number, number]> = [[122, 20], [256, 27]]

/** Poza termal: anillos de minerales de colores y agua turquesa. */
export function pool(p: Painter, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  // Agua a punto de hervir: borbotones, reflejos y vaho.
  p.life.push(motion('glint', cx - rx * 0.7, cy - ry * 0.4, rx * 1.4, ry, '#eafff0', { s: seed % 9 }), motion('boil', cx - rx * 0.25, cy, 2, 2, '#f4fffa', { c2: '#6fd8d0', s: seed % 13 }), motion('boil', cx + rx * 0.35, cy + 1, 2, 2, '#f4fffa', { c2: '#6fd8d0', s: (seed + 5) % 13 }), motion('smoke', cx, cy - 1, 14, 26, '#f6efe8', { c2: '#ead8d0', s: seed % 5 }))
  const rings = [ramp('#a85a34'), ramp('#e08a34'), ramp('#eccb58'), ramp('#8fcf7a')]
  p.area(cx - rx * 1.3, cy - ry * 1.4, cx + rx * 1.3, cy + ry * 1.5, (x, y) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (p.noise(x, y, 8, seed) - 0.5) * 0.28
    if (d > 1.18) return null
    if (d > 0.7) return tone(rings[Math.min(3, Math.floor((1.18 - d) / 0.12))] ?? MINERAL, (y < cy ? -0.25 : 0.35) + (p.noise(x, y, 3, seed + 2) - 0.5) * 0.6)
    return tone(POOL, 0.35 - d * 0.7 + (p.noise(x, y * 2.5, 6, seed + 4) > 0.68 ? 0.7 : 0))
  })
}

/** Cono de géiser en terrazas de sínter. */
export function geyser(p: Painter, x: number, base: number, h: number): void {
  h = Math.round(h)
  p.begin()
  p.area(x - h * 1.3, base - h, x + h * 1.3 + 1, base, (px, py) => {
    const t = (base - py) / h
    const step = Math.floor(t * 5) / 5
    const hw = 3.5 + (1 - step) * h * 0.85 + (p.noise(px < x ? 3 : 50, py, 3, 5) - 0.5) * 3
    const dx = (px - x) / hw
    if (Math.abs(dx) > 1) return null
    const f = (t * 5 + p.noise(px, 0, 6, 4) * 0.7) % 1
    if (t > 0.94 && Math.abs(px - x) < 3) return [70, 30, 44]
    return tone(p.noise(px * 1.3, py * 0.35, 5, 21) > 0.62 && t < 0.85 ? RED[3] : MINERAL, -dx * 0.6 + (f > 0.75 ? 0.45 : f < 0.25 ? -0.45 : 0) + (p.noise(px, py * 0.4, 4, 9) - 0.5) * 0.6)
  })
  p.end()
}

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const permianSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [0.9, 4, 1]), GAME_HEIGHT, RED[2], { turf: ramp('#c4704a', 0.95), turfH: 4, stones: RED[5], stoneAmount: 0.06, strata: [RED[2], RED[0], RED[4], RED[1]], path: { y: 3, h: 7, r: ramp('#d08c62', 0.9) }, seed: 43 })

export const PERMIAN: Recipe = {
  seed: 229,
  sky: {
    dawn: [[0, '#9a8fc4'], [0.5, '#eeb4a8'], [1, '#ffdca4']],
    day: [[0, '#6f98b4'], [0.45, '#c4bda4'], [1, '#fbdca4']],
    dusk: [[0, '#40205e'], [0.4, '#a03a54'], [0.72, '#ee7038'], [1, '#ffc062']],
    night: [[0, '#0d0720'], [0.5, '#2c1846'], [1, '#6e3a68']],
  },
  clouds: 'thin',
  stars: 60,
  far: [
    {
      haze: 0.48,
      paint(p) {
        mass(p, 0, W, (x) => 66 + wave(x, [9, 3, 0], [5, 7, 2]) - Math.abs(p.noise(x, 0, 22, 5) - 0.5) * 22, GROUND_Y, RED[0], { strata: RED, band: 5, dip: 0, gully: 0.8, relief: 16, seed: 3 })
        column(p, 206, 48, 112, 36, 60, RED, { band: 5, seed: 7, talus: 16, end: { ink: 0.2, shadow: 0.1 } })
      },
    },
    {
      haze: 0.2,
      paint(p) {
        mass(p, 0, W, (x) => 95 - Math.abs(wave(x, [9, 4, 1], [5, 9, 0])) + 6, GROUND_Y, RED[1], { strata: [RED[0], RED[3], RED[2], RED[1], RED[5]], band: 4, gully: 1, relief: 10, seed: 11, ridge: 0.3 })
        for (const x of [60, 250, 390]) p.life.push(motion('dust', x, 112, 80, 8, '#f4c49a', { s: x }))
      },
    },
    {
      haze: 0.2,
      move: windy(1.3, 1.7),
      paint(p, e) {
        for (const x of spread(W, 11, e.r)) (e.r() < 0.5 ? scaleTree : horsetail)(p, x, 118, 26 + e.r() * 14, LEAF, BARK, Math.round(x))
      },
    },
  ],
  mid: [
    {
      haze: 0.04,
      paint(p) {
        mass(p, 0, W, (x) => 116 + wave(x, [2, 4, 0], [1, 9, 2]), GAME_HEIGHT, RED[4], { relief: 10, seed: 17 })
        geyser(p, 122, GROUND_Y - 6, 22)
        column(p, 206, 80, MID_BASE + 3, 26, 40, RED, { band: 6, seed: 23, talus: 11 })
        geyser(p, 256, GROUND_Y - 6, 29)
        rock(p, 406, MID_BASE + 3, 21, 24, RED[2], 8, { facet: 8 })
        crystals(p, 424, MID_BASE + 2, 17, ramp('#c98af0', 1, '#3a1466', '#fff0ff'), 6, 5)
      },
      glow(p, e) {
        for (const [x, h] of PERMIAN_VENTS) {
          p.glow(x, GROUND_Y - 8 - h, 13, 9, rgb('#ff9ad8'), e.night ? 0.75 : 0.3, e.night)
          p.rect(x - 2, GROUND_Y - 7 - h, 5, 1, rgb(e.night ? '#ffd8f4' : '#7a3a4c'))
          // Penacho violeta de azufre; de noche fosforece y suelta chispas.
          for (const k of [0, 5]) p.life.push(motion('smoke', x + k - 2, GROUND_Y - 9 - h, 15 + k, 46 + k, e.night ? '#c084fc' : '#e6d0ee', { c2: e.night ? '#6fb8e8' : '#c8a8d4', s: (x % 9) + k }))
          if (e.night) p.life.push(motion('ember', x - 14, GROUND_Y - 8 - h, 28, 46, '#f0abfc', { c2: '#a5f3fc', s: x % 7 }), motion('glow', x, GROUND_Y - 16 - h, 60, 44, '#d080ff', { s: x % 5 }))
        }
        if (e.lit) {
          p.glow(424, 114, 14, 11, rgb('#d89aff'), 0.28)
          p.life.push(motion('glow', 424, 114, 36, 30, '#d89aff', { s: 3 }))
        }
      },
    },
    {
      haze: 0.04,
      move: windy(2.2),
      paint(p) {
        scaleTree(p, 42, MID_BASE + 2, 96, LEAF, BARK, 5)
        scaleTree(p, 332, MID_BASE + 2, 80, FERN, BARK, 19)
        scaleTree(p, 458, MID_BASE + 2, 88, LEAF, BARK, 28)
      },
    },
    {
      haze: 0.04,
      move: windy(3, 2),
      paint(p) {
        treeFern(p, 170, MID_BASE + 2, 52, FERN, BARK, 13)
        treeFern(p, 376, MID_BASE + 2, 42, FERN, BARK, 25)
        horsetail(p, 74, MID_BASE + 2, 54, STEM, STEM, 7)
        horsetail(p, 84, MID_BASE + 2, 40, STEM, STEM, 9)
        horsetail(p, 296, MID_BASE + 2, 60, STEM, STEM, 15)
        for (const x of [14, 60, 100, 148, 188, 230, 284, 312, 352, 392, 440]) tuft(p, x, MID_BASE + 3, 11, 8, x % 4 ? FERN : STEM, x)
      },
    },
  ],
  critters: permianCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        permianSoil(p)
        for (const [x, rx] of [[78, 30], [232, 24], [378, 34]] as const) pool(p, x, 134, rx, 4, x)
      },
      glow(p, e) {
        if (e.night) for (const [x, rx] of [[78, 30], [232, 24], [378, 34]] as const) {
          p.glow(x, 134, rx, 7, rgb('#5effe8'), 0.36)
          p.life.push(motion('glow', x, 134, rx * 2.2, 18, '#5effe8', { s: x % 7 }))
        }
      },
    },
    {
      haze: 0,
      move: windy(2.2, 0.6),
      paint: (p, e) => meadow(p, e.r, [FERN, STEM, ramp('#a89a48')], 17, 9),
    },
  ],
  near: [
    {
      haze: 0,
      move: windy(2.4, 2.9),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          horsetail(p, x, GAME_HEIGHT + 2, 17, STEM, STEM, Math.round(x))
          horsetail(p, x + 7, GAME_HEIGHT + 2, 12, STEM, STEM, Math.round(x) + 2)
        }
      },
    },
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) rock(p, x + 26, GAME_HEIGHT + 2, 11, 7, RED[2], Math.round(x), { facet: 6 })
      },
    },
  ],
}
