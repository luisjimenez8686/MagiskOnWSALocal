import { GAME_HEIGHT } from '../../../game/config'
import { barrelCycad, croziers, cushion, ephedra, forkmoss, kingFern, lichenRock, lotus, mossMound, protea, rushes, samphire, seedFern, spires, welwitschia } from '../../art/floraGround'
import { araucaria, cordaites, frenelopsis, glossopteris, palm, sigillaria, tierPine } from '../../art/floraTrees'
import { ramp } from '../../art/Painter'
import { MID_BASE, windy } from '../../backgrounds/biomeKit'
import { ROCK } from '../../backgrounds/biomes/canyon'
import { ASH, BASALT, SULFUR } from '../../backgrounds/biomes/peaks'
import { BARK as OLD_BARK, FERN as OLD_FERN, LEAF as OLD_LEAF, RED } from '../../backgrounds/biomes/permian'
import { plant, pond, vary } from '../shapes'
import { sort } from './sort'
import type { Flora } from './index'

/** Lo que aguanta el sol, la sal y la ceniza: Cañón, Dunas, Cuenca Pérmica, Salar Espejo y Picos de Ceniza. */
const SAGE = ramp('#8f9a52')
const OLIVE = ramp('#7d8a3e')
const JADE = ramp('#5f9470')
const BLUE = ramp('#7a9a86')
const BARK = ramp('#8a5f42')
const RUSTY = ramp('#a85f3c')
const PALM = ramp('#7d9a4c')
const DATE = ramp('#e08a2c')
const GOLD = ramp('#f0c040')
const CORAL = ramp('#e8623f')
const CONE = ramp('#c8563a')
const CREAM = ramp('#f2e2c0', 0.8)
const PINK = ramp('#f08aac')
const LICHEN = ramp('#f0a03a')
const MINT = ramp('#c8c89a')
const WATER = ramp('#4fa8b0', 0.9, '#14506a', '#f2ffff')
const BANK = ramp('#a8864a')
const near = GAME_HEIGHT

export const CANYON: Flora = {
  hills: [
    {
      gap: [3, 2.8, 2, 3, 2.6],
      of: [
        plant(28, [1, 0.6, 2.6, 0.6, 1], (p, x, s) => frenelopsis(p, x, 115, vary(s, 1, 18, 26), sort(s, 2, [JADE, OLIVE]), BARK, s), { box: 56, n: 3, move: windy(0.6, 0.7) }),
        plant(30, [0.3, 2, 0.1, 0.4, 0.4], (p, x, s) => araucaria(p, x, 115, vary(s, 1, 28, 38), JADE, BARK, s), { box: 56, n: 2, move: windy(0.7, 1.9) }),
        plant(24, [0.2, 0, 1.6, 0.2, 0], (p, x, s) => palm(p, x, 115, vary(s, 1, 24, 32), PALM, BARK, s), { box: 56, n: 2, move: windy(1.1, 2.8) }),
      ],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [2.8, 2.6, 2, 3, 2.5],
      of: [
        plant(48, [1.2, 0.8, 2.8, 0.7, 1.4], (p, x, s) => frenelopsis(p, x, MID_BASE + 1, vary(s, 1, 30, 48), sort(s, 2, [JADE, OLIVE, BLUE]), sort(s, 4, [BARK, RUSTY]), s), { box: 90, n: 4, move: windy(1, 1.4) }),
        plant(46, [0.4, 0, 1.8, 0.4, 0.1], (p, x, s) => palm(p, x, MID_BASE + 1, vary(s, 1, 44, 62), PALM, BARK, s, s % 2 ? { dates: DATE } : {}), { box: 96, n: 3, move: windy(2, 0.4) }),
        plant(58, [0.4, 2.4, 0, 0.3, 0.5], (p, x, s) => araucaria(p, x, MID_BASE + 1, vary(s, 1, 56, 76), JADE, RUSTY, s), { box: 100, n: 2, move: windy(1.2, 2.5) }),
      ],
    },
    {
      gap: [2.4, 2.6, 1.7, 2.6, 2.2],
      of: [
        plant(26, [1, 1, 2, 0.8, 1], (p, x, s) => ephedra(p, x, MID_BASE + 2, vary(s, 1, 14, 21), SAGE, CONE, s), { box: 54, n: 3, move: windy(1.2, 0.9) }),
        plant(34, [0.4, 0.3, 2, 0.2, 0.6], (p, x, s) => protea(p, x, MID_BASE + 2, vary(s, 1, 18, 25), OLIVE, BARK, sort(s, 2, [CORAL, GOLD, PINK]), s), { box: 70, n: 3, move: windy(1.2, 2.2) }),
        plant(30, [0.8, 0.6, 1.4, 0.8, 0.4], (p, x, s) => barrelCycad(p, x, MID_BASE + 2, vary(s, 1, 12, 17), JADE, BARK, sort(s, 2, [CREAM, GOLD]), s), { box: 70, n: 3, move: windy(1.1, 1.6) }),
        plant(24, [1.6, 1.8, 0.2, 1.4, 1], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 15), vary(s, 2, 7, 11), sort(s, 3, [ROCK[0], ROCK[3]]), LICHEN, MINT, s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.8, 2.8, 2, 2.8, 2.5],
      of: [
        plant(18, [1, 0.8, 2, 0.8, 1.2], (p, x, s) => ephedra(p, x, 124, vary(s, 1, 8, 12), SAGE, CONE, s), { box: 40, n: 3, move: windy(0.9, 0.5) }),
        plant(18, [0.6, 0.4, 1.8, 0.8, 0.4], (p, x, s) => cushion(p, x, 125, vary(s, 1, 10, 15), OLIVE, sort(s, 2, [GOLD, PINK, CORAL]), s), { n: 4 }),
        plant(20, [1.4, 1.8, 0.2, 1.2, 0.8], (p, x, s) => lichenRock(p, x, 125, vary(s, 1, 8, 11), vary(s, 2, 5, 7), sort(s, 3, [ROCK[0], ROCK[3]]), LICHEN, MINT, s), { n: 3 }),
      ],
    },
  ],
  near: [
    {
      gap: [4, 4, 2.8, 4.4, 3.4],
      of: [
        plant(28, [1, 0.8, 1.6, 0.6, 1.4], (p, x, s) => ephedra(p, x, near + 2, vary(s, 1, 14, 18), SAGE, CONE, s), { box: 56, n: 2, move: windy(1.6, 1.1) }),
        plant(38, [0.4, 0.2, 2, 0.1, 0.4], (p, x, s) => protea(p, x, near + 3, vary(s, 1, 17, 21), OLIVE, BARK, sort(s, 2, [CORAL, GOLD]), s), { box: 70, n: 2, move: windy(1.6, 2.6) }),
      ],
    },
  ],
}

