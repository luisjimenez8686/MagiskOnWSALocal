import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { broadleaf, cycad, fernBush, mushroom, treeFern } from '../../art/flora'
import { waterfall } from '../../art/geo'
import { clump, conifer, mass, rock, tuft } from '../../art/nature'
import { ramp } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { valleyCritters } from '../../backgrounds/critters'
import { BARK, BARK_RED, FALL, FERN, LEAF, LEAF_DEEP, LEAF_WARM, MOSS, STONE, valleySoil } from '../../backgrounds/biomes/valley'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { copse, flowers, log, oneOf, patch, peak, pebbles, pinery, plant, pond, prints, stump, tufts, vary } from '../shapes'

const MONT = ramp('#8d9aa6', 0.95, '#3a4a78')
const SLOPE = ramp('#6f9a68', 0.8)
const WOOD = [ramp('#4c8a44'), ramp('#5f9a48'), ramp('#3d7a4a'), ramp('#79a648')] as const
const FERN2 = ramp('#6fae3e')
const LAKE = ramp('#5da6b8', 0.9, '#1c4a68', '#f2ffff')
const REED = ramp('#8fae4c')
const CAT = ramp('#7a4c2a')
const PINK = ramp('#f083ac')
const GOLD = ramp('#f4c23c')
const WHITE = ramp('#f2f4ff', 0.6)
const BLUE = ramp('#7a9cf0')
const PINE = ramp('#3a7a4c')

