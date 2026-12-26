import { GAME_HEIGHT } from '../../../game/config'
import { coralFungus, cotton, cushion, dwarfWillow, forkmoss, kingFern, lanterns, lichenRock, mossMound, puffballs } from '../../art/floraGround'
import { barrelSponge, pillarCoral, rudists, sargassum, seaGrapes, seaLily, seaPen, tableCoral, weed, whips } from '../../art/floraReef'
import { plumeTree } from '../../art/floraTrees'
import { ramp, rgb, type Ramp } from '../../art/Painter'
import { MID_BASE, tide, windy } from '../../backgrounds/biomeKit'
import { BARK, SNOW, STONE } from '../../backgrounds/biomes/frost'
import { ORANGE, PINK, PURPLE, TEAL, WHITE, YELLOW } from '../../backgrounds/biomes/lagoon'
import { motion } from '../../Motion'
import { plant, vary } from '../shapes'
import { sort } from './sort'
import type { Flora } from './index'

/** Los mundos aparte: la Meseta Helada, la Laguna de Coral y la Sima Geotérmica. */
const near = GAME_HEIGHT
const LARCH = ramp('#e0a83a')
const LARCH2 = ramp('#c98a34')
const HEATH = ramp('#7f9a62', 0.9)
const AUTUMN = ramp('#c8563a')
const AUTUMN2 = ramp('#d98a3a')
const SEDGE = ramp('#a9a868', 0.9)
const FLUFF = ramp('#f4f2ec', 0.7, '#7a86b0')
const SAXI = ramp('#b478e0', 1, '#3a2070', '#ffffff')
const ROSY = ramp('#f07aa8', 1, '#5a2060', '#ffffff')
const LICHEN = ramp('#e8932a')
const MINT = ramp('#b8c89a')
const MOSS = ramp('#7a9a5a')
const TIP = ramp('#c8623a')

export const FROST: Flora = {
  hills: [
    {
      gap: [1.8, 3.6, 5, 2.8, 2],
      of: [plant(24, [2, 0.6, 0.1, 1, 2], (p, x, s) => {
        plumeTree(p, x - 6, 114, vary(s, 1, 26, 36), 16, sort(s, 3, [LARCH, LARCH2]), BARK, s, { snow: SNOW })
        plumeTree(p, x + 8, 115, vary(s, 2, 20, 28), 13, LARCH, BARK, s + 5, { snow: SNOW })
      }, { box: 60, n: 4, move: windy(0.8, 1.1) })],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [1.9, 4, 6, 3, 2],
      of: [plant(42, [2.4, 0.7, 0.1, 1, 2.2], (p, x, s) => plumeTree(p, x, MID_BASE + 2, vary(s, 1, 46, 72), vary(s, 2, 26, 36), sort(s, 3, [LARCH, LARCH2, LARCH]), BARK, s, { snow: SNOW }), { box: 70, n: 5, move: windy(1.4, 0.6) })],
    },
    {
      gap: [1.8, 1.9, 2.4, 1.6, 1.6],
      of: [
        plant(34, [1.4, 1, 0.1, 1.6, 2.4], (p, x, s) => dwarfWillow(p, x, MID_BASE + 3, vary(s, 1, 24, 36), sort(s, 2, [AUTUMN, AUTUMN2, AUTUMN]), BARK, FLUFF, s), { box: 64, n: 4, move: windy(0.8, 1.6) }),
        plant(26, [0.8, 2.2, 1.2, 0.4, 0.6], (p, x, s) => cotton(p, x, MID_BASE + 3, vary(s, 1, 18, 26), vary(s, 2, 11, 16), SEDGE, FLUFF, s), { box: 50, n: 4, move: windy(1.6, 0.3) }),
        plant(24, [0.6, 1.2, 0.8, 2, 0.6], (p, x, s) => cushion(p, x, MID_BASE + 4, vary(s, 1, 16, 25), HEATH, sort(s, 2, [SAXI, ROSY, FLUFF]), s), { n: 4 }),
        plant(24, [0.6, 0.6, 0.6, 2.6, 0.9], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 16), vary(s, 2, 8, 12), STONE, sort(s, 4, [LICHEN, ramp('#d8d04a')]), MINT, s), { n: 4 }),
        plant(22, [1.6, 0.2, 0.2, 0.8, 1.6], (p, x, s) => mossMound(p, x, MID_BASE + 4, vary(s, 1, 15, 22), MOSS, TIP, s), { n: 3 }),
      ],
    },
  ],
  ground: [
    {
      gap: [2.2, 2.1, 2.6, 1.9, 1.9],
      of: [
        plant(18, [0.8, 1.2, 0.8, 2, 0.8], (p, x, s) => cushion(p, x, 126, vary(s, 1, 10, 15), HEATH, sort(s, 2, [SAXI, ROSY, FLUFF]), s), { n: 5 }),
        plant(20, [0.8, 2, 1, 0.4, 0.6], (p, x, s) => cotton(p, x, 124, vary(s, 1, 13, 18), vary(s, 2, 7, 10), SEDGE, FLUFF, s), { box: 38, n: 4, move: windy(1.2, 1.4) }),
        plant(24, [1.4, 0.8, 0.1, 1, 2.2], (p, x, s) => dwarfWillow(p, x, 125, vary(s, 1, 16, 22), sort(s, 2, [AUTUMN, AUTUMN2]), BARK, FLUFF, s), { box: 44, n: 3, move: windy(0.6, 2.2) }),
        plant(20, [0.4, 0.4, 0.6, 2.4, 0.8], (p, x, s) => lichenRock(p, x, 125, vary(s, 1, 8, 12), vary(s, 2, 5, 8), STONE, LICHEN, MINT, s), { n: 3 }),
      ],
    },
  ],
  near: [
    {
      gap: [3, 2.8, 3.8, 2.8, 2.6],
      of: [
        plant(30, [0.8, 2.4, 1, 0.4, 0.6], (p, x, s) => cotton(p, x, near + 1, 26, vary(s, 1, 14, 18), SEDGE, FLUFF, s), { box: 54, n: 3, move: windy(2, 0.7) }),
        plant(38, [1.4, 0.8, 0.1, 1.6, 2.4], (p, x, s) => dwarfWillow(p, x, near + 2, vary(s, 1, 28, 36), sort(s, 2, [AUTUMN, AUTUMN2]), BARK, FLUFF, s), { box: 66, n: 2, move: windy(1, 1.8) }),
      ],
    },
  ],
}