export const DUNES: Flora = {
  hills: [
    {
      gap: [4, 3.4, 1.4, 4, 2.4],
      of: [
        plant(24, [0.2, 0.1, 4, 0.1, 0.3], (p, x, s) => {
          palm(p, x - 5, 115, vary(s, 1, 24, 34), PALM, BARK, s)
          palm(p, x + 7, 116, vary(s, 2, 18, 26), PALM, BARK, s + 5)
        }, { box: 70, n: 3, move: windy(1.2, 0.8) }),
        plant(28, [0.3, 0.8, 0.2, 0.2, 2.6], (p, x, s) => frenelopsis(p, x, 115, vary(s, 1, 16, 24), sort(s, 2, [OLIVE, BLUE]), BARK, s), { box: 56, n: 2, move: windy(0.6, 1.5) }),
      ],
    },
  ],
  mid: [
    {
      gap: [5.4, 3.4, 1.35, 5, 2.2],
      of: [
        plant(48, [0.1, 0.1, 4, 0, 0.3], (p, x, s) => palm(p, x, MID_BASE + 1, vary(s, 1, 50, 78), PALM, BARK, s, s % 3 ? { dates: DATE } : {}), { box: 112, n: 5, move: windy(2.4, 0.9) }),
        plant(46, [0.2, 0.7, 0.4, 0.2, 2.4], (p, x, s) => frenelopsis(p, x, MID_BASE + 1, vary(s, 1, 28, 44), sort(s, 2, [OLIVE, BLUE, JADE]), sort(s, 4, [BARK, RUSTY]), s), { box: 86, n: 3, move: windy(0.9, 1.8) }),
        plant(50, [1.4, 0.7, 0, 1.4, 1.4], (p, x, s) => welwitschia(p, x, MID_BASE + 3, vary(s, 1, 32, 46), sort(s, 2, [SAGE, JADE]), BARK, CONE, s), { box: 110, n: 4, move: windy(0.6, 2.2) }),
      ],
    },
    {
      gap: [4.8, 3, 1.5, 4.4, 1.9],
      of: [
        plant(26, [0.8, 1, 0.5, 0.7, 2.4], (p, x, s) => ephedra(p, x, MID_BASE + 2, vary(s, 1, 14, 21), SAGE, CONE, s), { box: 54, n: 3, move: windy(1.2, 0.3) }),
        plant(30, [0.1, 1, 0.9, 0.8, 1], (p, x, s) => barrelCycad(p, x, MID_BASE + 2, vary(s, 1, 12, 16), JADE, BARK, sort(s, 2, [CREAM, GOLD]), s), { box: 66, n: 3, move: windy(1, 2.7) }),
        plant(30, [0, 0, 3, 0, 0], (p, x, s) => rushes(p, x, MID_BASE + 3, vary(s, 1, 22, 30), vary(s, 2, 18, 26), OLIVE, BARK, s), { box: 54, n: 3, move: windy(1.9, 1.3) }),
        plant(74, [0, 0, 2.4, 0, 0], (p, x, s) => {
          pond(p, x, MID_BASE + 3, 38, 5, WATER, s, { bank: BANK, glint: '#f2ffff' })
          lotus(p, x, MID_BASE + 2, 48, PALM, sort(s, 2, [PINK, CREAM]), s)
        }, { box: 104, n: 2 }),
      ],
    },
  ],
  ground: [
    {
      gap: [4.4, 3, 1.9, 4, 2],
      of: [
        plant(18, [0.6, 0.8, 0.6, 0.6, 2], (p, x, s) => ephedra(p, x, 124, vary(s, 1, 8, 12), SAGE, CONE, s), { box: 40, n: 3, move: windy(0.9, 1.7) }),
        plant(18, [0.5, 0.5, 2, 0.4, 1.2], (p, x, s) => cushion(p, x, 125, vary(s, 1, 10, 15), OLIVE, sort(s, 2, [PINK, GOLD, CREAM]), s), { n: 4 }),
        plant(30, [1.8, 0.8, 0, 1.4, 1], (p, x, s) => welwitschia(p, x, 126, vary(s, 1, 20, 26), SAGE, BARK, CONE, s), { box: 70, n: 3, move: windy(0.5, 0.6) }),
        plant(24, [0, 0, 2.2, 0, 0], (p, x, s) => rushes(p, x, 124, 18, vary(s, 1, 11, 16), OLIVE, BARK, s), { box: 44, n: 2, move: windy(1.4, 2.3) }),
      ],
    },
  ],
  near: [
    {
      gap: [8, 6, 2.6, 7, 3.4],
      of: [
        plant(44, [1.6, 0.6, 0, 1.2, 1.2], (p, x, s) => welwitschia(p, x, near + 2, vary(s, 1, 32, 40), SAGE, BARK, CONE, s), { box: 100, n: 2, move: windy(0.8, 1.4) }),
        plant(36, [0, 0, 2.6, 0, 0], (p, x, s) => rushes(p, x, near + 1, 28, vary(s, 1, 17, 22), OLIVE, BARK, s), { box: 58, n: 2, move: windy(2, 0.7) }),
        plant(28, [0.6, 1, 0.4, 0.6, 1.8], (p, x, s) => ephedra(p, x, near + 2, vary(s, 1, 14, 18), SAGE, CONE, s), { box: 56, n: 2, move: windy(1.6, 2.9) }),
      ],
    },
  ],
}

