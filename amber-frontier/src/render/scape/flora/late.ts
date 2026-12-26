import { GAME_HEIGHT } from '../../../game/config'
import { glassSponge, tubeWorms } from '../../art/floraDeep'
import { coralFungus, croziers, dwarfWillow, kingFern, lichenRock, lotus, mossMound, protea, puffballs, rushes } from '../../art/floraGround'
import { barrelSponge, rudists, seaLily, seaPen, whips } from '../../art/floraReef'
import { plumeTree, swampCypress, tierPine } from '../../art/floraTrees'
import { ramp } from '../../art/Painter'
import { MID_BASE, tide, windy } from '../../backgrounds/biomeKit'
import { AMBER, CRUST, CYAN, ember, GLASSES, PLUME, ROSE, STALK, VIOLET } from '../../backgrounds/biomes/deep'
import { BARK, COPPER, CRIMSON, GINKGO, PALE_BARK, PINE, RUSSET, STONE, STRAW } from '../../backgrounds/biomes/golden'
import { plant, vary } from '../shapes'
import { sort } from './sort'
import type { Flora } from './index'

/** Las dos islas más nuevas: el Bosque Dorado (coníferas y flores del Cretácico en otoño) y el Jardín Abisal. */
const near = GAME_HEIGHT
const MOSS = ramp('#8a9a44')
const SPORE = ramp('#e8623f')
const LICHEN = ramp('#f0a03a')
const MINT = ramp('#c8c89a')
const CREAM = ramp('#f6ead0', 0.8)
const WINE = ramp('#a83a5c', 1, '#3a1438', '#ffd0d8')
const PAD = ramp('#9a9a48')
const FERN = ramp('#c89a3e', 1, '#4a2c24', '#fff0a8')
const HANG = ramp('#c8a468')