const RED = ramp('#b83a4a', 1, '#2a1448', '#ffd8d0')
const GREEN = ramp('#6fa83a', 1, '#0f3f44', '#f0ffc0')
const LIME = ramp('#8ad04a', 1, '#0f4a4a', '#f4ffc8')
const SHELL = ramp('#d8b088', 1, '#4a3a6a', '#fff4e0')
const SPONGE = ramp('#c8606e', 1, '#3a1a58', '#ffe0d8')
const WRACK = ramp('#c89a2a', 1, '#3a3a3a', '#fff2a8')
const LILIES: readonly [Ramp, ...Ramp[]] = [ORANGE, PINK, YELLOW, PURPLE, WHITE]
const TINTS: readonly [Ramp, ...Ramp[]] = [PURPLE, TEAL, PINK, YELLOW, ORANGE]

export const LAGOON: Flora = {
  hills: [
    {
      gap: [2.2, 1.8, 2, 1.7, 2.6],
      of: [
        plant(28, [0.8, 1, 1.2, 2.6, 1], (p, x, s) => {
          seaLily(p, x - 7, 114, vary(s, 1, 22, 32), sort(s, 2, LILIES), WHITE, s)
          seaLily(p, x + 7, 115, vary(s, 3, 16, 24), sort(s, 4, LILIES), WHITE, s + 3)
        }, { box: 60, n: 4, move: tide(1.3, 0.8) }),
        plant(32, [0.2, 2.4, 0.3, 0.9, 0], (p, x, s) => tableCoral(p, x, 115, vary(s, 1, 24, 32), vary(s, 2, 12, 17), sort(s, 3, TINTS), WHITE, s), { box: 60, n: 3 }),
        plant(28, [0.2, 1.4, 1.2, 0.6, 0.2], (p, x, s) => rudists(p, x, 115, vary(s, 1, 12, 17), SHELL, PINK, s), { box: 50, n: 2 }),
      ],
    },
  ],
  mid: [
    {
      under: 1,
      gap: [2.2, 1.7, 1.9, 1.6, 2.4],
      of: [
        plant(34, [1, 1.2, 1.4, 2.8, 1.4], (p, x, s) => seaLily(p, x, MID_BASE + 3, vary(s, 1, 36, 58), sort(s, 2, LILIES), sort(s, 3, [WHITE, SHELL]), s), { box: 76, n: 5, move: tide(2.4, 1.6) }),
        plant(52, [0.1, 3, 0.3, 1, 0], (p, x, s) => tableCoral(p, x, MID_BASE + 3, vary(s, 1, 42, 56), vary(s, 2, 20, 32), sort(s, 3, TINTS), WHITE, s), { box: 90, n: 4 }),
        plant(40, [0.3, 1.8, 2, 0.8, 0.2], (p, x, s) => rudists(p, x, MID_BASE + 3, vary(s, 1, 20, 30), SHELL, sort(s, 2, [PINK, TEAL, PURPLE]), s), { box: 74, n: 4 }),
        plant(38, [0.1, 2, 0.2, 1, 0], (p, x, s) => pillarCoral(p, x, MID_BASE + 3, vary(s, 1, 28, 42), sort(s, 2, [YELLOW, TEAL, ORANGE]), s), { box: 70, n: 3 }),
      ],
    },
    {
      gap: [1.7, 1.6, 1.8, 1.7, 2],
      of: [
        plant(26, [0.5, 0.5, 2.8, 0.4, 0.8], (p, x, s) => seaPen(p, x, MID_BASE + 3, vary(s, 1, 20, 32), sort(s, 2, [ORANGE, PURPLE, PINK]), WHITE, s), { box: 48, n: 4, move: tide(1.6, 0.4) }),
        plant(34, [2.6, 1, 0.5, 1, 0.8], (p, x, s) => weed(p, x, MID_BASE + 3, vary(s, 1, 16, 25), sort(s, 2, [RED, GREEN, RED]), s), { box: 66, n: 4, move: tide(1.9, 2.1) }),
        plant(28, [0.6, 1.4, 0.5, 2.2, 1], (p, x, s) => barrelSponge(p, x, MID_BASE + 3, vary(s, 1, 14, 22), vary(s, 2, 15, 24), sort(s, 3, [SPONGE, PURPLE, YELLOW]), s), { box: 50, n: 4 }),
        plant(34, [0.3, 1.8, 0.2, 2, 0.5], (p, x, s) => whips(p, x, MID_BASE + 3, vary(s, 1, 24, 36), sort(s, 3, [PURPLE, YELLOW, RED]), WHITE, s), { box: 66, n: 4, move: tide(1.8, 3) }),
        plant(32, [1, 0.8, 2, 0.3, 0.2], (p, x, s) => seaGrapes(p, x, MID_BASE + 4, vary(s, 1, 22, 32), LIME, s), { box: 50, n: 3, move: tide(0.8, 1.2) }),
        // Sargazo a la deriva cerca de la superficie.
        plant(80, [2, 0.5, 0.8, 0.2, 0], (p, x, s) => sargassum(p, x, vary(s, 1, 32, 42), vary(s, 2, 34, 52), WRACK, s), { box: 90, n: 3, move: tide(1, 1.4) }),
      ],
    },
  ],
  ground: [
    {
      gap: [2, 1.9, 2, 2, 2.4],
      of: [
        plant(20, [0.5, 0.6, 2.4, 0.4, 0.8], (p, x, s) => seaPen(p, x, 125, vary(s, 1, 11, 16), sort(s, 2, [ORANGE, PURPLE, PINK]), WHITE, s), { box: 34, n: 4, move: tide(1.1, 0.9) }),
        plant(24, [1, 0.8, 1.8, 0.3, 0.2], (p, x, s) => seaGrapes(p, x, 125, vary(s, 1, 15, 22), LIME, s), { box: 38, n: 3, move: tide(0.6, 2.4) }),
        plant(24, [2.2, 1, 0.5, 0.8, 0.8], (p, x, s) => weed(p, x, 125, vary(s, 1, 9, 13), sort(s, 2, [RED, GREEN]), s, 6), { box: 44, n: 4, move: tide(1.3, 1.7) }),
        plant(18, [0.4, 1.2, 0.5, 2, 1], (p, x, s) => barrelSponge(p, x, 126, vary(s, 1, 8, 11), vary(s, 2, 8, 12), sort(s, 3, [SPONGE, PURPLE, YELLOW]), s), { n: 3 }),
        plant(24, [0.2, 1.4, 1.2, 0.8, 0.2], (p, x, s) => rudists(p, x, 125, vary(s, 1, 10, 13), SHELL, PINK, s, 4), { box: 40, n: 3 }),
      ],
    },
  ],
  near: [
    {
      gap: [2.8, 2.8, 3, 3, 3.6],
      of: [
        plant(36, [2.4, 1, 0.5, 0.8, 0.8], (p, x, s) => weed(p, x, near + 2, vary(s, 1, 18, 23), sort(s, 2, [RED, GREEN]), s), { box: 66, n: 3, move: tide(2.2, 0.7) }),
        plant(26, [0.6, 0.8, 1.6, 2, 1.2], (p, x, s) => seaLily(p, x, near + 2, vary(s, 1, 24, 30), sort(s, 2, LILIES), WHITE, s), { box: 50, n: 3, move: tide(2.2, 2.6) }),
        plant(30, [0.2, 1.6, 1.2, 0.8, 0.2], (p, x, s) => rudists(p, x, near + 2, vary(s, 1, 15, 19), SHELL, PINK, s, 4), { box: 50, n: 2 }),
      ],
    },
  ],
}