/** Valle de los Helechos. Zonas: arboleda, helechal, claro, roquedo y ribera. */
export const VALLEY_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.5,
    base: [{ haze: 0.5, paint: (p) => mass(p, 0, W, (x) => 98 + wave(x, [4, 2, 1], [2, 5, 0]), GROUND_Y, SLOPE, { relief: 20, seed: 3 }) }],
    tiers: [
      {
        gap: [0.62, 0.7, 0.95, 0.5, 0.9],
        of: [
          plant(230, [2, 1.4, 1, 2, 1], (p, x, s) => peak(p, x, vary(s, 1, 200, 270), vary(s, 2, 40, 58), 112, MONT, s, { facet: 12, moss: SLOPE, relief: 26, gully: 0.35 }), { box: 300, n: 3 }),
          plant(190, [1, 2, 2, 0.4, 2], (p, x, s) => peak(p, x, vary(s, 1, 170, 230), vary(s, 2, 22, 32), 114, SLOPE, s, { sharp: 0.75, rough: 0.12, relief: 24 }), { box: 260 }),
          plant(110, [0.3, 0.2, 0, 2, 0.3], (p, x, s) => peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 50, 66), 112, MONT, s, { sharp: 0.6, facet: 9, moss: SLOPE, relief: 18, gully: 0.5 }), { box: 150, n: 3 }),
          // Meseta con sus dos saltos de agua.
          plant(240, [1, 1, 0, 0, 1], (p, x, s) => {
            peak(p, x, 240, 50, 112, MONT, s, { flat: 0.62, sharp: 0.8, rough: 0.05, facet: 11, moss: SLOPE, gully: 0.55, relief: 22 })
            for (const dx of [-24, 30]) waterfall(p, x + dx, 66 + (dx > 0 ? 3 : 0), 108, dx > 0 ? 8 : 5, FALL, s + dx)
            p.life.push(motion('mist', x - 44, 100, 96, 9, '#f2fbff', { s: 3 }))
          }, { few: 3, box: 290 }),
          // Dos cuernos gemelos de roca.
          plant(150, [0, 1, 1, 1, 0], (p, x, s) => {
            peak(p, x + 26, 90, 48, 112, MONT, s + 3, { sharp: 0.5, facet: 9, moss: SLOPE, gully: 0.5 })
            peak(p, x - 24, 96, 66, 112, MONT, s, { sharp: 0.5, facet: 9, moss: SLOPE, gully: 0.5 })
          }, { few: 2, box: 200 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.25,
    base: [{ haze: 0.25, paint: (p) => mass(p, 0, W, (x) => 105 + wave(x, [3, 3, 1], [2, 7, 0]), GROUND_Y, ramp('#4f8444', 0.9), { relief: 22, seed: 8 }) }],
    tiers: [
      { gap: [0.8, 0.8, 0.9, 0.7, 1.2], of: [plant(200, [1, 1, 1, 1, 1], (p, x, s) => peak(p, x, vary(s, 1, 180, 250), vary(s, 2, 10, 22), 116, oneOf(s, 3, [ramp('#4f8444', 0.9), ramp('#5f9348', 0.9)]), s, { sharp: 0.7, rough: 0.1, relief: 20 }), { box: 270, n: 3 })] },
      {
        gap: [0.55, 0.8, 2.4, 1.3, 1],
        of: [
          plant(60, [3, 1, 1, 0.8, 1.4], (p, x, s) => copse(p, x, vary(s, 1, 48, 74), 112, vary(s, 2, 7, 10), vary(s, 3, 13, 23), WOOD, s), { box: 110, n: 4, move: windy(1, 1.4) }),
          plant(26, [0.6, 0.4, 1.4, 0.3, 0.4], (p, x, s) => broadleaf(p, x, 113, vary(s, 1, 26, 36), vary(s, 2, 24, 32), oneOf(s, 3, [LEAF, LEAF_WARM, LEAF_DEEP]), BARK, s), { box: 60, n: 3, move: windy(1, 0.4) }),
          plant(26, [0.3, 3, 0.4, 0.3, 0.8], (p, x, s) => {
            treeFern(p, x - 5, 113, vary(s, 1, 24, 34), FERN, BARK_RED, s)
            treeFern(p, x + 8, 114, vary(s, 2, 16, 24), FERN2, BARK_RED, s + 3)
          }, { box: 64, n: 3, move: windy(1.2, 2.2) }),
          plant(44, [0.4, 0.1, 0, 2, 0.1], (p, x, s) => pinery(p, x, 36, 113, vary(s, 1, 26, 34), 5, [PINE], BARK, s), { box: 84, n: 3, move: windy(1, 3.1) }),
          plant(46, [0, 0, 0.2, 2.4, 0.2], (p, x, s) => {
            rock(p, x - 6, 115, vary(s, 1, 15, 21), vary(s, 2, 18, 30), STONE, s, { cap: MOSS, facet: 6 })
            rock(p, x + 13, 115, 11, vary(s, 3, 10, 17), STONE, s + 5, { cap: MOSS, facet: 5 })
          }, { box: 80, n: 3 }),
          plant(120, [0, 0.3, 0.2, 0, 2.2], (p, x, s) => pond(p, x, 114, vary(s, 1, 44, 62), 6, LAKE, s, { bank: ramp('#6f8a4a'), glint: '#f2ffff' }), { box: 150 }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.1,
    base: [{ haze: 0.1, paint: (p) => mass(p, 0, W, (x) => 113 + wave(x, [2.4, 3, 2], [1.4, 8, 0]), GAME_HEIGHT, ramp('#5b8f3c'), { relief: 12, seed: 14 }) }],
    tiers: [
      // Agua y peñas, detrás de los árboles.
      {
        gap: [5, 5, 4, 1.15, 1.25],
        of: [
          plant(180, [0, 0.2, 0.2, 0, 3], (p, x, s) => {
            pond(p, x, 123, vary(s, 1, 74, 96), 9, LAKE, s, { bank: ramp('#6d7a44'), glint: '#f2ffff' })
            tufts(p, x - 74, 123, 26, 4, 18, [REED], s, { head: CAT, spread: 0.3 })
            tufts(p, x + 78, 123, 22, 3, 15, [REED], s + 4, { head: CAT, spread: 0.3 })
            for (const dx of [-30, -8, 26]) p.rect(x + dx, 119 + (dx & 1), 6, 1, [126, 178, 88])
          }, { box: 230 }),
          plant(74, [1, 0.6, 0.6, 4, 0.4], (p, x, s) => {
            rock(p, x - 10, MID_BASE + 2, vary(s, 1, 20, 28), vary(s, 2, 26, 44), STONE, s, { cap: MOSS, facet: 9 })
            rock(p, x + 17, MID_BASE + 2, vary(s, 3, 14, 20), vary(s, 4, 16, 28), STONE, s + 7, { cap: MOSS, facet: 8 })
          }, { n: 4 }),
          plant(56, [0.6, 0.5, 0.2, 2, 0.4], (p, x, s) => rock(p, x, MID_BASE + 2, vary(s, 1, 15, 22), vary(s, 2, 36, 58), STONE, s, { cap: MOSS, facet: 8, sharp: 1.7 }), { n: 3 }),
          // Peña con su salto de agua.
          plant(110, [0.5, 0.6, 0, 1, 0.8], (p, x, s) => {
            rock(p, x - 22, MID_BASE + 2, 30, 52, STONE, s, { cap: MOSS, facet: 10 })
            rock(p, x + 22, MID_BASE + 2, 26, 44, STONE, s + 3, { cap: MOSS, facet: 9 })
            waterfall(p, x + 1, 84, 119, 9, FALL, s)
            pond(p, x + 3, 122, 34, 5, LAKE, s, { glint: '#f2ffff' })
            p.life.push(motion('mist', x - 28, 110, 60, 8, '#f2fbff', { s: 4 }))
          }, { few: 4, box: 170 }),
        ],
      },
      // Los árboles grandes.
      {
        gap: [0.72, 1.1, 2.7, 1.9, 1.7],
        of: [
          plant(62, [3, 0.4, 0.8, 0.8, 0.8], (p, x, s) => broadleaf(p, x, MID_BASE, vary(s, 1, 66, 90), vary(s, 2, 54, 72), LEAF, BARK, s), { box: 124, n: 3, move: windy(2.4) }),
          plant(56, [1.8, 0.3, 1, 0.2, 0.8], (p, x, s) => broadleaf(p, x, MID_BASE, vary(s, 1, 56, 76), vary(s, 2, 50, 64), LEAF_WARM, BARK, s, s % 2 ? { dots: GOLD, dotAmount: 0.06 } : {}), { box: 116, n: 3, move: windy(2.4, 1.2) }),
          plant(48, [1.8, 0.6, 0.2, 0.7, 0.5], (p, x, s) => broadleaf(p, x, MID_BASE, vary(s, 1, 48, 64), vary(s, 2, 42, 54), LEAF_DEEP, BARK, s), { box: 104, move: windy(2.2, 2.6) }),
          plant(40, [0.5, 4, 0.4, 0.3, 1.6], (p, x, s) => treeFern(p, x, MID_BASE, vary(s, 1, 54, 82), oneOf(s, 2, [FERN, FERN2]), BARK_RED, s), { box: 110, n: 4, move: windy(3.2, 1.9) }),
          plant(38, [0.3, 0.1, 0.1, 2.4, 0.1], (p, x, s) => conifer(p, x, MID_BASE + 1, vary(s, 1, 58, 86), vary(s, 2, 28, 38), PINE, BARK, s), { box: 70, n: 3, move: windy(1.8, 0.7) }),
          plant(44, [0, 0.6, 0.1, 0.1, 2.4], (p, x, s) => {
            // Sauce de la ribera: copa baja que cae sobre el agua.
            broadleaf(p, x, MID_BASE, vary(s, 1, 50, 62), 60, ramp('#8fb24a'), BARK, s)
            for (let i = 0; i < 9; i++) tuft(p, x - 26 + i * 6.5, 92 + (i % 3) * 3, 1, 1, REED, s + i)
          }, { box: 116, move: windy(3, 3.3) }),
        ],
      },
      // Lo que crece debajo.
      {
        gap: [0.95, 0.72, 1, 1.15, 1],
        of: [
          plant(30, [2, 3.4, 0.6, 0.7, 1.2], (p, x, s) => fernBush(p, x, MID_BASE + 2, vary(s, 1, 14, 20), oneOf(s, 2, [FERN, ramp('#7fb84a')]), s), { n: 4, box: 76, move: windy(1.8, 3.6) }),
          plant(26, [1.4, 0.5, 1.6, 0.6, 0.6], (p, x, s) => clump(p, x, MID_BASE - 3, vary(s, 1, 11, 15), vary(s, 2, 7, 10), LEAF, s, { flat: true, dots: oneOf(s, 3, [PINK, WHITE, GOLD]), dotAmount: 0.09 }), { n: 3, box: 60, move: windy(1.6, 0.8) }),
          plant(30, [0.3, 1.2, 0.5, 0.6, 0.6], (p, x, s) => cycad(p, x, MID_BASE + 1, vary(s, 1, 26, 38), ramp('#4f9a58'), ramp('#8a6a44'), s), { n: 3, box: 80, move: windy(1.6, 2.4) }),
          plant(26, [0.2, 0.3, 4, 0.8, 0.8], (p, x, s) => {
            tufts(p, x, MID_BASE + 2, 22, 4, 12, [ramp('#8dbb4c'), ramp('#a8c45a')], s)
            flowers(p, x, MID_BASE + 1, 26, 5, [PINK, GOLD, WHITE, BLUE], s, 11)
          }, { n: 4, box: 60, move: windy(1.7, 1.1) }),
          plant(56, [0.9, 0.3, 0.2, 0.2, 0.4], (p, x, s) => log(p, x, MID_BASE + 1, vary(s, 1, 40, 58), vary(s, 2, 9, 13), BARK, s, MOSS), { box: 90 }),
          plant(20, [0.4, 0.1, 0.4, 0.1, 0.1], (p, x, s) => stump(p, x, MID_BASE + 1, vary(s, 1, 8, 12), vary(s, 2, 7, 12), BARK, s)),
          plant(34, [0.2, 0.2, 0.5, 2, 0.3], (p, x, s) => pebbles(p, x, MID_BASE + 2, 26, 3, STONE, s, 9, MOSS), { n: 3 }),
          plant(26, [0, 0.4, 0, 0, 2.4], (p, x, s) => tufts(p, x, MID_BASE + 3, 20, 3, 24, [REED], s, { head: CAT, spread: 0.3 }), { n: 3, box: 60, move: windy(3, 2.9) }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => valleySoil(p) }],
    critters: valleyCritters,
    tiers: [
      {
        gap: [1.5, 2.2, 1.3, 1.4, 1.5],
        of: [
          plant(150, [2, 0, 0, 0, 0], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#8a6a3a'), s, { speck: ramp('#c98a3a') }), { box: 200 }),
          plant(170, [0, 0, 2, 0, 0.3], (p, x, s) => patch(p, x, 190, 121, 5, ramp('#8dbb4c'), s, { speck: oneOf(s, 1, [PINK, WHITE, GOLD]) }), { box: 210, n: 3 }),
          plant(150, [0, 0, 0, 2, 0.2], (p, x, s) => patch(p, x, 170, 121, 6, ramp('#9a9488'), s, { speck: STONE }), { box: 200 }),
          plant(150, [0, 0.5, 0, 0, 2], (p, x, s) => patch(p, x, 170, 121, 7, ramp('#6a4c34'), s, { light: 0 }), { box: 200 }),
        ],
      },
      {
        gap: [2, 1.7, 1.5, 2, 1.9],
        of: [
          plant(26, [1, 1, 2, 0.8, 1], (p, x, s) => tufts(p, x, 122, 20, 4, 8, [ramp('#6fa63c'), ramp('#8dbb4c')], s), { n: 4, box: 50, move: windy(1.7, 0.7) }),
          plant(24, [0.5, 0.4, 3, 0.3, 0.6], (p, x, s) => flowers(p, x, 122, 22, 5, [PINK, GOLD, WHITE, BLUE], s, 6), { n: 5, box: 46, move: windy(1.1, 1.7) }),
          plant(20, [0.8, 2.6, 0.2, 0.2, 0.8], (p, x, s) => fernBush(p, x, 123, vary(s, 1, 7, 10), FERN, s), { n: 3, box: 46, move: windy(1.4, 2.9) }),
          plant(22, [0.3, 0.2, 0.3, 2.6, 0.5], (p, x, s) => pebbles(p, x, 123, 18, 3, STONE, s, 4.5), { n: 4 }),
          plant(18, [1.8, 0.7, 0.1, 0, 0.2], (p, x, s) => {
            mushroom(p, x - 3, 123, vary(s, 1, 6, 9), 7, oneOf(s, 2, [ramp('#d9683e'), ramp('#c99a5a')]), ramp('#efe4cc', 0.8), s, ramp('#fff8e8', 0.5))
            mushroom(p, x + 4, 124, vary(s, 3, 4, 6), 5, oneOf(s, 2, [ramp('#d9683e'), ramp('#c99a5a')]), ramp('#efe4cc', 0.8), s + 2)
          }, { n: 3 }),
          plant(40, [0.9, 0.2, 0.2, 0.1, 0.4], (p, x, s) => log(p, x, 124, vary(s, 1, 22, 34), 5, BARK, s, MOSS)),
          plant(90, [0.3, 0.5, 0.4, 0.1, 1], (p, x, s) => prints(p, x, 128, 6, 13, ramp('#a0784e'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [
      {
        gap: [2.6, 1.9, 2.6, 2.8, 2.3],
        of: [
          plant(46, [1.6, 3, 0.5, 0.5, 1], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, vary(s, 1, 13, 18), ramp('#3f7a34'), s), { n: 3, box: 80, move: windy(2, 2.4) }),
          plant(34, [1, 1, 2, 1, 0.8], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 24, 3, 12, [ramp('#4f8a34')], s), { n: 3, box: 70, move: windy(2, 1.1) }),
          plant(40, [0.2, 0.2, 0.3, 2.4, 0.3], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, vary(s, 1, 12, 18), vary(s, 2, 8, 13), STONE, s, { cap: MOSS, facet: 6 }), { n: 3 }),
          plant(34, [0, 0.3, 0, 0, 2.6], (p, x, s) => tufts(p, x, GAME_HEIGHT + 2, 22, 3, 17, [ramp('#6a8a3a')], s, { head: CAT, spread: 0.3 }), { n: 3, box: 70, move: windy(2.8, 3.1) }),
          plant(36, [0.3, 0.2, 2, 0.1, 0.4], (p, x, s) => flowers(p, x, GAME_HEIGHT, 30, 6, [PINK, GOLD, WHITE], s, 13), { n: 3, box: 60, move: windy(1.6, 0.6) }),
        ],
      },
    ],
  },
]