const SECOND = ramp('#d0603a')

export const PERMIAN: Flora = {
  hills: [
    {
      gap: [1.8, 2, 3.2, 2.4, 2.8],
      of: [
        plant(26, [2, 1.6, 0.4, 1, 0.5], (p, x, s) => glossopteris(p, x, 114, vary(s, 1, 28, 38), vary(s, 2, 18, 24), sort(s, 2, [OLD_LEAF, SECOND]), OLD_BARK, s, { second: SECOND }), { box: 52, n: 4, move: windy(0.9, 0.7) }),
        plant(28, [2.4, 0.4, 0.1, 0.2, 0.2], (p, x, s) => sigillaria(p, x, 114, vary(s, 1, 32, 44), OLD_FERN, OLD_BARK, s, RUSTY), { box: 60, n: 2, move: windy(1, 2) }),
        plant(24, [0.2, 0.2, 0.2, 2.6, 0.5], (p, x, s) => tierPine(p, x, 114, vary(s, 1, 26, 36), vary(s, 2, 16, 20), JADE, OLD_BARK, s), { box: 44, n: 2, move: windy(0.8, 1.2) }),
      ],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [1.7, 1.8, 3, 2.2, 2.6],
      of: [
        plant(50, [2, 1.4, 0.5, 1, 0.6], (p, x, s) => glossopteris(p, x, MID_BASE + 1, vary(s, 1, 54, 78), vary(s, 2, 36, 48), sort(s, 3, [OLD_LEAF, ramp('#a8a03c'), SECOND]), OLD_BARK, s, { second: sort(s, 4, [SECOND, ramp('#e0a03a')]), fallen: true }), { box: 92, n: 4, move: windy(1.8, 1.2) }),
        plant(50, [2.6, 0.6, 0.1, 0.3, 0.2], (p, x, s) => sigillaria(p, x, MID_BASE + 1, vary(s, 1, 62, 88), OLD_FERN, OLD_BARK, s, RUSTY), { box: 100, n: 3, move: windy(1.6, 2.4) }),
        plant(50, [0.8, 2.2, 0.1, 0.4, 0.2], (p, x, s) => cordaites(p, x, MID_BASE + 1, vary(s, 1, 54, 74), vary(s, 2, 34, 44), OLD_LEAF, BARK, s), { box: 104, n: 3, move: windy(2, 0.5) }),
        plant(42, [0.2, 0.2, 0.3, 2.8, 0.6], (p, x, s) => tierPine(p, x, MID_BASE + 1, vary(s, 1, 46, 66), vary(s, 2, 30, 40), JADE, OLD_BARK, s), { box: 72, n: 3, move: windy(1.4, 2.9) }),
      ],
    },
    {
      gap: [1.9, 1.8, 2.3, 2.3, 2.3],
      of: [
        plant(38, [2, 2, 0.4, 0.8, 0.6], (p, x, s) => seedFern(p, x, MID_BASE + 2, vary(s, 1, 24, 34), sort(s, 2, [OLD_FERN, OLD_LEAF]), OLD_BARK, GOLD, s), { box: 74, n: 4, move: windy(1.6, 1.7) }),
        plant(24, [0.6, 0.6, 2, 0.7, 1.6], (p, x, s) => forkmoss(p, x, MID_BASE + 3, vary(s, 1, 18, 26), vary(s, 2, 12, 17), OLD_LEAF, GOLD, s), { n: 3, move: windy(0.8, 0.4) }),
        plant(30, [0.3, 2.4, 0.3, 0.2, 0.2], (p, x, s) => rushes(p, x, MID_BASE + 3, vary(s, 1, 22, 30), vary(s, 2, 22, 30), ramp('#7f9a58'), RUSTY, s), { box: 54, n: 3, move: windy(1.8, 2.1) }),
        plant(24, [0.4, 0.2, 1.2, 2, 1.6], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 15), vary(s, 2, 7, 11), sort(s, 3, [RED[1], RED[3]]), LICHEN, MINT, s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.2, 2.1, 2.5, 2.5, 2.4],
      of: [
        plant(18, [0.8, 0.8, 2.2, 0.8, 1.8], (p, x, s) => forkmoss(p, x, 124, vary(s, 1, 12, 17), vary(s, 2, 8, 11), OLD_LEAF, GOLD, s), { n: 4, move: windy(0.6, 0.9) }),
        plant(20, [1.8, 1.6, 0.3, 0.6, 0.4], (p, x, s) => croziers(p, x, 124, vary(s, 1, 8, 12), OLD_FERN, s, 4), { n: 3, move: windy(1, 1.5) }),
        plant(24, [1.4, 1, 0.2, 0.4, 0.2], (p, x, s) => seedFern(p, x, 124, vary(s, 1, 13, 17), OLD_FERN, OLD_BARK, GOLD, s), { box: 46, n: 2, move: windy(1.1, 2.6) }),
      ],
    },
  ],
  near: [
    {
      gap: [2.8, 2.6, 4, 3.8, 3.8],
      of: [
        plant(40, [2.4, 1.4, 0.3, 0.8, 0.5], (p, x, s) => seedFern(p, x, near + 3, vary(s, 1, 20, 25), OLD_LEAF, OLD_BARK, GOLD, s), { box: 74, n: 2, move: windy(1.8, 0.8) }),
        plant(36, [0.3, 2.6, 0.3, 0.1, 0.1], (p, x, s) => rushes(p, x, near + 1, 30, vary(s, 1, 18, 23), ramp('#7f9a58'), RUSTY, s), { box: 60, n: 2, move: windy(2, 2.5) }),
        plant(26, [0.3, 0.2, 2, 1, 1.8], (p, x, s) => forkmoss(p, x, near + 1, 22, vary(s, 1, 13, 16), OLD_LEAF, GOLD, s), { box: 50, n: 2, move: windy(0.9, 1.6) }),
      ],
    },
  ],
}