const CAVE = ramp('#3f6a72', 1, '#0c1830', '#d8fff8')
const CYAN = ramp('#38dcec', 1, '#0a3a6e', '#f4ffff')
const VIOLET = ramp('#b07af8', 1, '#2a1060', '#fdf0ff')
const AMBER = ramp('#ffb03a', 1, '#6a2418', '#fff8d0')
const MIST = ramp('#cfc4e4', 0.9, '#3f3068', '#ffffff')
type Light = readonly [Ramp, string]
const GLOWS: readonly [Light, ...Light[]] = [[CYAN, '#38e0f0'], [VIOLET, '#b080ff'], [AMBER, '#ffb84a']]
const DARK_FERN = ramp('#3f8a84', 1, '#0a1c34', '#d8fff0')
const DARK_MOSS = ramp('#4a8a7a', 1, '#0c1830', '#c8ffe8')

export const RIFT: Flora = {
  hills: [
    {
      gap: [2, 2, 2.8, 4.4, 2.3],
      of: [
        plant(26, [1.6, 1.6, 0.6, 0.1, 1.2], (p, x, s) => void lanterns(p, x, 115, vary(s, 1, 20, 30), CAVE, sort(s, 2, GLOWS)[0], s, 4), {
          box: 60, n: 4, move: windy(0.8, 0.9),
          glow: (p, x, s) => p.glow(x, 115 - vary(s, 1, 20, 30) * 0.7, 22, 15, rgb(sort(s, 2, GLOWS)[1]), 0.42),
        }),
        plant(24, [2, 0.3, 0.6, 0, 0.8], (p, x, s) => puffballs(p, x, 116, vary(s, 1, 18, 26), MIST, VIOLET, s), { n: 2 }),
      ],
    },
  ],
  mid: [
    {
      gap: [1.9, 1.8, 2.6, 4, 2.1],
      of: [
        plant(38, [1.6, 1.8, 0.7, 0.1, 1.4], (p, x, s) => void lanterns(p, x, MID_BASE + 2, vary(s, 1, 26, 42), CAVE, sort(s, 2, GLOWS)[0], s, 4 + (s % 2)), {
          box: 90, n: 5, move: windy(1.3, 0.5),
          glow: (p, x, s) => {
            const h = vary(s, 1, 26, 42)
            p.glow(x, MID_BASE - h * 0.72, h * 0.95, h * 0.55, rgb(sort(s, 2, GLOWS)[1]), 0.4)
            p.life.push(motion('glow', x, MID_BASE - h * 0.7, h * 2, h * 1.4, sort(s, 2, GLOWS)[1], { s: s % 7 }))
          },
        }),
        plant(42, [1, 0.8, 0.5, 0, 1], (p, x, s) => kingFern(p, x, MID_BASE + 3, vary(s, 1, 18, 28), DARK_FERN, s), { box: 86, n: 3, move: windy(1.4, 2.4), glow: (p, x) => p.glow(x, MID_BASE - 8, 26, 12, rgb('#4af0d0'), 0.16) }),
        plant(34, [2.6, 0.2, 0.4, 0, 0.8], (p, x, s) => puffballs(p, x, MID_BASE + 4, vary(s, 1, 26, 40), MIST, sort(s, 2, [VIOLET, CYAN]), s), { n: 3 }),
        plant(26, [2, 0.5, 1.2, 0.3, 1.2], (p, x, s) => coralFungus(p, x, MID_BASE + 3, vary(s, 1, 15, 24), sort(s, 2, [ramp('#f08a5a'), VIOLET, ramp('#f0d078')]), s), { box: 60, n: 4 }),
      ],
    },
    {
      gap: [1.8, 1.7, 1.9, 2.8, 1.7],
      of: [
        plant(26, [1, 2.2, 1, 0.2, 1.4], (p, x, s) => forkmoss(p, x, MID_BASE + 4, vary(s, 1, 18, 26), vary(s, 2, 11, 16), CAVE, sort(s, 3, GLOWS)[0], s), {
          box: 46, n: 4, move: windy(0.7, 1.5), glow: (p, x, s) => p.glow(x, MID_BASE - vary(s, 2, 11, 16) * 0.75, 15, 6, rgb(sort(s, 3, GLOWS)[1]), 0.36),
        }),
        plant(24, [1.6, 0.6, 1.4, 0.4, 1.6], (p, x, s) => mossMound(p, x, MID_BASE + 4, vary(s, 1, 16, 25), DARK_MOSS, CYAN, s), { n: 3, glow: (p, x) => p.glow(x, MID_BASE - 6, 13, 7, rgb('#38e0f0'), 0.24) }),
      ],
    },
  ],
  ground: [
    {
      gap: [2, 2, 2.2, 3, 2],
      of: [
        plant(18, [1, 2, 1, 0.3, 1.4], (p, x, s) => forkmoss(p, x, 125, vary(s, 1, 12, 17), vary(s, 2, 7, 10), CAVE, sort(s, 3, GLOWS)[0], s), {
          n: 4, move: windy(0.5, 1), glow: (p, x, s) => p.glow(x, 125 - vary(s, 2, 7, 10) * 0.8, 10, 4, rgb(sort(s, 3, GLOWS)[1]), 0.36),
        }),
        plant(18, [2, 0.4, 1, 0.2, 1], (p, x, s) => coralFungus(p, x, 125, vary(s, 1, 8, 12), sort(s, 2, [ramp('#f08a5a'), VIOLET, ramp('#f0d078')]), s), { box: 36, n: 3 }),
        plant(18, [2, 0.3, 0.4, 0, 0.8], (p, x, s) => puffballs(p, x, 126, vary(s, 1, 11, 16), MIST, VIOLET, s), { n: 2 }),
        plant(18, [1.2, 0.8, 1.2, 0.3, 1.6], (p, x, s) => mossMound(p, x, 126, vary(s, 1, 10, 15), DARK_MOSS, CYAN, s), { n: 2 }),
      ],
    },
  ],
  near: [
    {
      gap: [3.8, 3.8, 4.4, 6, 3.8],
      of: [
        plant(32, [1.4, 1.8, 0.6, 0.1, 1.2], (p, x, s) => void lanterns(p, x, near + 2, vary(s, 1, 22, 28), CAVE, sort(s, 2, GLOWS)[0], s, 4), {
          box: 60, n: 3, move: windy(1.4, 1.9), glow: (p, x, s) => p.glow(x, near - vary(s, 1, 22, 28) * 0.66, 20, 12, rgb(sort(s, 2, GLOWS)[1]), 0.36),
        }),
        plant(28, [2.2, 0.3, 1, 0.1, 1], (p, x, s) => coralFungus(p, x, near + 2, vary(s, 1, 14, 19), VIOLET, s), { box: 54, n: 2 }),
      ],
    },
  ],
}
