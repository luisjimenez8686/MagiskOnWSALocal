import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { fernBush, mushroom, treeFern, trunk } from '../../art/flora'
import { clump, frond, limb, mass, rock } from '../../art/nature'
import { ramp, rgb, type Painter, type Ramp } from '../../art/Painter'
import { breath, MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { BARK, BARK2, beams, canopySoil, FERN, hut, LEAF, LEAF2, liana, MOSS, platform, shelf } from '../../backgrounds/biomes/canopy'
import { canopyCritters } from '../../backgrounds/critters'
import { glowCaps, glowShelves } from '../../backgrounds/nightGlow'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { copse, flowers, log, oneOf, patch, pebbles, plant, pond, prints, stump, tufts, vary } from '../shapes'

const STONE = ramp('#7f8a80')
const WOOD = [ramp('#4a8a52'), ramp('#5f9a4a'), ramp('#3f7a4c')] as const
const LAKE = ramp('#4f9a94', 0.9, '#123c44', '#eafff4')
const MUD = ramp('#6a4a36')
const CAPS = [ramp('#e0583a'), ramp('#e8a83a'), ramp('#c96a9a')] as const
const PALE = ramp('#efe4cc', 0.8)
const DOT = ramp('#fff8e8', 0.5)
const PINK = ramp('#f08aac')
const GOLD = ramp('#f4c84a')
const WHITE = ramp('#f2f4ff', 0.6)

/** Copa que cierra el cielo: cuelga del borde de arriba. */
function vault(p: Painter, x: number, w: number, y: number, size: number, r: Ramp, s: number): void {
  const n = Math.max(2, Math.round(w / (size * 1.05)))
  for (let i = 0; i < n; i++) clump(p, x + ((i + 0.5) / n - 0.5) * w, y + vary(s, i, -5, 5), size * vary(s, i + 30, 0.8, 1.25), size * 0.62, r, s + i, { leaf: Math.max(3, size * 0.26), ragged: 0.55, end: { ink: 0.45, shadow: 0.25 } })
}

/** Dosel Primigenio. Zonas: colosos, helechos arbóreos, claro, hongos y ribera. */
export const CANOPY_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.66,
    base: [{ haze: 0.66, paint: (p) => mass(p, 0, W, (x) => 101 + wave(x, [4, 4, 0], [2, 7, 1]), GROUND_Y, MOSS, { relief: 14, seed: 4 }) }],
    tiers: [
      {
        gap: [0.85, 1.4, 2.8, 1.15, 2],
        of: [
          plant(38, [2, 1, 1, 1.4, 1], (p, x, s) => trunk(p, x, 6, GROUND_Y - 6, vary(s, 1, 17, 29), BARK2, s, { end: { ink: 0.2, shadow: 0 } }), { n: 5, box: 90 }),
          plant(80, [0.5, 1, 1.4, 0.7, 1.4], (p, x, s) => copse(p, x, vary(s, 1, 66, 96), 108, vary(s, 2, 9, 12), vary(s, 3, 20, 40), WOOD, s), { n: 4, box: 140, move: windy(0.8, 1.8) }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.38,
    base: [{ haze: 0.38, paint: (p) => mass(p, 0, W, (x) => 109 + wave(x, [3, 5, 1], [1.5, 9, 0]), GROUND_Y, LEAF, { relief: 12, seed: 7 }) }],
    tiers: [
      {
        gap: [1.5, 3, 6, 2.4, 5],
        of: [plant(54, [3, 1, 1, 2, 1], (p, x, s) => trunk(p, x, 4, 118, vary(s, 1, 25, 40), oneOf(s, 2, [BARK, BARK2]), s, { moss: MOSS, end: { ink: 0.35, shadow: 0.1 } }), { n: 5, box: 130 })],
      },
      {
        gap: [0.85, 0.55, 1.4, 0.95, 1.05],
        of: [
          plant(28, [1.4, 5, 0.8, 1.2, 1.2], (p, x, s) => treeFern(p, x, 116, vary(s, 1, 22, 42), FERN, BARK2, s), { n: 5, box: 84, move: windy(1.4, 1.9) }),
          plant(50, [0.6, 0.6, 1.6, 0.6, 1], (p, x, s) => copse(p, x, vary(s, 1, 40, 60), 115, 8, vary(s, 2, 10, 20), WOOD, s), { n: 3, box: 90, move: windy(0.9, 0.7) }),
          plant(26, [0.2, 0.2, 0, 3, 0.1], (p, x, s) => {
            mushroom(p, x - 5, 116, vary(s, 1, 18, 28), 17, oneOf(s, 2, CAPS), PALE, s, DOT)
            mushroom(p, x + 9, 117, 12, 11, oneOf(s, 2, CAPS), PALE, s + 2, DOT)
          }, { n: 4, box: 60, glow: (p, x, s, e) => { if (e.night) p.glow(x - 4, 100, 18, 14, rgb(s % 2 ? '#38e0f0' : '#b98aff'), 0.4) } }),
          plant(100, [0.1, 0.1, 0.3, 0.1, 2.4], (p, x, s) => pond(p, x, 117, vary(s, 1, 36, 52), 5, LAKE, s, { bank: MOSS, glint: '#eafff4' }), { n: 2, box: 140 }),
        ],
      },
      // Bóveda de hojas: se abre en los claros.
      { gap: [0.62, 0.85, 3.2, 0.72, 2], of: [plant(80, [1, 1, 1, 1, 1], (p, x, s) => vault(p, x, vary(s, 1, 74, 100), vary(s, 2, 12, 19), 18, LEAF, s), { n: 5, box: 160, move: windy(1.4, 0.5, 4) })] },
    ],
    over: [
      { haze: 0, move: breath(4, 0), paint: (p, e) => beams(p, e, e.night ? 0.12 : 0.3, [[30, 15], [218, 13], [446, 14]]) },
      { haze: 0, move: breath(5, 2.4), paint: (p, e) => beams(p, e, e.night ? 0.12 : 0.3, [[128, 22], [338, 24]]) },
    ],
  },
  {
    plane: 'mid',
    haze: 0.09,
    base: [{ haze: 0.09, paint: (p) => mass(p, 0, W, (x) => 116 + wave(x, [2, 4, 2], [1, 9, 0]), GAME_HEIGHT, MOSS, { relief: 10, seed: 13 }) }],
    tiers: [
      {
        gap: [2.4, 4.5, 7, 3.4, 2.4],
        of: [
          // Secuoya gigante, con sus baldas de hongos.
          plant(74, [4, 1, 0.5, 1.4, 0.4], (p, x, s) => {
            const w = vary(s, 1, 36, 50)
            trunk(p, x, 6, MID_BASE + 3, w, oneOf(s, 2, [BARK, BARK2]), s, { moss: MOSS, flare: 0.92 })
            shelf(p, x - w * 0.42, 88 + (s % 3) * 6, 6)
            shelf(p, x + w * 0.4, 102, 5)
          }, {
            n: 5,
            box: 190,
            glow: (p, x, s, e) => {
              const w = vary(s, 1, 36, 50)
              if (e.night) glowShelves(p, [[x - w * 0.42, 88 + (s % 3) * 6, 6], [x + w * 0.4, 102, 5]])
            },
          }),
          plant(150, [0, 0.1, 0.6, 0, 3], (p, x, s) => {
            pond(p, x, 124, vary(s, 1, 56, 76), 9, LAKE, s, { bank: MUD, glint: '#eafff4' })
            rock(p, x - 64, MID_BASE + 3, 14, 12, STONE, s, { cap: MOSS })
            rock(p, x + 62, MID_BASE + 3, 12, 10, STONE, s + 3, { cap: MOSS })
          }, { n: 2, box: 210 }),
          // Observatorio en lo alto de una secuoya.
          plant(120, [1, 0, 0, 0, 0], (p, x) => {
            trunk(p, x, 6, MID_BASE + 3, 46, BARK, 11, { moss: MOSS, flare: 0.95 })
            platform(p, x, 72, 38)
            hut(p, x + 21, 72)
          }, {
            few: 2,
            n: 1,
            box: 230,
            glow: (p, x, _s, e) => {
              if (!e.lit) return
              p.life.push(motion('glow', x + 29, 62, 54, 44, '#ffc85a', { s: 11 }))
              p.glow(x + 29, 61, 18, 15, rgb('#ffc85a'), 0.55, true)
              p.rect(x + 27, 59, 5, 6, rgb('#fff0b0'))
            },
          }),
        ],
      },
      {
        gap: [1.7, 0.8, 2.2, 1.7, 1.5],
        of: [
          plant(40, [1.4, 6, 1.6, 0.8, 1.4], (p, x, s) => treeFern(p, x, MID_BASE + 2, vary(s, 1, 36, 70), oneOf(s, 2, [FERN, LEAF2]), BARK2, s), { n: 5, box: 116, move: windy(2.7, 2.6) }),
          plant(44, [0.3, 0.2, 0.2, 4, 0.2], (p, x, s) => {
            const c = oneOf(s, 2, CAPS)
            mushroom(p, x - 8, MID_BASE + 2, vary(s, 1, 30, 48), vary(s, 3, 24, 34), c, PALE, s, DOT)
            mushroom(p, x + 13, MID_BASE + 3, vary(s, 4, 14, 22), 16, c, PALE, s + 3, DOT)
          }, {
            n: 5,
            box: 100,
            move: windy(1, 1.1),
            glow: (p, x, s, e) => {
              if (!e.night) return
              const c = s % 2 ? '#38e0f0' : '#b98aff'
              p.glow(x - 6, 100, 24, 20, rgb(c), 0.42)
              p.life.push(motion('glow', x - 6, 100, 66, 54, c, { s: s % 7 }), motion('ember', x - 20, 98, 40, 36, c, { c2: '#f0fffa', s: s % 13 }))
            },
          }),
          plant(54, [0.8, 0.5, 0.8, 0.8, 0.8], (p, x, s) => {
            rock(p, x - 6, MID_BASE + 3, vary(s, 1, 14, 20), vary(s, 2, 13, 24), STONE, s, { cap: MOSS, facet: 8 })
            rock(p, x + 15, MID_BASE + 3, 10, 10, STONE, s + 4, { cap: MOSS, facet: 6 })
          }, { n: 3 }),
        ],
      },
      {
        gap: [0.85, 0.72, 0.85, 0.9, 0.9],
        of: [
          plant(30, [3, 3.4, 1.4, 1.4, 1.6], (p, x, s) => fernBush(p, x, MID_BASE + 3, vary(s, 1, 12, 17), oneOf(s, 2, [FERN, LEAF2]), s), { n: 5, box: 72, move: windy(1.8, 0.6) }),
          plant(76, [1.4, 0.5, 0.3, 1.4, 0.4], (p, x, s) => log(p, x, MID_BASE + 1, vary(s, 1, 56, 80), vary(s, 2, 11, 15), BARK2, s, MOSS), { n: 3, box: 116, glow: (p, x, _s, e) => (e.night ? glowCaps(p, [[x - 18, MID_BASE - 8, 10], [x + 14, MID_BASE - 8, 8]]) : undefined) }),
          plant(26, [0.3, 0.3, 4, 0.2, 0.8], (p, x, s) => {
            tufts(p, x, MID_BASE + 2, 22, 4, 11, [MOSS, LEAF2], s)
            flowers(p, x, MID_BASE + 1, 26, 5, [PINK, GOLD, WHITE], s, 11)
          }, { n: 4, box: 58, move: windy(1.7, 1.6) }),
          plant(22, [0.6, 0.1, 0.6, 0.4, 0.1], (p, x, s) => stump(p, x, MID_BASE + 2, vary(s, 1, 10, 16), vary(s, 2, 8, 14), BARK2, s), { n: 2 }),
          plant(28, [0.4, 0.6, 1.2, 0.2, 1.4], (p, x, s) => clump(p, x, MID_BASE - 2, vary(s, 1, 11, 15), vary(s, 2, 7, 10), LEAF, s, { flat: true, dots: oneOf(s, 3, [PINK, GOLD]), dotAmount: 0.06 }), { n: 3, box: 58, move: windy(1.5, 2.3) }),
        ],
      },
      { gap: [1.6, 1.8, 7, 1.8, 4], of: [plant(30, [1, 1, 1, 1, 1], (p, x, s) => { liana(p, x - 6, 16, Math.round(vary(s, 1, 34, 62)), s); if (s % 2) liana(p, x + 7, 16, Math.round(vary(s, 2, 24, 46)), s + 3) }, { n: 5, box: 60, move: windy(3.2, 0.9, 14) })] },
      { gap: [0.62, 0.95, 4.5, 0.85, 2.6], of: [plant(76, [1, 1, 1, 1, 1], (p, x, s) => vault(p, x, vary(s, 1, 70, 96), vary(s, 2, 9, 16), 17, LEAF2, s), { n: 5, box: 156, move: windy(1.7, 3.1, 4) })] },
    ],
    over: [{ haze: 0, move: breath(5, 1.2), paint: (p, e) => beams(p, e, e.night ? 0.07 : 0.14, [[106, 18], [262, 14], [386, 20]]) }],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => canopySoil(p) }],
    critters: canopyCritters,
    tiers: [
      {
        gap: [1.6, 1.7, 1.3, 1.6, 1.4],
        of: [
          plant(150, [2, 0.6, 0, 1.4, 0.2], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#7a5238'), s, { speck: ramp('#c98a3a'), light: 0.1 }), { n: 2, box: 200 }),
          plant(150, [0, 0.4, 3, 0, 0.6], (p, x, s) => patch(p, x, 180, 121, 5, ramp('#8fb84c'), s, { speck: oneOf(s, 1, [PINK, GOLD, WHITE]) }), { n: 3, box: 210 }),
          plant(150, [0, 0.2, 0, 0, 2], (p, x, s) => patch(p, x, 170, 121, 7, MUD, s, { light: 0 }), { n: 2, box: 200 }),
        ],
      },
      { gap: [1.6, 2.6, 4, 2.4, 3], of: [plant(66, [1, 1, 1, 1, 1], (p, x, s) => { const l = vary(s, 1, 40, 78); limb(p, [[x - l / 2, 128], [x - l * 0.2, 132], [x + l * 0.2, 130], [x + l / 2, 137]], 3, 1.4, BARK2, s) }, { n: 4, box: 110 })] },
      {
        gap: [1.4, 1.2, 1.3, 1.2, 1.5],
        of: [
          plant(20, [2, 3.6, 0.6, 1, 1.2], (p, x, s) => fernBush(p, x, 123, vary(s, 1, 7, 11), FERN, s), { n: 4, box: 48, move: windy(1.5, 1.5) }),
          plant(16, [1, 0.6, 0.1, 4, 0.2], (p, x, s) => {
            mushroom(p, x - 3, 123, vary(s, 1, 6, 9), 8, oneOf(s, 2, CAPS), PALE, s, DOT)
            mushroom(p, x + 5, 124, 5, 5, oneOf(s, 2, CAPS), PALE, s + 2)
          }, { n: 4, box: 60, glow: (p, x, s, e) => (e.night ? glowCaps(p, [[x + (s % 3) - 3, 124, vary(s, 4, 8, 13)]]) : undefined) }),
          plant(22, [0.2, 0.2, 3, 0, 0.8], (p, x, s) => flowers(p, x, 122, 20, 5, [PINK, GOLD, WHITE], s, 6), { n: 4, box: 44, move: windy(1.1, 0.8) }),
          plant(24, [0.4, 0.4, 2, 0.1, 1.2], (p, x, s) => tufts(p, x, 122, 20, 4, 8, [MOSS, LEAF2], s), { n: 3, box: 46, move: windy(1.6, 2.1) }),
          plant(22, [0.4, 0.3, 0.3, 0.4, 1.8], (p, x, s) => pebbles(p, x, 123, 18, 3, STONE, s, 5, MOSS), { n: 3 }),
          plant(36, [1, 0.2, 0.3, 0.8, 0.2], (p, x, s) => log(p, x, 124, vary(s, 1, 20, 34), 5, BARK2, s, MOSS), { n: 3 }),
          plant(90, [0.2, 0.3, 0.4, 0.1, 0.8], (p, x, s) => prints(p, x, 128, 6, 13, ramp('#6a4a34'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2, 1.7, 2.4, 2.2, 2.3],
      of: [
        plant(44, [2, 3.4, 0.8, 1, 1.2], (p, x, s) => {
          frond(p, x, GAME_HEIGHT + 2, -2.2, vary(s, 1, 17, 23), 1.1, LEAF, 6)
          frond(p, x, GAME_HEIGHT + 2, -0.9, vary(s, 2, 17, 23), 1.1, LEAF, 6)
          frond(p, x, GAME_HEIGHT + 2, -1.6, 17, 0.7, FERN, 6)
        }, { n: 3, box: 86, move: windy(2.2, 2.2) }),
        plant(32, [0.6, 0.6, 2.4, 0.3, 1.4], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 24, 3, 12, [MOSS], s), { n: 3, box: 68, move: windy(2, 0.7) }),
        plant(28, [0.4, 0.2, 0, 2.6, 0.1], (p, x, s) => mushroom(p, x, GAME_HEIGHT + 2, 14, 14, oneOf(s, 2, CAPS), PALE, s, DOT), { n: 2, box: 50 }),
        plant(36, [0.4, 0.2, 0.3, 0.3, 2], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 15, 10, STONE, s, { cap: MOSS, facet: 6 }), { n: 2 }),
      ],
    }],
  },
]
