import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { mushroom } from '../../art/flora'
import { basalt, column, crystals, hanging, lava } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { CORE, CRUST, DEEP, HOT } from '../../backgrounds/biomes/peaks'
import { BASALT, CYAN, DOTS, riftSoil, river, STEM, VIOLET, WALL } from '../../backgrounds/biomes/rift'
import { riftCritters } from '../../backgrounds/critters'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { oneOf, patch, peak, pebbles, plant, prints, vary } from '../shapes'

const SOFT = { ink: 0.4, shadow: 0.2 } as const
const DEEPW = ramp('#4a3048', 1, '#12081a', '#ff9a5a')
const PILLAR = [WALL, ramp('#5c4052', 1, '#140a1e', '#ffb884'), ramp('#7a5664', 1, '#1a0e24', '#ffc898')] as const
const CYAN_HEX = '#5defff'
const VIOLET_HEX = '#c08aff'
const hue = (s: number): readonly [typeof CYAN, string, string] => (s % 2 ? [VIOLET, VIOLET_HEX, '#f3ddff'] : [CYAN, CYAN_HEX, '#d8ffff'])
const roof = (x: number): number => 40 + wave(x, [7, 3, 1], [4, 7, 0], [2, 13, 2])

/** Cortina de magma que cae de la bóveda. */
function fall(p: Painter, x: number, y: number, y1: number, w: number, s: number): void {
  p.glow(x, 86, 50, 44, HOT, 0.4, true)
  for (let k = y; k < y1; k++) for (let j = -w * 2; j <= w * 2; j++) {
    const hw = w * (0.55 + ((k - y) / (y1 - y)) * 0.75) * (0.7 + p.noise(j < 0 ? 5 : 60, k, 9, s) * 0.6)
    const t = Math.abs(j + (p.noise(0, k, 22, s + 3) - 0.5) * 5) / hw
    if (t > 1.25) continue
    const v = p.noise((x + j) * 1.8, k * 0.12, 3, s)
    // Arriba asoma poco a poco de la grieta del techo.
    p.put(x + j, k, t > 1 ? CRUST : t > 0.72 ? DEEP : v > 0.55 ? CORE : HOT, Math.min(1, (k - y) / 16 + (t < 0.5 ? 0.25 : 0)))
  }
  p.glow(x, y1, w * 5, 12, CORE, 0.5, true)
  p.life.push(motion('glow', x, 84, 96, 88, '#ff8a1e', { s: 10 + (s % 5) }), motion('fall', x - w, y + 2, w * 2, y1 - y - 4, '#fff6c8', { c2: '#ffe07a', s: s % 17 }), motion('ember', x - 26, y1, 52, 60, '#ff8a1e', { c2: '#fff0a0', s: s % 23 }))
}

/** Luz de una seta grande: laminillas encendidas, halo y esporas. */
function capLight(p: Painter, x: number, base: number, h: number, w: number, s: number): void {
  const [, c, lit] = hue(s)
  const y = base - h * 0.72
  p.glow(x, y + 6, w * 0.8, h * 0.5, rgb(c), 0.24)
  for (let k = -w / 2 + 2; k < w / 2 - 1; k += 2) if (p.has(x + k, y + 1)) p.put(x + k, y + 1, rgb(lit))
  p.life.push(motion('glow', x, y + 5, w * 1.9, h * 1.1, c, { s: s % 7 }), motion('ember', x - w / 2, y, w, 40, c, { c2: '#f4ffff', s: s % 19 }))
}

