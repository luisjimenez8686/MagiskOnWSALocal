import { GAME_HEIGHT } from '../../../game/config'
import { broadleaf } from '../../art/flora'
import { barrelCycad, coralFungus, croziers, cushion, garland, gunnera, kingFern, lichenRock, lotus, mossMound, pitchers, protea, puffballs, rushes } from '../../art/floraGround'
import { araucaria, ginkgo, palm, pandanus, plumeTree, swampCypress, tempskya, williamsonia } from '../../art/floraTrees'
import { ramp } from '../../art/Painter'
import { MID_BASE, windy } from '../../backgrounds/biomeKit'
import { BARK, BARK_RED, FERN, LEAF, LEAF_DEEP, LEAF_WARM, MOSS, STONE } from '../../backgrounds/biomes/valley'
import { HANG } from '../../backgrounds/biomes/marsh'
import { plant, pond, vary } from '../shapes'
import { sort } from './sort'
import type { Flora } from './index'

/** Lo verde: el Valle de los Helechos, la Marisma de Brea, el Dosel Primigenio y el Valle de las Magnolias. */
const GOLD = ramp('#e8b43a')
const LIME = ramp('#8fb544')
const GREY = ramp('#8a7f78')
const PALE = ramp('#8f9a52')
const PINE = ramp('#3a7a4c')
const PALM = ramp('#5f9a44')
const DATE = ramp('#e08a2c')
const SPORE = ramp('#c8623a')
const CREAM = ramp('#f2e2c0', 0.8)
const ROSE = ramp('#f0a3c0', 0.95, '#7a3a86', '#ffffff')
const RUST = ramp('#c9713c')
const LAKE = ramp('#5da6b8', 0.9, '#1c4a68', '#f2ffff')
const POOL = ramp('#4f8a7c', 0.9, '#12312f', '#e6ffe0')
const BANK = ramp('#6d7a44')
const LICHEN = ramp('#e8a03a')
const MINT = ramp('#b8c89a')
const FUCHSIA = ramp('#e8638a')
const VIOLET = ramp('#b48af0', 1, '#3a2470', '#ffffff')
const near = GAME_HEIGHT