/** Zonas: ginkgos, secuoyas, lago, claro y peñas. */
export const GOLDEN: Flora = {
  hills: [
    {
      gap: [2.4, 2.2, 1.6, 2.6, 2],
      of: [
        plant(44, [0.4, 0.6, 2.8, 0.4, 0.3], (p, x, s) => swampCypress(p, x, 114, vary(s, 1, 34, 46), vary(s, 2, 30, 38), sort(s, 3, [RUSSET, COPPER]), PALE_BARK, s), { box: 90, n: 3, move: windy(0.9, 1.6) }),
        plant(26, [0.6, 1.4, 0.6, 1, 2.2], (p, x, s) => plumeTree(p, x, 114, vary(s, 1, 30, 42), vary(s, 2, 16, 21), sort(s, 3, [GINKGO, PINE, COPPER]), BARK, s), { box: 46, n: 3, move: windy(0.8, 2.4) }),
      ],
    },
  ],
  mid: [
    {
      gap: [2.6, 2.3, 1.5, 2.2, 1.9],
      of: [
        plant(64, [0.3, 0.4, 3, 0.4, 0.2], (p, x, s) => swampCypress(p, x, MID_BASE + 1, vary(s, 1, 62, 86), vary(s, 2, 52, 66), sort(s, 3, [RUSSET, COPPER, RUSSET]), PALE_BARK, s, HANG), { box: 130, n: 3, move: windy(1.7, 1.3) }),
        plant(42, [0.6, 1.4, 0.4, 0.8, 2.4], (p, x, s) => plumeTree(p, x, MID_BASE + 1, vary(s, 1, 58, 84), vary(s, 2, 30, 40), sort(s, 3, [GINKGO, COPPER, PINE]), BARK, s), { box: 74, n: 4, move: windy(1.5, 0.7) }),
        plant(42, [0.4, 0.3, 0.4, 0.8, 2.4], (p, x, s) => tierPine(p, x, MID_BASE + 1, vary(s, 1, 44, 62), vary(s, 2, 28, 38), PINE, BARK, s), { box: 72, n: 2, move: windy(1.3, 2.9) }),
      ],
    },
    {
      gap: [1.7, 1.4, 1.5, 1.5, 1.5],
      of: [
        plant(46, [0.8, 2.6, 0.5, 0.3, 0.6], (p, x, s) => kingFern(p, x, MID_BASE + 2, vary(s, 1, 20, 30), sort(s, 2, [FERN, RUSSET]), s), { box: 98, n: 3, move: windy(1.9, 2.2) }),
        plant(24, [1.4, 2.2, 0.3, 0.3, 0.4], (p, x, s) => coralFungus(p, x, MID_BASE + 2, vary(s, 1, 12, 19), sort(s, 2, [COPPER, CREAM, WINE]), s), { box: 54, n: 3 }),
        plant(34, [0.4, 0.2, 0.8, 1.6, 2], (p, x, s) => dwarfWillow(p, x, MID_BASE + 3, vary(s, 1, 24, 34), sort(s, 2, [CRIMSON, WINE, CRIMSON]), BARK, CREAM, s), { box: 64, n: 3, move: windy(0.8, 1.2) }),
        plant(30, [0, 0.2, 2.8, 0.3, 0], (p, x, s) => rushes(p, x, MID_BASE + 3, vary(s, 1, 24, 32), vary(s, 2, 22, 32), STRAW, BARK, s), { box: 58, n: 3, move: windy(2, 0.4) }),
        plant(24, [0.4, 0.3, 0.3, 2.4, 0.5], (p, x, s) => protea(p, x, MID_BASE + 2, vary(s, 1, 18, 26), MOSS, BARK, sort(s, 3, [WINE, CRIMSON, CREAM]), s), { box: 48, n: 3, move: windy(1.2, 3.2) }),
        plant(24, [0.4, 0.4, 0.5, 0.4, 2.4], (p, x, s) => lichenRock(p, x, MID_BASE + 3, vary(s, 1, 10, 15), vary(s, 2, 8, 12), STONE, LICHEN, MINT, s), { n: 3 }),
        plant(50, [0, 0, 1.8, 0, 0], (p, x, s) => lotus(p, x, MID_BASE + 2, 48, PAD, sort(s, 2, [WINE, CREAM]), s), { box: 80, n: 2 }),
      ],
    },
  ],
  ground: [
    {
      gap: [1.8, 1.5, 1.8, 1.8, 1.7],
      of: [
        plant(18, [1, 2.4, 0.4, 0.3, 0.5], (p, x, s) => croziers(p, x, 124, vary(s, 1, 8, 12), FERN, s, 4), { n: 3, move: windy(1, 0.9) }),
        plant(18, [1.4, 1.8, 0.4, 0.3, 0.8], (p, x, s) => mossMound(p, x, 125, vary(s, 1, 11, 16), MOSS, SPORE, s), { n: 3 }),
        plant(18, [1.4, 1, 0.3, 0.8, 0.4], (p, x, s) => puffballs(p, x, 125, vary(s, 1, 10, 15), CREAM, BARK, s), { n: 2 }),
        plant(24, [0.2, 0.2, 0.6, 2, 2], (p, x, s) => dwarfWillow(p, x, 125, vary(s, 1, 15, 21), sort(s, 2, [CRIMSON, WINE]), BARK, CREAM, s), { box: 44, n: 3, move: windy(0.6, 2) }),
        plant(24, [0, 0.1, 2.6, 0.2, 0], (p, x, s) => rushes(p, x, 124, 18, vary(s, 1, 12, 17), STRAW, BARK, s), { box: 44, n: 2, move: windy(1.5, 2.6) }),
        plant(20, [0.3, 0.3, 0.6, 0.4, 2.2], (p, x, s) => lichenRock(p, x, 125, vary(s, 1, 8, 11), vary(s, 2, 5, 8), STONE, LICHEN, MINT, s), { n: 3 }),
      ],
    },
  ],
  near: [
    {
      gap: [2.8, 2.6, 2.6, 2.8, 2.8],
      of: [
        plant(48, [0.8, 2.6, 0.5, 0.3, 0.5], (p, x, s) => kingFern(p, x, near + 4, vary(s, 1, 17, 22), FERN, s), { box: 90, n: 2, move: windy(2.2, 1.1) }),
        plant(26, [1.6, 1.2, 0.3, 0.4, 0.4], (p, x, s) => coralFungus(p, x, near + 2, vary(s, 1, 12, 16), sort(s, 2, [COPPER, WINE]), s), { box: 50, n: 2 }),
        plant(38, [0, 0.2, 2.6, 0.4, 0], (p, x, s) => rushes(p, x, near + 1, 30, vary(s, 1, 17, 22), STRAW, BARK, s), { box: 60, n: 2, move: windy(2.1, 1.9) }),
        plant(36, [0.3, 0.2, 0.4, 2, 2.2], (p, x, s) => dwarfWillow(p, x, near + 2, vary(s, 1, 26, 34), sort(s, 2, [CRIMSON, WINE]), BARK, CREAM, s), { box: 66, n: 2, move: windy(1, 0.3) }),
      ],
    },
  ],
}

const CLAM = ramp('#a8b0c4', 0.95, '#2c386c', '#ffffff')
const SPONGE = ramp('#8f7ac8', 1, '#231a5c', '#f0e8ff')