const FLAME = ramp('#e8606e', 0.8, '#7a3a6a', '#ffe8e0')
const PLUM = ramp('#c07ab8', 0.8, '#5a3a8a', '#ffeafa')
const TANGER = ramp('#f0a468', 0.8, '#8a4a6a', '#fff4e0')
const BRINE = ramp('#a9b886', 0.8, '#5a6a8a', '#ffffe8')
const SILVER = ramp('#9ab8a8', 0.85, '#4a5a8a', '#f6fff4')
const SILVER2 = ramp('#b4c49a', 0.85, '#5a5a8a', '#fffff0')
const ASHEN = ramp('#a08a90', 0.9, '#4a3a6a')

export const SALT: Flora = {
  hills: [
    {
      gap: [7, 7, 9, 4.4, 2.8],
      of: [plant(28, [0.6, 0.5, 0.1, 1.2, 3], (p, x, s) => frenelopsis(p, x, 115, vary(s, 1, 16, 24), sort(s, 2, [SILVER, SILVER2]), ASHEN, s), { box: 56, n: 3, move: windy(0.6, 0.9) })],
    },
  ],
  mid: [
    {
      gap: [6, 5.4, 9, 4, 2.7],
      of: [
        plant(46, [0.6, 0.5, 0.1, 1.2, 3], (p, x, s) => frenelopsis(p, x, MID_BASE + 1, vary(s, 1, 28, 44), sort(s, 2, [SILVER, SILVER2]), ASHEN, s), { box: 86, n: 4, move: windy(0.9, 1.5) }),
        plant(24, [0.5, 0.6, 0.1, 0.8, 2.2], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 15), vary(s, 2, 7, 11), ramp('#a89aa8'), LICHEN, MINT, s), { n: 3 }),
      ],
    },
    {
      gap: [2.6, 2.8, 3.4, 1.6, 2],
      of: [
        plant(36, [1.4, 0.8, 1, 3, 1], (p, x, s) => samphire(p, x, MID_BASE + 4, vary(s, 1, 26, 38), vary(s, 2, 10, 15), BRINE, sort(s, 3, [FLAME, PLUM, TANGER]), s), { box: 66, n: 5, move: windy(0.6, 0.4) }),
        plant(24, [0.6, 0.6, 0.2, 1.2, 1.6], (p, x, s) => cushion(p, x, MID_BASE + 3, vary(s, 1, 16, 24), SILVER2, sort(s, 2, [PINK, CREAM]), s), { n: 3 }),
        plant(22, [0.8, 0.4, 0.8, 0.8, 0.8], (p, x, s) => forkmoss(p, x, MID_BASE + 3, vary(s, 1, 16, 22), vary(s, 2, 10, 14), SILVER, TANGER, s), { n: 3, move: windy(0.7, 1.8) }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.8, 3, 3.6, 1.8, 2.3],
      of: [
        plant(24, [1.4, 0.8, 1, 3, 1], (p, x, s) => samphire(p, x, 125, vary(s, 1, 14, 22), vary(s, 2, 6, 9), BRINE, sort(s, 3, [FLAME, PLUM, TANGER]), s), { box: 44, n: 5, move: windy(0.5, 1.1) }),
        plant(18, [0.4, 0.5, 0.2, 1, 1.8], (p, x, s) => cushion(p, x, 125, vary(s, 1, 10, 14), SILVER2, sort(s, 2, [PINK, CREAM]), s), { n: 3 }),
      ],
    },
  ],
  near: [
    {
      gap: [4.6, 5, 6, 2.6, 3.4],
      of: [plant(38, [1.2, 0.8, 1, 3, 1.2], (p, x, s) => samphire(p, x, near + 2, vary(s, 1, 28, 36), vary(s, 2, 12, 15), BRINE, sort(s, 3, [FLAME, PLUM, TANGER]), s), { box: 66, n: 4, move: windy(0.9, 0.6) })],
    },
  ],
}

