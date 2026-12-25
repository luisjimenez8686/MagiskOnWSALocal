import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { cycad, fernBush, snag, treeFern } from '../../art/flora'
import { arch, column } from '../../art/geo'
import { clump, mass, rock } from '../../art/nature'
import { ramp } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { BONE, buried, dune, dunesSoil, nest, ROCK, SAND, SAND2, SAND3, SCRUB } from '../../backgrounds/biomes/dunes'
import { dunesCritters } from '../../backgrounds/critters'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { flowers, log, oneOf, patch, pebbles, plant, pond, prints, tufts, vary } from '../shapes'

const SOFT = { ink: 0.25, shadow: 0.1 } as const
const HILL = { ink: 0.4, shadow: 0.2 } as const
const STRAW = ramp('#cda850')
const DRY = ramp('#8f7a62')
const PALM = ramp('#7da84a')
const PALM2 = ramp('#5f9a4c')
const PALM_BARK = ramp('#9a7048')
const LAKE = ramp('#48b0c0', 0.95, '#1a5a78', '#f0ffff')
const REED = ramp('#8fae4c')
const ROSE = ramp('#e87a9a')
const GOLD = ramp('#f4c23c')

/** Dunas de Ocre. Zonas: mar de dunas, agujas, oasis, cementerio de huesos y matorral. */
export const DUNES_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.5,
    base: [{ haze: 0.5, paint: (p) => mass(p, 0, W, (x) => 101 + wave(x, [3, 2, 1], [2, 5, 0]), GROUND_Y, SAND3, { relief: 14, seed: 5 }) }],
    tiers: [
      {
        gap: [0.55, 0.8, 0.85, 0.75, 0.8],
        of: [
          plant(210, [3, 1, 1.4, 1.4, 1.4], (p, x, s) => {
            const h = vary(s, 1, 30, 54)
            dune(p, x, 112, vary(s, 2, 190, 260), h, SAND3, s, vary(s, 3, 0.45, 0.68))
            p.life.push(motion('dust', x + 6, 110 - h, 54, 7, '#fff0cc', { s: s % 13 }))
          }, { n: 4, box: 300 }),
          plant(70, [0.1, 3, 0.2, 0.5, 0.5], (p, x, s) => {
            column(p, x - 12, vary(s, 1, 60, 76), 116, vary(s, 2, 20, 36), 46, ROCK, { band: 4, seed: s, talus: 12, end: SOFT })
            column(p, x + 20, vary(s, 3, 76, 90), 116, 13, 22, ROCK, { band: 4, seed: s + 4, talus: 8, end: SOFT })
          }, { n: 4, box: 120 }),
          // Costillar de un gigante, blanqueado al sol.
          plant(150, [0, 0, 0, 1, 0], (p, x, s) => {
            buried(p, x - 56, 112, 62)
            dune(p, x - 10, 118, 200, 16, SAND3, s)
          }, { few: 2, n: 1, box: 230 }),
          plant(150, [1, 1, 0, 0, 1], (p, x, s) => arch(p, x, 114, 84, 46, 17, ROCK, s, SOFT), { few: 2, n: 1, box: 210 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.22,
    base: [{ haze: 0.22, paint: (p) => mass(p, 0, W, (x) => 109 + wave(x, [2, 3, 0], [1.5, 7, 2]), GROUND_Y, SAND, { relief: 12, seed: 8 }) }],
    tiers: [
      {
        gap: [0.55, 0.95, 1, 0.95, 0.95],
        of: [
          plant(180, [3, 1, 1, 1.2, 1.2], (p, x, s) => {
            const h = vary(s, 1, 16, 34)
            dune(p, x, 118, vary(s, 2, 150, 230), h, SAND, s, vary(s, 3, 0.45, 0.7))
            p.life.push(motion('dust', x + 6, 116 - h, 60, 7, '#fff0cc', { s: s % 13 }))
          }, { n: 5, box: 270 }),
          plant(44, [0.05, 4, 0.1, 0.3, 0.4], (p, x, s) => {
            const w = vary(s, 1, 12, 24)
            column(p, x, vary(s, 2, 68, 86), 118, w, w * 1.6, ROCK, { band: 5, seed: s, talus: 10, waist: 0.24, end: HILL })
          }, { n: 5, box: 80 }),
          plant(90, [0.05, 0.6, 0, 0, 0.1], (p, x, s) => arch(p, x, 118, 46, 30, 12, ROCK, s, HILL), { n: 2, box: 130 }),
          plant(100, [0, 0, 1.6, 0, 0], (p, x, s) => pond(p, x, 116, vary(s, 1, 38, 52), 5, LAKE, s, { bank: PALM, glint: '#f2ffff' }), { n: 2, box: 140 }),
        ],
      },
      {
        gap: [4.5, 3, 0.75, 2.6, 1],
        of: [
          plant(28, [0, 0, 5, 0.1, 0.1], (p, x, s) => {
            treeFern(p, x - 6, 115, vary(s, 1, 26, 38), PALM, PALM_BARK, s)
            treeFern(p, x + 8, 116, vary(s, 2, 18, 26), PALM2, PALM_BARK, s + 3)
          }, { n: 4, box: 76, move: windy(1.2, 1.6) }),
          plant(26, [1, 1, 1, 1, 3], (p, x, s) => tufts(p, x, 116, 22, 4, 5, [SCRUB, STRAW], s), { n: 4, box: 50, move: windy(0.8, 0.5) }),
          plant(40, [0, 0, 0, 2.4, 0], (p, x, s) => buried(p, x - 14, 116, vary(s, 1, 16, 24)), { n: 3, box: 70 }),
          plant(24, [0.1, 0.2, 0, 0.8, 1], (p, x, s) => snag(p, x, 116, vary(s, 1, 16, 26), DRY, s, 4), { n: 3, box: 60 }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.08,
    base: [{ haze: 0.08, paint: (p) => mass(p, 0, W, (x) => 116 + wave(x, [2, 3, 1], [1, 7, 0]), GAME_HEIGHT, SAND2, { relief: 10, seed: 12 }) }],
    tiers: [
      {
        gap: [0.8, 1.5, 1.7, 1.3, 1.4],
        of: [
          plant(190, [4, 1, 0.8, 1.2, 1.2], (p, x, s) => {
            const h = vary(s, 1, 15, 30)
            dune(p, x, 120, vary(s, 2, 170, 260), h, SAND2, s, vary(s, 3, 0.42, 0.7))
            p.life.push(motion('dust', x + 4, 118 - h, 70, 8, '#fff4d8', { s: s % 13 }))
          }, { n: 5, box: 300 }),
          plant(150, [0, 0, 3, 0, 0], (p, x, s) => {
            pond(p, x, 124, vary(s, 1, 56, 76), 9, LAKE, s, { bank: PALM2, glint: '#f2ffff' })
            tufts(p, x - 58, 123, 24, 4, 17, [REED], s, { spread: 0.3 })
            tufts(p, x + 60, 123, 20, 3, 15, [REED], s + 3, { spread: 0.3 })
          }, { n: 2, box: 200 }),
        ],
      },
      {
        gap: [4.4, 1.15, 0.95, 1.7, 2.2],
        of: [
          plant(50, [0.6, 5, 0.2, 0.6, 0.8], (p, x, s) => {
            const w = vary(s, 1, 17, 28)
            column(p, x - 6, vary(s, 2, 50, 70), MID_BASE + 2, w, w * 1.5, ROCK, { band: 6, seed: s, talus: 13, waist: vary(s, 3, 0.2, 0.36) })
            if (s % 3) column(p, x + 20, vary(s, 4, 80, 94), MID_BASE + 2, 13, 22, ROCK, { band: 6, seed: s + 4, talus: 9, waist: 0.3 })
          }, { n: 5, box: 110 }),
          plant(72, [0.3, 2, 0.1, 0.3, 0.6], (p, x, s) => column(p, x, vary(s, 1, 68, 82), MID_BASE + 2, vary(s, 2, 42, 58), 64, ROCK, { band: 6, seed: s, talus: 14 }), { n: 3, box: 130 }),
          plant(36, [0, 0, 5, 0, 0.1], (p, x, s) => treeFern(p, x, MID_BASE + 2, vary(s, 1, 50, 80), oneOf(s, 2, [PALM, PALM2]), PALM_BARK, s), { n: 4, box: 116, move: windy(2.8, 1.4) }),
          plant(60, [0.3, 0.2, 0, 5, 0.2], (p, x, s) => buried(p, x - 30, MID_BASE + 2, vary(s, 1, 30, 42)), { n: 4, box: 110 }),
          plant(50, [1, 0.6, 0.2, 1, 1.6], (p, x, s) => {
            rock(p, x - 6, MID_BASE + 3, vary(s, 1, 14, 21), vary(s, 2, 12, 22), oneOf(s, 3, [ROCK[0], ROCK[2]]), s, { facet: 8 })
            rock(p, x + 15, MID_BASE + 3, 9, 9, ROCK[4], s + 5, { facet: 6 })
          }, { n: 3 }),
        ],
      },
      {
        gap: [2.6, 2, 0.8, 1.7, 0.95],
        of: [
          plant(26, [2, 1.4, 1, 1, 3.4], (p, x, s) => tufts(p, x, MID_BASE + 3, 20, 4, 12, [SCRUB, STRAW], s), { n: 5, box: 54, move: windy(2.2, 1.3) }),
          plant(40, [0.4, 0.3, 0, 1.6, 0.5], (p, x, s) => nest(p, x, MID_BASE + 1, vary(s, 1, 13, 18)), { n: 3, box: 70 }),
          plant(34, [0.2, 0.3, 0.1, 1, 2.2], (p, x, s) => snag(p, x, MID_BASE + 1, vary(s, 1, 28, 50), DRY, s, 5), { n: 4, box: 96, move: windy(0.6, 0.8) }),
          plant(28, [0, 0, 3, 0, 1], (p, x, s) => cycad(p, x, MID_BASE + 2, vary(s, 1, 24, 34), PALM2, PALM_BARK, s), { n: 3, box: 80, move: windy(1.6, 2.2) }),
          plant(28, [0, 0, 3, 0, 0.2], (p, x, s) => fernBush(p, x, MID_BASE + 3, vary(s, 1, 12, 16), PALM, s), { n: 2, box: 66, move: windy(1.6, 0.4) }),
          plant(28, [0.1, 0.1, 1, 0.1, 2], (p, x, s) => clump(p, x, MID_BASE - 2, vary(s, 1, 10, 14), vary(s, 2, 6, 8), SCRUB, s, { flat: true, dots: oneOf(s, 3, [GOLD, ROSE]), dotAmount: 0.1 }), { n: 3, box: 56, move: windy(1.2, 2.7) }),
          plant(54, [0.1, 0.1, 0.1, 0.3, 0.8], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 34, 50), 9, DRY, s), { box: 86 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{
      haze: 0,
      paint: (p) => {
        dunesSoil(p)
        for (const [x, w] of [[10, 130], [170, 130], [330, 130]] as const) p.life.push(motion('dust', x, 122, w, 5, '#fff2d0', { s: x }))
      },
    }],
    critters: dunesCritters,
    tiers: [
      {
        gap: [2, 1.6, 1.05, 1.7, 1.6],
        of: [
          plant(160, [0, 0, 4, 0, 0.4], (p, x, s) => patch(p, x, 190, 121, 6, PALM2, s, { speck: PALM, light: 0.2 }), { n: 3, box: 220 }),
          plant(150, [0.2, 2, 0, 0.4, 0.6], (p, x, s) => patch(p, x, 170, 121, 5, ROCK[0], s, { speck: ROCK[3], light: 0.1 }), { n: 2, box: 200 }),
          plant(150, [0.6, 0, 0, 1.6, 0.4], (p, x, s) => patch(p, x, 170, 121, 5, SAND3, s, { speck: BONE }), { n: 2, box: 200 }),
        ],
      },
      {
        gap: [2.6, 1.9, 1.3, 1.6, 1.4],
        of: [
          plant(24, [1.4, 0.8, 1, 0.8, 3], (p, x, s) => tufts(p, x, 122, 18, 4, 7, [SCRUB, STRAW], s), { n: 4, box: 46, move: windy(1.9, 0.3) }),
          plant(22, [0.5, 2.6, 0.3, 0.8, 1], (p, x, s) => pebbles(p, x, 123, 18, 3, oneOf(s, 1, [ROCK[0], ROCK[2], ROCK[3]]), s, 5), { n: 4 }),
          plant(24, [0, 0, 2.6, 0, 0.2], (p, x, s) => tufts(p, x, 122, 20, 4, 9, [PALM, REED], s), { n: 3, box: 46, move: windy(1.9, 1.6) }),
          plant(22, [0, 0, 1.8, 0, 0.6], (p, x, s) => flowers(p, x, 122, 18, 4, [ROSE, GOLD], s, 6), { n: 3, box: 42, move: windy(1.1, 1) }),
          plant(40, [0.3, 0.2, 0, 2.4, 0.2], (p, x, s) => buried(p, x - 14, Math.round(vary(s, 1, 126, 135)), vary(s, 2, 12, 18)), { n: 3, box: 66 }),
          plant(18, [0.1, 0.1, 0, 1.6, 0.1], (p, x, s) => { for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) p.put(x + (i - 1) * 8 + k, 129 + ((i * 3 + s) % 5) - (k === 0 || k === 5 ? 1 : 0), BONE[k < 3 ? 6 : 4]) }, { n: 2 }),
          plant(90, [2.4, 0.4, 0.4, 0.6, 0.5], (p, x, s) => prints(p, x, 127, 6, 13, ramp('#b87a48'), s), { n: 2, box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [3.4, 2.7, 1.9, 2.9, 2.2],
      of: [
        plant(34, [1.6, 1, 1, 1, 3], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 24, 3, 12, [ramp('#b89c4e'), SCRUB], s), { n: 3, box: 70, move: windy(2.2, 2.7) }),
        plant(34, [0.6, 3, 0.2, 1, 1], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, vary(s, 1, 12, 17), vary(s, 2, 7, 11), ROCK[2], s, { facet: 6 }), { n: 3 }),
        plant(38, [0, 0, 3, 0, 0.2], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, vary(s, 1, 13, 17), PALM2, s), { n: 2, box: 78, move: windy(1.9, 0.9) }),
        plant(46, [0.1, 0.1, 0, 2, 0], (p, x) => buried(p, x - 18, GAME_HEIGHT + 2, 22), { n: 2, box: 80 }),
      ],
    }],
  },
]