/** Sima Geotérmica: una caverna sin día ni noche. Zonas: setas, cristales, basalto, magma y roquedo. */
export const RIFT_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.3,
    base: [{
      haze: 0.3,
      paint(p) {
        mass(p, 0, W, () => 30, 104, DEEPW, { facet: 14, relief: 30, seed: 4, gully: 0.3, end: { ink: 0, shadow: 0 } })
      },
    }, {
      haze: 0.3,
      paint(p) {
        mass(p, 0, W, (x) => 94 + wave(x, [5, 3, 2], [3, 7, 1]), GROUND_Y, WALL, { facet: 11, relief: 20, seed: 6, gully: 0.4 })
      },
    }, {
      haze: 0.3,
      paint(p) {
        p.begin()
        p.area(0, 0, W, 70, (x, y) => (y > roof(x) ? null : tone(WALL, p.relief(x, y, 14, 8) - 0.35 - (roof(x) - y) * 0.012 + (y > roof(x) - 2 ? -0.4 : 0))))
        p.end({ ink: 0.4, shadow: 0.25 })
      },
      glow(p) {
        for (let x = 0; x < W; x++) for (let y = 110; y < GROUND_Y; y++) {
          const v = p.noise(x * 0.6, y * 2.6, 9, 5)
          if (y > 111 + wave(x, [2, 5, 1])) p.put(x, y, v > 0.62 ? CORE : v > 0.42 ? HOT : v > 0.3 ? DEEP : CRUST)
        }
        p.life.push(motion('glint', 0, 113, W, 9, '#fff0a0', { s: 5 }), motion('glint', 0, 112, W, 11, '#ff8a1e', { s: 9 }))
      },
    }],
    tiers: [
      {
        gap: [0.75, 0.75, 0.6, 1, 0.55],
        of: [
          plant(110, [1, 1, 1, 0.6, 1.4], (p, x, s) => hanging(p, x - 50, x + 50, () => 36, vary(s, 1, 22, 40), WALL, s, 11, SOFT), { n: 4, box: 150 }),
          plant(150, [1, 1, 1, 0.5, 2], (p, x, s) => peak(p, x, vary(s, 1, 120, 180), vary(s, 2, 20, 40), 112, WALL, s, { sharp: 0.8, facet: 10, relief: 18, gully: 0.4 }), { n: 4, box: 220 }),
          plant(50, [0.2, 0.1, 0.1, 0, 0.3], (p, x, s) => {
            for (const dx of [-14, 2, 15]) p.life.push(motion('drip', x + dx, 50, 1, 40, '#9fe8ff', { s: (s + dx + 20) % 7 }))
            rock(p, x, 112, 20, 16, WALL, s, { facet: 7, end: SOFT })
          }, { n: 2, box: 70 }),
          // Cortinas de magma, donde el techo está roto.
          plant(150, [0, 0, 0.3, 4, 0], () => undefined, { n: 3, box: 260, glow: (p, x, s) => fall(p, x, 30, 112, Math.round(vary(s, 1, 5, 10)), s) }),
          // Pilares que sostienen la bóveda.
          plant(110, [1, 0, 1, 0, 1], (p, x, s) => column(p, x, 14, 112, 44, 58, PILLAR, { band: 6, seed: s, talus: 20, waist: 0.42, end: SOFT }), { few: 4, n: 2, box: 170 }),
          // Geoda gigante abierta en la pared.
          plant(130, [0, 1, 0, 0, 0], (p, x, s) => {
            rock(p, x, 112, 58, 58, DEEPW, s, { facet: 12, end: SOFT })
            for (const [dx, h, c] of [[-26, 24, 1], [-8, 38, 0], [12, 32, 1], [30, 22, 0]] as const) crystals(p, x + dx, 106, h, hue(c)[0], s + dx, 5)
          }, { few: 2, n: 1, box: 190, glow: (p, x) => {
            p.glow(x, 88, 50, 34, rgb(VIOLET_HEX), 0.14, true)
            p.life.push(motion('glow', x, 90, 130, 78, VIOLET_HEX, { s: 3 }), motion('sparkle', x - 40, 66, 80, 44, '#f4ecff', { s: 6 }))
          } }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.16,
    base: [{ haze: 0.16, paint: (p) => mass(p, 0, W, (x) => 109 + wave(x, [3, 4, 1], [2, 9, 0]), GROUND_Y, WALL, { facet: 9, relief: 12, seed: 21 }) }],
    tiers: [
      {
        gap: [1.3, 1.3, 0.75, 1.8, 0.75],
        of: [
          plant(50, [0.4, 0.4, 4, 0.8, 0.6], (p, x, s) => {
            basalt(p, x - 5, 117, vary(s, 1, 26, 38), vary(s, 2, 26, 46), BASALT, s, SOFT)
            basalt(p, x + 17, 117, 16, vary(s, 3, 12, 24), BASALT, s + 4, SOFT)
          }, { n: 4, box: 86 }),
          plant(56, [0.8, 0.8, 0.4, 0.7, 3], (p, x, s) => {
            rock(p, x - 6, 117, vary(s, 1, 17, 25), vary(s, 2, 20, 40), WALL, s, { facet: 8, sharp: 0.8, end: SOFT })
            rock(p, x + 17, 117, 11, 14, WALL, s + 5, { facet: 6, end: SOFT })
          }, { n: 4, box: 90 }),
        ],
      },
      {
        gap: [0.65, 0.9, 2.6, 2.8, 2.2],
        of: [
          plant(38, [5, 0.4, 1, 0.6, 1], (p, x, s) => {
            const c = hue(s)[0]
            mushroom(p, x - 6, 115, vary(s, 1, 24, 40), vary(s, 2, 18, 27), c, STEM, s, DOTS)
            mushroom(p, x + 12, 116, vary(s, 3, 12, 20), 13, c, STEM, s + 4)
          }, { n: 6, box: 80, move: windy(0.8, 1.2), glow: (p, x, s) => p.glow(x - 4, 92, 24, 20, rgb(hue(s)[1]), 0.22) }),
          plant(26, [0.4, 5, 0.6, 0.4, 0.8], (p, x, s) => crystals(p, x, 115, vary(s, 1, 16, 30), hue(s)[0], s, 5), { n: 6, box: 70, glow: (p, x, s) => p.glow(x, 104, 22, 20, rgb(hue(s)[1]), 0.34, true) }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.07,
    base: [{ haze: 0.07, paint: (p) => mass(p, 0, W, (x) => 116 + wave(x, [2.5, 4, 0], [1, 9, 1]), GAME_HEIGHT, BASALT, { facet: 8, relief: 10, seed: 13 }) }],
    tiers: [
      {
        gap: [2.4, 2, 0.95, 1.3, 1],
        of: [
          plant(72, [0.6, 0.6, 5, 0.8, 0.8], (p, x, s) => {
            basalt(p, x - 7, MID_BASE + 2, vary(s, 1, 40, 56), vary(s, 2, 44, 76), BASALT, s)
            basalt(p, x + 26, MID_BASE + 2, 24, vary(s, 3, 22, 40), BASALT, s + 3)
          }, { n: 4, box: 120 }),
          plant(64, [0.5, 0.6, 0.6, 0.6, 4], (p, x, s) => {
            rock(p, x - 9, MID_BASE + 3, vary(s, 1, 20, 28), vary(s, 2, 26, 50), WALL, s, { facet: 9, sharp: vary(s, 5, 0.7, 1.4) })
            rock(p, x + 18, MID_BASE + 3, 14, vary(s, 3, 14, 24), BASALT, s + 6, { facet: 7 })
          }, { n: 5, box: 110 }),
          // Columnas por las que rezuma el magma.
          plant(74, [0.2, 0, 0.6, 4, 0.2], (p, x, s) => basalt(p, x, MID_BASE + 2, vary(s, 1, 44, 58), vary(s, 2, 50, 72), BASALT, s), {
            n: 3,
            box: 130,
            glow: (p, x, s) => {
              p.glow(x + 4, 94, 18, 34, HOT, 0.32)
              lava(p, [[x + 3, 72], [x + 6, 88], [x + 2, 102], [x + 8, 120]], 3.4, s, CORE, HOT, DEEP, CRUST)
              p.life.push(motion('glow', x + 4, 96, 54, 64, '#ff8a1e', { s: s % 7 }), motion('ember', x - 10, 116, 30, 50, '#ff8a1e', { c2: '#fff0a0', s: s % 9 }))
            },
          }),
        ],
      },
      {
        gap: [0.85, 2.6, 3, 3.2, 2.8],
        of: [
          plant(52, [6, 0.4, 0.7, 0.4, 0.8], (p, x, s) => mushroom(p, x, MID_BASE + 2, vary(s, 1, 50, 72), vary(s, 2, 38, 52), hue(s)[0], STEM, s, DOTS), { n: 6, box: 130, move: windy(1.4, 0.4), glow: (p, x, s) => capLight(p, x, MID_BASE + 2, vary(s, 1, 50, 72), vary(s, 2, 38, 52), s) }),
          plant(32, [4, 0.8, 1, 0.6, 1], (p, x, s) => mushroom(p, x, MID_BASE + 2, vary(s, 1, 26, 40), vary(s, 2, 22, 32), hue(s)[0], STEM, s, DOTS), { n: 5, box: 90, move: windy(1.2, 2.4), glow: (p, x, s) => capLight(p, x, MID_BASE + 2, vary(s, 1, 26, 40), vary(s, 2, 22, 32), s) }),
        ],
      },
      {
        gap: [1.15, 0.8, 1.6, 1.8, 1.5],
        of: [
          plant(30, [0.25, 6, 0.3, 0.25, 0.5], (p, x, s) => crystals(p, x, MID_BASE + 2, vary(s, 1, 17, 38), hue(s)[0], s, 4 + (s % 3)), {
            n: 7,
            box: 110,
            glow: (p, x, s) => {
              p.glow(x, 107, 21, 20, rgb(hue(s)[1]), 0.36)
              p.life.push(motion('glow', x, 107, 48, 42, hue(s)[1], { s: s % 7 }))
            },
          }),
          plant(20, [3, 0.6, 0.6, 0.3, 0.6], (p, x, s) => {
            mushroom(p, x - 4, MID_BASE + 3, vary(s, 1, 10, 14), 12, hue(s)[0], STEM, s)
            mushroom(p, x + 6, MID_BASE + 3, 8, 8, hue(s)[0], STEM, s + 2)
          }, { n: 4, box: 44, move: windy(0.7, 1.8), glow: (p, x, s) => p.glow(x, 112, 13, 10, rgb(hue(s)[1]), 0.3) }),
          plant(30, [0.7, 0.7, 1.2, 1, 2], (p, x, s) => pebbles(p, x, MID_BASE + 3, 26, 3, oneOf(s, 1, [BASALT, WALL]), s, 9), { n: 4 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => riftSoil(p) }],
    critters: riftCritters,
    tiers: [
      {
        gap: [1.6, 1.6, 1.8, 1.7, 1.6],
        of: [
          plant(150, [2, 0, 0, 0, 0.3], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#5f7a86', 1, '#141c2e', '#d8fff8'), s, { speck: CYAN, light: 0.1 }), { box: 200 }),
          plant(150, [0, 2, 0, 0, 0.2], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#7a62a0', 1, '#1c1034', '#f0dcff'), s, { speck: VIOLET, light: 0.1 }), { box: 200 }),
          plant(150, [0, 0, 1, 1.4, 1], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#3a2f3c', 1, '#0c0812'), s, { speck: WALL, light: 0 }), { box: 200 }),
        ],
      },
      {
        gap: [3, 3, 2.6, 1.2, 2.8],
        of: [plant(80, [1, 1, 1, 1, 1], () => undefined, { n: 4, box: 170, glow: (p, x, s) => { const l = Math.round(vary(s, 1, 44, 84)); river(p, x - l / 2, 134, l) } })],
      },
      {
        gap: [1.4, 1.5, 1.8, 1.9, 1.7],
        of: [
          plant(14, [4, 0.6, 0.6, 0.3, 0.7], (p, x, s) => mushroom(p, x, 123, vary(s, 1, 5, 9), 7, hue(s)[0], STEM, s), { n: 4, box: 40, glow: (p, x, s) => p.glow(x, 118, 10, 8, rgb(hue(s)[1]), 0.36, true) }),
          plant(14, [0.4, 4, 0.5, 0.3, 0.7], (p, x, s) => crystals(p, x, 123, vary(s, 1, 6, 11), hue(s)[0], s, 3), { n: 4, box: 44, glow: (p, x, s) => p.glow(x, 118, 11, 8, rgb(hue(s)[1]), 0.4, true) }),
          plant(22, [0.8, 0.8, 1.6, 1.4, 2], (p, x, s) => pebbles(p, x, 123, 18, 3, oneOf(s, 1, [BASALT, WALL]), s, 5), { n: 4 }),
          plant(90, [0.5, 0.2, 0.3, 0.2, 0.4], (p, x, s) => prints(p, x, 127, 6, 13, ramp('#352a40', 1, '#0c0814'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.2, 2.3, 2.3, 2.4, 2.2],
      of: [
        plant(34, [0.6, 0.6, 2, 2, 2.4], (p, x, s) => {
          rock(p, x - 6, GAME_HEIGHT + 2, 9, vary(s, 1, 12, 16), ramp('#3a3048', 1, '#0a0612'), s, { sharp: 1.2, facet: 6 })
          rock(p, x + 8, GAME_HEIGHT + 2, 7, 9, ramp('#3a3048', 1, '#0a0612'), s + 5, { sharp: 1.3, facet: 5 })
        }, { n: 3, glow: (p, x) => { for (let k = 0; k < 7; k++) p.put(x - 4 + k * 0.4, GAME_HEIGHT - 9 + k, k & 1 ? HOT : DEEP) } }),
        plant(28, [3, 0.4, 0.3, 0.2, 0.4], (p, x, s) => mushroom(p, x, GAME_HEIGHT + 3, 16, 17, hue(s)[0], STEM, s), { n: 2, box: 50, glow: (p, x, s) => p.glow(x, GAME_HEIGHT - 6, 15, 10, rgb(hue(s)[1]), 0.3) }),
        plant(28, [0.3, 3, 0.3, 0.2, 0.4], (p, x, s) => crystals(p, x, GAME_HEIGHT + 2, 14, hue(s)[0], s, 4), { n: 2, box: 50, glow: (p, x, s) => p.glow(x, GAME_HEIGHT - 5, 14, 9, rgb(hue(s)[1]), 0.34) }),
      ],
    }],
  },
]