export const VALLEY: Flora = {
  hills: [
    {
      gap: [2.2, 2.4, 3, 1.7, 2.2],
      of: [
        plant(28, [2, 0.2, 1.6, 0.3, 0.4], (p, x, s) => ginkgo(p, x, 114, vary(s, 1, 26, 34), 24, sort(s, 2, [GOLD, LIME, GOLD]), GREY, s), { box: 56, n: 3, move: windy(1, 0.6) }),
        plant(34, [0.7, 0.3, 0.2, 3, 0.2], (p, x, s) => araucaria(p, x, 114, vary(s, 1, 34, 46), PINE, BARK, s), { box: 60, n: 3, move: windy(0.8, 1.7) }),
        plant(24, [0, 0.8, 0.2, 0, 2.6], (p, x, s) => palm(p, x, 114, vary(s, 1, 26, 36), PALM, BARK, s), { box: 60, n: 3, move: windy(1.3, 2.6) }),
      ],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [2.1, 2.2, 3, 1.9, 1.9],
      of: [
        plant(58, [2.2, 0.2, 1.6, 0.2, 0.5], (p, x, s) => ginkgo(p, x, MID_BASE + 1, vary(s, 1, 58, 78), vary(s, 2, 46, 60), sort(s, 3, [GOLD, LIME, GOLD]), GREY, s, { fallen: true }), { box: 110, n: 3, move: windy(2, 0.8) }),
        plant(66, [0.7, 0.3, 0.3, 3.4, 0.1], (p, x, s) => araucaria(p, x, MID_BASE + 1, vary(s, 1, 76, 100), sort(s, 2, [PINE, LEAF_DEEP]), sort(s, 4, [BARK, BARK_RED]), s), { box: 120, n: 3, move: windy(1.5, 2.1) }),
        plant(46, [0.4, 3, 0.1, 0.2, 0.7], (p, x, s) => tempskya(p, x, MID_BASE + 1, vary(s, 1, 44, 62), sort(s, 2, [FERN, LEAF]), BARK_RED, s), { box: 84, n: 3, move: windy(1.8, 1.4) }),
        plant(52, [0, 0.6, 0.4, 0, 3], (p, x, s) => palm(p, x, MID_BASE + 1, vary(s, 1, 54, 76), PALM, BARK, s, s % 2 ? { dates: DATE } : {}), { box: 110, n: 4, move: windy(2.6, 3.2) }),
      ],
    },
    {
      gap: [2.2, 1.9, 2.5, 2.3, 1.9],
      of: [
        plant(48, [1, 3, 0.2, 0.3, 0.8], (p, x, s) => kingFern(p, x, MID_BASE + 2, vary(s, 1, 22, 32), sort(s, 2, [FERN, ramp('#7fb84a')]), s), { box: 100, n: 3, move: windy(2, 2.3) }),
        plant(40, [0.4, 0.5, 0.1, 0, 2.6], (p, x, s) => gunnera(p, x, MID_BASE + 3, vary(s, 1, 22, 30), LEAF, PALE, SPORE, s), { box: 86, n: 3, move: windy(1.4, 0.7) }),
        plant(36, [0.6, 1, 1.8, 0.8, 0.2], (p, x, s) => williamsonia(p, x, MID_BASE + 1, vary(s, 1, 28, 38), LEAF_DEEP, BARK, sort(s, 2, [CREAM, ROSE]), s), { box: 76, n: 3, move: windy(1.4, 1.9) }),
        plant(30, [0, 0.2, 0, 0, 2.6], (p, x, s) => rushes(p, x, MID_BASE + 3, vary(s, 1, 24, 32), vary(s, 2, 22, 30), LEAF, BARK, s), { box: 56, n: 3, move: windy(2, 0.2) }),
        plant(22, [1.6, 0.8, 0.3, 1.4, 0.4], (p, x, s) => mossMound(p, x, MID_BASE + 3, vary(s, 1, 16, 24), MOSS, SPORE, s), { n: 3 }),
        plant(24, [0.3, 0.2, 0.6, 2.4, 0.2], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 15), vary(s, 2, 8, 12), STONE, LICHEN, MINT, s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.6, 2.2, 2.8, 2.3, 2.3],
      of: [
        plant(20, [1, 3, 0.8, 0.3, 0.6], (p, x, s) => croziers(p, x, 124, vary(s, 1, 8, 12), FERN, s, 4), { n: 3, move: windy(1, 0.5) }),
        plant(18, [2, 0.8, 0.4, 1, 0.6], (p, x, s) => mossMound(p, x, 125, vary(s, 1, 11, 15), MOSS, SPORE, s), { n: 3 }),
        plant(20, [0.3, 0.6, 1.2, 0.6, 0.2], (p, x, s) => barrelCycad(p, x, 125, vary(s, 1, 8, 11), LEAF_DEEP, BARK, sort(s, 2, [CREAM, GOLD]), s), { box: 50, n: 3, move: windy(1, 1.6) }),
        plant(20, [0.1, 0.1, 0.4, 2.6, 0.2], (p, x, s) => lichenRock(p, x, 125, vary(s, 1, 8, 12), vary(s, 2, 5, 8), STONE, LICHEN, MINT, s), { n: 3 }),
        plant(24, [0, 0.2, 0.1, 0, 2.6], (p, x, s) => rushes(p, x, 124, 18, vary(s, 1, 12, 17), LEAF, BARK, s), { box: 44, n: 3, move: windy(1.5, 1.1) }),
      ],
    },
  ],
  near: [
    {
      gap: [3.4, 2.8, 4, 4, 3],
      of: [
        plant(50, [1, 3, 0.4, 0.3, 0.8], (p, x, s) => kingFern(p, x, near + 4, vary(s, 1, 18, 23), LEAF_DEEP, s), { box: 90, n: 2, move: windy(2.4, 1.3) }),
        plant(40, [0.6, 0.3, 0.2, 0.2, 2.6], (p, x, s) => gunnera(p, x, near + 4, vary(s, 1, 17, 22), LEAF, PALE, SPORE, s), { box: 70, n: 2, move: windy(1.8, 0.5) }),
        plant(26, [0.6, 0.2, 0.4, 2, 0.2], (p, x, s) => mossMound(p, x, near + 2, 22, MOSS, SPORE, s), { n: 2 }),
      ],
    },
  ],
}