const FRESH = ramp('#6fae3e', 1, '#123028')
const FIRE = ramp('#d84a9a', 1, '#4a1450', '#ffe3f2')
const SPORE = ramp('#c8623a')

export const PEAKS: Flora = {
  hills: [
    {
      gap: [3.6, 2, 5, 4, 2.6],
      of: [
        plant(24, [0.8, 1, 0.1, 0.4, 2.4], (p, x, s) => tierPine(p, x, 116, vary(s, 1, 24, 34), vary(s, 2, 14, 19), JADE, BARK, s), { box: 44, n: 3, move: windy(0.8, 0.6) }),
        plant(26, [0.3, 2.4, 0.1, 0.1, 0.4], (p, x, s) => spires(p, x, 116, 24, vary(s, 1, 10, 15), FRESH, FIRE, s), { box: 44, n: 2, move: windy(1, 1.7) }),
      ],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [3.2, 2.2, 6, 4, 2.3],
      of: [
        plant(42, [0.9, 1.4, 0, 0.3, 2.6], (p, x, s) => tierPine(p, x, MID_BASE + 1, vary(s, 1, 44, 66), vary(s, 2, 28, 38), JADE, BARK, s), { box: 72, n: 3, move: windy(1.3, 1) }),
        plant(44, [0.4, 1.4, 0, 0.3, 0.8], (p, x, s) => frenelopsis(p, x, MID_BASE + 1, vary(s, 1, 26, 38), OLIVE, BARK, s), { box: 80, n: 2, move: windy(0.9, 2.3) }),
      ],
    },
    {
      gap: [2.2, 1.35, 3.2, 2.4, 1.9],
      of: [
        plant(34, [0.6, 3, 0, 0.2, 0.8], (p, x, s) => spires(p, x, MID_BASE + 2, vary(s, 1, 24, 34), vary(s, 2, 15, 23), FRESH, FIRE, s), { box: 60, n: 4, move: windy(1.5, 0.5) }),
        plant(24, [0.5, 2.4, 0.1, 0.2, 0.8], (p, x, s) => croziers(p, x, MID_BASE + 2, vary(s, 1, 12, 17), FRESH, s, 5), { n: 3, move: windy(1, 1.9) }),
        plant(40, [0.4, 1.8, 0, 0.1, 0.8], (p, x, s) => kingFern(p, x, MID_BASE + 2, vary(s, 1, 16, 23), FRESH, s), { box: 76, n: 2, move: windy(1.6, 2.7) }),
        plant(24, [2, 0.5, 0.8, 1.2, 2.2], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 16), vary(s, 2, 8, 12), sort(s, 3, [BASALT, ASH]), sort(s, 4, [LICHEN, SULFUR]), MINT, s), { n: 4 }),
        plant(22, [1.4, 1.2, 0, 0.3, 1.2], (p, x, s) => mossMound(p, x, MID_BASE + 3, vary(s, 1, 16, 23), ramp('#8fae3e'), SPORE, s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.4, 1.6, 3.4, 2.8, 2.1],
      of: [
        plant(22, [0.6, 3, 0.1, 0.2, 0.8], (p, x, s) => spires(p, x, 124, vary(s, 1, 14, 19), vary(s, 2, 9, 13), FRESH, FIRE, s), { box: 40, n: 4, move: windy(1.1, 1.4) }),
        plant(18, [0.6, 2.6, 0.2, 0.3, 1], (p, x, s) => croziers(p, x, 124, vary(s, 1, 8, 11), FRESH, s, 4), { n: 3, move: windy(0.9, 0.2) }),
        plant(20, [2, 0.5, 0.8, 1.2, 2], (p, x, s) => lichenRock(p, x, 125, vary(s, 1, 8, 12), vary(s, 2, 5, 8), sort(s, 3, [BASALT, ASH]), sort(s, 4, [LICHEN, SULFUR]), MINT, s), { n: 4 }),
      ],
    },
  ],
  near: [
    {
      gap: [4, 2.4, 6, 5, 3.4],
      of: [
        plant(36, [0.5, 3, 0, 0.1, 0.8], (p, x, s) => spires(p, x, near + 1, 28, vary(s, 1, 16, 21), FRESH, FIRE, s), { box: 60, n: 3, move: windy(1.9, 0.9) }),
        plant(26, [1.6, 0.6, 0.6, 0.8, 1.8], (p, x, s) => lichenRock(p, x, near + 2, vary(s, 1, 12, 16), vary(s, 2, 8, 11), BASALT, LICHEN, MINT, s), { n: 2 }),
      ],
    },
  ],
}