/** Zonas: lirios, esponjas, huesos, paredones y filtraciones. */
export const DEEP: Flora = {
  hills: [
    {
      gap: [2.2, 2, 2.2, 1.9, 2],
      of: [
        plant(24, [1, 0.6, 0.6, 2.4, 0.5], (p, x, s) => whips(p, x, 115, vary(s, 1, 18, 28), sort(s, 2, [CYAN, ROSE, AMBER]), STALK, s, 6), { box: 50, n: 3, move: tide(1.2, 2.2) }),
        plant(24, [0.4, 0.4, 0.3, 0.4, 2.6], (p, x, s) => tubeWorms(p, x, 116, vary(s, 1, 13, 19), STALK, PLUME, s), { box: 44, n: 3 }),
        plant(20, [0.8, 1.6, 1.8, 0.6, 0.4], (p, x, s) => barrelSponge(p, x, 116, vary(s, 1, 9, 14), vary(s, 2, 10, 16), SPONGE, s), { n: 3 }),
      ],
    },
  ],
  mid: [
    {
      gap: [1.6, 1.6, 1.6, 1.6, 1.6],
      of: [
        plant(34, [0.8, 0.6, 0.6, 2.6, 0.5], (p, x, s) => whips(p, x, MID_BASE + 3, vary(s, 1, 26, 40), sort(s, 2, [CYAN, ROSE, VIOLET]), STALK, s), { box: 66, n: 4, move: tide(2, 2.8) }),
        plant(28, [0.5, 1.8, 1.6, 0.8, 0.5], (p, x, s) => barrelSponge(p, x, MID_BASE + 3, vary(s, 1, 14, 21), vary(s, 2, 14, 23), sort(s, 3, [SPONGE, ROSE, SPONGE]), s), { box: 50, n: 4 }),
        plant(38, [0.2, 0.2, 1, 0.4, 2.6], (p, x, s) => rudists(p, x, MID_BASE + 3, vary(s, 1, 14, 22), CLAM, sort(s, 2, [CRUST, PLUME]), s), { box: 70, n: 3 }),
        plant(28, [0.2, 0.2, 0.3, 0.3, 2.6], (p, x, s) => tubeWorms(p, x, MID_BASE + 3, vary(s, 1, 18, 28), STALK, PLUME, s, 8), { box: 52, n: 3, glow: (p, x, s, e) => ember(p, e, x, 104, 14, '#ff9a6a', s, 0.6) }),
        plant(26, [2, 0.6, 1.2, 0.8, 0.4], (p, x, s) => seaPen(p, x, MID_BASE + 3, vary(s, 1, 22, 34), sort(s, 2, [VIOLET, AMBER, ROSE]), STALK, s), { box: 48, n: 4, move: tide(1.7, 1), glow: (p, x, s, e) => ember(p, e, x, 106, 12, sort(s, 2, ['#c0a0ff', '#ffc870', '#ff9ac8']), s, 0.7) }),
      ],
    },
  ],
  ground: [
    {
      gap: [1.8, 1.8, 1.8, 1.8, 1.8],
      of: [
        plant(20, [1.8, 0.6, 1.2, 0.8, 0.3], (p, x, s) => seaPen(p, x, 125, vary(s, 1, 11, 17), sort(s, 2, [AMBER, VIOLET, ROSE]), STALK, s), { box: 34, n: 4, move: tide(1.1, 0.9) }),
        plant(18, [0.4, 1.8, 1.4, 0.6, 0.4], (p, x, s) => barrelSponge(p, x, 126, vary(s, 1, 8, 11), vary(s, 2, 8, 12), SPONGE, s), { n: 3 }),
        plant(24, [0.2, 0.2, 0.6, 0.4, 2.4], (p, x, s) => rudists(p, x, 125, vary(s, 1, 9, 12), CLAM, CRUST, s, 4), { box: 40, n: 3 }),
        plant(22, [0.6, 0.4, 0.3, 2.4, 0.4], (p, x, s) => whips(p, x, 125, vary(s, 1, 12, 17), sort(s, 2, [CYAN, ROSE]), STALK, s, 5), { box: 40, n: 3, move: tide(1.2, 2) }),
      ],
    },
  ],
  near: [
    {
      gap: [2.8, 2.9, 3, 2.9, 2.9],
      of: [
        plant(28, [2.4, 0.8, 1, 0.8, 0.4], (p, x, s) => seaLily(p, x, near + 2, vary(s, 1, 24, 30), sort(s, 2, [ROSE, AMBER, VIOLET]), STALK, s), { box: 50, n: 3, move: tide(2.2, 2.6) }),
        plant(28, [0.4, 1.4, 0.6, 2.2, 0.6], (p, x, s) => whips(p, x, near + 2, vary(s, 1, 18, 25), CYAN, STALK, s, 6), { box: 50, n: 2, move: tide(2, 1.1) }),
        plant(28, [0.2, 0.3, 0.5, 0.3, 2.4], (p, x, s) => tubeWorms(p, x, near + 2, vary(s, 1, 17, 22), STALK, PLUME, s), { box: 50, n: 2 }),
        plant(24, [0.4, 1.8, 0.8, 0.4, 0.3], (p, x, s) => glassSponge(p, x, near + 2, vary(s, 1, 13, 17), vary(s, 2, 17, 23), sort(s, 6, GLASSES), s), { n: 2 }),
      ],
    },
  ],
}