export const MARSH: Flora = {
  hills: [
    {
      gap: [1.7, 2.6, 3, 2.2, 2],
      of: [
        plant(44, [3, 0.6, 0.3, 1.2, 0.5], (p, x, s) => swampCypress(p, x, 114, vary(s, 1, 34, 46), vary(s, 2, 30, 38), sort(s, 3, [LEAF_DEEP, RUST, LEAF_DEEP]), GREY, s), { box: 90, n: 3, move: windy(0.9, 1.2) }),
        plant(28, [0.4, 0.3, 0, 0.3, 2.6], (p, x, s) => tempskya(p, x, 114, vary(s, 1, 26, 34), FERN, BARK, s), { box: 56, n: 2, move: windy(1, 2.4) }),
      ],
    },
  ],
  mid: [
    {
      under: 2,
      gap: [1.6, 2.6, 4, 2.2, 1.9],
      of: [
        plant(66, [3, 0.5, 0.2, 1.6, 0.5], (p, x, s) => swampCypress(p, x, MID_BASE + 1, vary(s, 1, 66, 90), vary(s, 2, 54, 68), sort(s, 3, [LEAF_DEEP, LEAF_DEEP, RUST]), GREY, s, HANG), { box: 130, n: 3, move: windy(1.8, 2.2) }),
        plant(50, [2, 1.2, 0, 0.2, 0.6], (p, x, s) => pandanus(p, x, MID_BASE + 1, vary(s, 1, 42, 56), LEAF, GREY, DATE, s), { box: 90, n: 3, move: windy(2, 0.9) }),
        plant(46, [0.2, 0.2, 0, 0.4, 3], (p, x, s) => tempskya(p, x, MID_BASE + 1, vary(s, 1, 44, 60), FERN, BARK, s), { box: 84, n: 3, move: windy(1.8, 1.5) }),
      ],
    },
    {
      gap: [1.9, 1.7, 2.6, 2.5, 1.9],
      of: [
        plant(32, [0.6, 3.2, 0.2, 0.3, 0.6], (p, x, s) => rushes(p, x, MID_BASE + 3, vary(s, 1, 26, 34), vary(s, 2, 22, 32), LEAF, BARK, s), { box: 60, n: 3, move: windy(2.1, 0.4) }),
        plant(28, [0.5, 1.4, 1.8, 0.9, 1], (p, x, s) => pitchers(p, x, MID_BASE + 3, vary(s, 1, 15, 21), LIME, ramp('#b8405a'), s), { box: 60, n: 3, move: windy(1.1, 1.8) }),
        plant(70, [1.6, 1.8, 0, 0.2, 0.3], (p, x, s) => {
          pond(p, x, MID_BASE + 3, 36, 5, POOL, s, { bank: BANK, glint: '#e6ffe0' })
          lotus(p, x, MID_BASE + 2, 48, LEAF, sort(s, 2, [ROSE, CREAM]), s)
        }, { box: 100, n: 3 }),
        plant(40, [0.7, 0.3, 0, 0.1, 2.4], (p, x, s) => gunnera(p, x, MID_BASE + 3, vary(s, 1, 22, 30), LEAF_DEEP, PALE, SPORE, s), { box: 86, n: 3, move: windy(1.3, 2.7) }),
        plant(22, [0.8, 0.3, 0.6, 2, 1], (p, x, s) => mossMound(p, x, MID_BASE + 3, vary(s, 1, 16, 24), MOSS, SPORE, s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.4, 2.2, 2.8, 2.5, 2.1],
      of: [
        plant(20, [0.8, 1.4, 1.8, 0.8, 0.8], (p, x, s) => pitchers(p, x, 124, vary(s, 1, 9, 12), LIME, ramp('#b8405a'), s, 4), { box: 44, n: 3, move: windy(0.9, 1.2) }),
        plant(20, [0.6, 0.6, 0.2, 0.4, 3], (p, x, s) => croziers(p, x, 124, vary(s, 1, 8, 12), FERN, s, 4), { n: 3, move: windy(1, 0.6) }),
        plant(18, [1.4, 0.4, 0.6, 2, 1], (p, x, s) => mossMound(p, x, 125, vary(s, 1, 11, 15), MOSS, SPORE, s), { n: 3 }),
        plant(24, [0.6, 2.8, 0.1, 0.2, 0.2], (p, x, s) => rushes(p, x, 124, 18, vary(s, 1, 12, 17), LEAF, BARK, s), { box: 44, n: 3, move: windy(1.5, 2.1) }),
      ],
    },
  ],
  near: [
    {
      gap: [3, 2.8, 5, 4, 3],
      of: [
        plant(38, [0.6, 3, 0.2, 0.3, 0.3], (p, x, s) => rushes(p, x, near + 1, 30, vary(s, 1, 18, 24), LEAF_DEEP, BARK, s), { box: 60, n: 2, move: windy(2.2, 0.8) }),
        plant(40, [1.4, 0.4, 0.2, 0.6, 2.4], (p, x, s) => gunnera(p, x, near + 4, vary(s, 1, 17, 22), LEAF_DEEP, PALE, SPORE, s), { box: 70, n: 2, move: windy(1.7, 2.4) }),
      ],
    },
  ],
}

export const CANOPY: Flora = {
  hills: [
    {
      gap: [2, 1.8, 2.6, 2.4, 2],
      of: [
        plant(28, [0.6, 3, 0.4, 0.5, 0.6], (p, x, s) => tempskya(p, x, 114, vary(s, 1, 28, 40), FERN, BARK, s), { box: 60, n: 3, move: windy(1, 1.3) }),
        plant(28, [0.3, 0.2, 2.4, 0.3, 0.3], (p, x, s) => ginkgo(p, x, 114, vary(s, 1, 28, 36), 26, GOLD, GREY, s), { box: 56, n: 2, move: windy(1, 0.4) }),
        plant(44, [0.4, 0.2, 0.3, 0.2, 2.6], (p, x, s) => swampCypress(p, x, 114, vary(s, 1, 36, 46), 34, LEAF_DEEP, GREY, s), { box: 90, n: 2, move: windy(0.9, 2) }),
      ],
    },
  ],
  mid: [
    {
      under: 2,
      gap: [2.3, 1.7, 2, 2.4, 1.8],
      of: [
        plant(46, [0.8, 3, 0.3, 0.8, 0.5], (p, x, s) => tempskya(p, x, MID_BASE + 1, vary(s, 1, 50, 72), sort(s, 2, [FERN, LEAF]), BARK, s), { box: 90, n: 3, move: windy(1.7, 0.7) }),
        plant(56, [0.3, 0.2, 3, 0.2, 0.3], (p, x, s) => ginkgo(p, x, MID_BASE + 1, vary(s, 1, 56, 76), vary(s, 2, 46, 58), sort(s, 3, [GOLD, LIME]), GREY, s, { fallen: true }), { box: 106, n: 3, move: windy(1.9, 2) }),
        plant(50, [0.2, 0.3, 0.2, 0, 2.6], (p, x, s) => pandanus(p, x, MID_BASE + 1, vary(s, 1, 44, 58), LEAF, GREY, DATE, s), { box: 90, n: 3, move: windy(1.9, 1.1) }),
        // Guirnaldas en flor que caen de las copas.
        plant(46, [2.6, 1.4, 0.2, 1.4, 0.8], (p, x, s) => garland(p, x, 22, vary(s, 1, 30, 44), vary(s, 2, 26, 42), LEAF, sort(s, 3, [ROSE, GOLD, VIOLET]), s), { box: 80, n: 4, move: windy(2.4, 0.3, 22) }),
      ],
    },
    {
      gap: [2, 1.8, 2, 1.6, 2],
      of: [
        plant(48, [1.4, 3, 0.4, 0.5, 0.8], (p, x, s) => kingFern(p, x, MID_BASE + 2, vary(s, 1, 26, 38), sort(s, 2, [FERN, LEAF_WARM]), s), { box: 110, n: 3, move: windy(2, 1.9) }),
        plant(42, [1, 0.6, 0.4, 0.2, 2.6], (p, x, s) => gunnera(p, x, MID_BASE + 3, vary(s, 1, 26, 36), LEAF, PALE, SPORE, s), { box: 96, n: 3, move: windy(1.4, 0.9) }),
        plant(24, [0.5, 0.2, 0.1, 3, 0.1], (p, x, s) => coralFungus(p, x, MID_BASE + 2, vary(s, 1, 14, 22), sort(s, 2, [ramp('#f08a3a'), ramp('#e8638a'), ramp('#f2d078')]), s), { box: 56, n: 3 }),
        plant(28, [0.3, 0.2, 0.2, 2.4, 0.1], (p, x, s) => puffballs(p, x, MID_BASE + 3, vary(s, 1, 20, 30), CREAM, SPORE, s), { n: 3 }),
        plant(24, [2, 0.8, 0.6, 1, 0.6], (p, x, s) => mossMound(p, x, MID_BASE + 3, vary(s, 1, 18, 28), MOSS, SPORE, s), { n: 3 }),
        plant(70, [0, 0, 0.2, 0, 2.6], (p, x, s) => {
          pond(p, x, MID_BASE + 3, 36, 5, POOL, s, { bank: BANK, glint: '#e6ffe0' })
          lotus(p, x, MID_BASE + 2, 48, LEAF, sort(s, 2, [ROSE, CREAM]), s)
        }, { box: 100, n: 2 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.2, 2, 2.6, 1.8, 2.2],
      of: [
        plant(20, [1, 3, 0.8, 0.6, 0.8], (p, x, s) => croziers(p, x, 124, vary(s, 1, 9, 13), FERN, s, 4), { n: 3, move: windy(1, 0.5) }),
        plant(18, [2, 1, 0.6, 1, 0.8], (p, x, s) => mossMound(p, x, 125, vary(s, 1, 11, 16), MOSS, SPORE, s), { n: 3 }),
        plant(18, [0.4, 0.2, 0.1, 3, 0.1], (p, x, s) => coralFungus(p, x, 124, vary(s, 1, 8, 11), sort(s, 2, [ramp('#f08a3a'), ramp('#e8638a'), ramp('#f2d078')]), s), { box: 36, n: 3 }),
        plant(18, [0.4, 0.2, 0.2, 2, 0.2], (p, x, s) => puffballs(p, x, 125, vary(s, 1, 11, 16), CREAM, SPORE, s), { n: 2 }),
      ],
    },
  ],
  near: [
    {
      gap: [3, 2.6, 4.4, 3.4, 3],
      of: [
        plant(50, [1.4, 3, 0.6, 0.6, 0.8], (p, x, s) => kingFern(p, x, near + 4, vary(s, 1, 18, 24), LEAF_DEEP, s), { box: 90, n: 2, move: windy(2.3, 0.6) }),
        plant(40, [1, 0.4, 0.2, 0.3, 2.6], (p, x, s) => gunnera(p, x, near + 4, vary(s, 1, 18, 23), LEAF_DEEP, PALE, SPORE, s), { box: 70, n: 2, move: windy(1.7, 1.9) }),
        plant(24, [0.4, 0.2, 0, 2.4, 0], (p, x, s) => coralFungus(p, x, near + 2, vary(s, 1, 12, 16), ramp('#f08a3a'), s), { box: 50, n: 2 }),
      ],
    },
  ],
}

export const MAGNOLIA: Flora = {
  hills: [
    {
      gap: [2.4, 1.9, 2.6, 2.6, 1.8],
      of: [
        plant(28, [0.6, 2.6, 0.3, 0.2, 0.4], (p, x, s) => ginkgo(p, x, 114, vary(s, 1, 28, 36), 26, sort(s, 2, [GOLD, GOLD, LIME]), GREY, s), { box: 56, n: 3, move: windy(1, 0.9) }),
        plant(24, [0.3, 0.6, 0.6, 0.3, 2.8], (p, x, s) => plumeTree(p, x, 114, vary(s, 1, 32, 44), vary(s, 2, 16, 22), sort(s, 2, [RUST, LEAF_DEEP]), BARK_RED, s), { box: 44, n: 3, move: windy(0.8, 1.9) }),
      ],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [2.5, 1.8, 2.8, 2.3, 1.8],
      of: [
        plant(56, [0.6, 3, 0.3, 0.2, 0.4], (p, x, s) => ginkgo(p, x, MID_BASE + 1, vary(s, 1, 56, 76), vary(s, 2, 46, 58), sort(s, 3, [GOLD, GOLD, LIME]), GREY, s, { fallen: true }), { box: 106, n: 3, move: windy(1.9, 1.3) }),
        plant(44, [0.4, 0.6, 0.6, 0.3, 3], (p, x, s) => plumeTree(p, x, MID_BASE + 1, vary(s, 1, 64, 90), vary(s, 2, 32, 42), sort(s, 2, [RUST, LEAF_DEEP, RUST]), BARK_RED, s), { box: 74, n: 4, move: windy(1.6, 2.7) }),
        plant(44, [0.3, 0.1, 0.1, 2.6, 0.2], (p, x, s) => tempskya(p, x, MID_BASE + 1, vary(s, 1, 42, 58), FERN, BARK, s), { box: 80, n: 2, move: windy(1.7, 0.2) }),
        plant(46, [0, 0.4, 2, 0.1, 0.1], (p, x, s) => broadleaf(p, x, MID_BASE + 1, vary(s, 1, 40, 54), vary(s, 2, 40, 50), VIOLET, BARK, s), { box: 90, n: 2, move: windy(2, 3.1) }),
      ],
    },
    {
      gap: [1.9, 2.1, 1.8, 1.9, 2.1],
      of: [
        plant(38, [2, 1.4, 0.3, 0.3, 1], (p, x, s) => protea(p, x, MID_BASE + 2, vary(s, 1, 20, 28), LEAF_DEEP, BARK, sort(s, 2, [FUCHSIA, CREAM, ramp('#f08a5a')]), s), { box: 76, n: 4, move: windy(1.4, 0.6) }),
        plant(36, [1.4, 1, 0.1, 0.8, 0.4], (p, x, s) => williamsonia(p, x, MID_BASE + 1, vary(s, 1, 28, 38), LEAF_DEEP, BARK, ROSE, s), { box: 76, n: 3, move: windy(1.4, 2.1) }),
        plant(70, [0, 0.2, 3, 0, 0], (p, x, s) => {
          pond(p, x, MID_BASE + 3, 36, 5, LAKE, s, { bank: BANK, glint: '#f2ffff' })
          lotus(p, x, MID_BASE + 2, 48, LEAF, sort(s, 2, [ROSE, CREAM, VIOLET]), s)
        }, { box: 100, n: 3 }),
        plant(46, [0.4, 0.1, 0.3, 2.8, 0.2], (p, x, s) => kingFern(p, x, MID_BASE + 2, vary(s, 1, 22, 32), FERN, s), { box: 96, n: 2, move: windy(1.9, 1.6) }),
        plant(24, [0.6, 1, 0.2, 0.3, 2], (p, x, s) => cushion(p, x, MID_BASE + 3, vary(s, 1, 18, 26), LEAF_DEEP, sort(s, 2, [VIOLET, ROSE, CREAM]), s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.4, 2.4, 2.4, 2, 2.2],
      of: [
        plant(20, [0.4, 0.3, 0.4, 3, 0.4], (p, x, s) => croziers(p, x, 124, vary(s, 1, 8, 12), FERN, s, 4), { n: 3, move: windy(1, 1.4) }),
        plant(18, [1, 1.4, 0.3, 0.3, 2.4], (p, x, s) => cushion(p, x, 125, vary(s, 1, 11, 16), LEAF_DEEP, sort(s, 2, [VIOLET, ROSE, CREAM]), s), { n: 4 }),
        plant(24, [2, 1, 0.2, 0.2, 0.6], (p, x, s) => protea(p, x, 124, vary(s, 1, 12, 15), LEAF_DEEP, BARK, sort(s, 2, [FUCHSIA, CREAM]), s), { box: 46, n: 3, move: windy(1, 0.3) }),
        plant(24, [0, 0.1, 2.6, 0.1, 0], (p, x, s) => rushes(p, x, 124, 18, vary(s, 1, 12, 17), LEAF, BARK, s), { box: 44, n: 2, move: windy(1.5, 0.8) }),
      ],
    },
  ],
  near: [
    {
      gap: [3.2, 3.2, 3.2, 2.8, 3.4],
      of: [
        plant(40, [2.6, 1.4, 0.4, 0.3, 1], (p, x, s) => protea(p, x, near + 3, vary(s, 1, 18, 23), LEAF_DEEP, BARK, sort(s, 2, [FUCHSIA, CREAM]), s), { box: 74, n: 3, move: windy(1.8, 1.2) }),
        plant(50, [0.3, 0.3, 0.3, 2.8, 0.4], (p, x, s) => kingFern(p, x, near + 4, vary(s, 1, 18, 23), LEAF_DEEP, s), { box: 90, n: 2, move: windy(2.3, 2.2) }),
        plant(38, [0, 0.2, 2.4, 0, 0], (p, x, s) => rushes(p, x, near + 1, 30, vary(s, 1, 17, 22), LEAF_DEEP, BARK, s), { box: 60, n: 2, move: windy(2.1, 1.8) }),
      ],
    },
  ],
}
