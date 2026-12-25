import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { fernBush, mangrove, mushroom, snag, treeFern } from '../../art/flora'
import { clump, mass, rock, water } from '../../art/nature'
import { ramp, rgb, tone, type Painter, type RGB } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { BARK, HANG, HEAD, LEAF, LEAF2, LILY, lily, marshSoil, REED, TAR, tarPool, WATER } from '../../backgrounds/biomes/marsh'
import { marshCritters } from '../../backgrounds/critters'
import { glowCaps } from '../../backgrounds/nightGlow'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { copse, flowers, log, oneOf, patch, peak, pebbles, plant, pond, prints, reflect, stump, tufts, vary } from '../shapes'

const WOOD = [ramp('#4f7c5c'), ramp('#5f8a5c'), ramp('#446f58'), ramp('#6f9460')] as const
const GREY = ramp('#7d705e')
const FERN = ramp('#6d9444')
const MOSS = ramp('#7b8f42')
const MUD = ramp('#5a4632')
const BONE = ramp('#d8cba8')
const PINK = ramp('#f0aac8')
const POOL_TO: RGB = [70, 112, 100]
const CAP = ramp('#9ac06a')
const PALE = ramp('#e6e2cc', 0.8)
const STONE = ramp('#8a8c7c')

/** Costillar que asoma de la brea. */
function ribs(p: Painter, x: number, y: number, n: number): void {
  for (let k = 0; k < n; k++) for (let j = 0; j < 8 - Math.abs(k - n / 2) * 1.4; j++) p.put(x + k * 5 + Math.sin(j * 0.4) * 2, y - j, tone(BONE, 0.4 - j * 0.08))
}

/** Marisma de Brea. Zonas: manglar, cañaveral, pozos de brea, bosque ahogado y helechal. */
export const MARSH_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.6,
    base: [{ haze: 0.6, paint: (p) => mass(p, 0, W, (x) => 96 + wave(x, [4, 3, 0], [2, 7, 1]), GROUND_Y, WOOD[2], { relief: 14, seed: 4 }) }],
    tiers: [
      {
        gap: [0.5, 1, 1.05, 0.95, 0.62],
        of: [
          plant(96, [2, 1, 1, 1, 2], (p, x, s) => copse(p, x, vary(s, 1, 84, 112), 106, vary(s, 2, 10, 13), vary(s, 3, 22, 36), WOOD, s), { n: 5, box: 160, move: windy(0.8, 2.2) }),
          plant(60, [1, 0.3, 0.3, 0.3, 1.2], (p, x, s) => copse(p, x, vary(s, 1, 40, 60), 106, 11, vary(s, 2, 38, 50), WOOD, s), { n: 3, box: 110, move: windy(0.9, 1) }),
          plant(150, [0, 1, 1, 0.4, 0], (p, x, s) => peak(p, x, vary(s, 1, 120, 170), vary(s, 2, 22, 34), 108, ramp('#7f9a86', 0.9), s, { sharp: 0.6, rough: 0.12, relief: 16, moss: WOOD[1] }), { box: 200 }),
          // Árboles ahogados, solos en el horizonte.
          plant(90, [0, 0, 1, 1, 0], (p, x, s) => {
            for (const [dx, h] of [[-26, 46], [0, 62], [24, 38]] as const) snag(p, x + dx, 106, h, GREY, s + dx, 6)
          }, { few: 3, box: 160 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.34,
    base: [{
      haze: 0.34,
      paint: (p) => {
        water(p, 0, W, 108, GROUND_Y, WATER, 7, { glint: rgb('#e4ffe8'), calm: 0.8 })
        p.life.push(motion('glint', 0, 110, W, 9, '#e4ffe8', { s: 3 }))
      },
    }],
    tiers: [
      {
        gap: [0.75, 2.4, 2.2, 1.3, 1.1],
        of: [
          plant(46, [3, 0.7, 0.5, 0.4, 1.2], (p, x, s) => {
            mangrove(p, x, 111, vary(s, 1, 48, 66), vary(s, 2, 38, 48), oneOf(s, 3, [LEAF, LEAF2]), BARK, HANG, s)
            reflect(p, 111, 11, POOL_TO, 0.5)
          }, { n: 5, box: 100, move: windy(1.3, 0.6, 109) }),
          plant(24, [0.2, 0.3, 1, 3, 0.2], (p, x, s) => {
            snag(p, x, 111, vary(s, 1, 26, 46), GREY, s, 5)
            reflect(p, 111, 11, POOL_TO, 0.5)
          }, { n: 4, box: 70 }),
          plant(60, [0.3, 1, 1, 0.8, 0.5], (p, x, s) => {
            // Islote con su mata.
            mass(p, x - 28, x + 28, (q) => 112 - Math.sqrt(Math.max(0, 1 - ((q - x) / 28) ** 2)) * vary(s, 1, 4, 8), 113, MOSS, { relief: 8, seed: s })
            clump(p, x - 8, 103, 11, 7, LEAF, s, { flat: true })
            clump(p, x + 9, 105, 8, 5, LEAF2, s + 3, { flat: true })
            reflect(p, 113, 9, POOL_TO, 0.5)
          }, { n: 3, box: 90 }),
          plant(26, [0.5, 0.2, 0.1, 0.1, 3], (p, x, s) => {
            treeFern(p, x, 112, vary(s, 1, 26, 40), FERN, BARK, s)
            reflect(p, 112, 10, POOL_TO, 0.5)
          }, { n: 4, box: 70, move: windy(1.4, 2.6, 110) }),
        ],
      },
      { gap: [2.2, 0.6, 1.8, 2, 1.7], of: [plant(30, [1, 1, 1, 1, 1], (p, x, s) => tufts(p, x, 116, 28, 5, 12, [REED], s, { head: HEAD, spread: 0.25 }), { n: 4, box: 60, move: windy(1.6, 1.4) })] },
    ],
    over: [{ haze: 0, paint: (p, e) => void p.life.push(motion('mist', 0, 98, W, 12, e.night ? '#9fd8c0' : '#eef7e6', { s: 8 })) }],
  },
  {
    plane: 'mid',
    haze: 0.1,
    base: [{ haze: 0.1, paint: (p) => mass(p, 0, W, (x) => 118 + wave(x, [2, 4, 0], [1, 9, 1]), GAME_HEIGHT, ramp('#5f6a3c'), { relief: 10, seed: 6 }) }],
    tiers: [
      {
        gap: [3, 1.5, 2, 1.7, 2.6],
        of: [
          plant(150, [1, 3, 0.4, 1.6, 1], (p, x, s) => {
            pond(p, x, 124, vary(s, 1, 58, 80), 8, WATER, s, { bank: MUD, glint: '#e4ffe8' })
            for (const [dx, b] of [[-34, 1], [-6, 0], [28, 1]] as const) lily(p, Math.round(x + dx), 121, 5, b === 1)
          }, { n: 3, box: 200 }),
          plant(130, [0, 0.1, 3, 0.3, 0], (p, x, s) => {
            pond(p, x, 124, vary(s, 1, 46, 64), 7, TAR, s, { bank: MUD, calm: 0.7 })
            for (const dx of [-26, 4, 30]) p.life.push(motion('boil', x + dx, 121, 4, 4, '#c9b8d8', { c2: '#3a3042', s: (s + dx + 40) % 13 }))
          }, { n: 3, box: 170 }),
          plant(54, [0.4, 0.2, 0.6, 0.5, 0.8], (p, x, s) => {
            rock(p, x - 6, MID_BASE + 3, vary(s, 1, 14, 20), vary(s, 2, 13, 22), STONE, s, { cap: MOSS, facet: 8 })
            rock(p, x + 15, MID_BASE + 3, 10, 10, STONE, s + 4, { cap: MOSS, facet: 6 })
          }, { n: 3 }),
        ],
      },
      {
        gap: [0.95, 3.4, 3, 1.4, 1.25],
        of: [
          plant(78, [4, 1, 0.5, 0.4, 0.8], (p, x, s) => mangrove(p, x, MID_BASE + 1, vary(s, 1, 74, 94), vary(s, 2, 64, 80), LEAF, BARK, HANG, s), { n: 4, box: 150, move: windy(2.1) }),
          plant(60, [2.6, 1, 0.4, 0.5, 1], (p, x, s) => mangrove(p, x, MID_BASE + 1, vary(s, 1, 56, 72), vary(s, 2, 48, 60), LEAF2, BARK, HANG, s), { n: 3, box: 120, move: windy(2, 2.3) }),
          plant(40, [0.3, 0.4, 1.8, 4, 0.2], (p, x, s) => snag(p, x, MID_BASE + 1, vary(s, 1, 42, 74), GREY, s, 5 + (s % 3)), { n: 5, box: 110, move: windy(0.7, 1.7) }),
          plant(36, [0.3, 0.1, 0.1, 0.1, 4], (p, x, s) => treeFern(p, x, MID_BASE + 1, vary(s, 1, 42, 68), FERN, BARK, s), { n: 4, box: 104, move: windy(2.8, 1.6) }),
        ],
      },
      {
        gap: [1.05, 0.62, 1.4, 1.1, 0.8],
        of: [
          plant(28, [1, 4, 0.7, 0.8, 0.6], (p, x, s) => tufts(p, x, MID_BASE + 3, 22, 4, vary(s, 1, 20, 30), [REED], s, { head: HEAD, spread: 0.3 }), { n: 5, box: 66, move: windy(2.9, 1.2) }),
          plant(28, [1.4, 0.4, 0.3, 0.4, 3], (p, x, s) => fernBush(p, x, MID_BASE + 3, vary(s, 1, 12, 18), FERN, s), { n: 4, box: 70, move: windy(1.8, 2.8) }),
          plant(30, [1, 0.4, 0.8, 0.6, 0.8], (p, x, s) => clump(p, x, MID_BASE - 2, vary(s, 1, 11, 16), vary(s, 2, 6, 9), oneOf(s, 3, [LEAF, LEAF2]), s, { flat: true }), { n: 3, box: 60, move: windy(1.4, 0.4) }),
          plant(56, [0.6, 0.2, 0.5, 2, 0.6], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 38, 56), vary(s, 2, 8, 12), GREY, s, MOSS), { n: 3, box: 90 }),
          plant(20, [0.3, 0.1, 0.2, 1.2, 0.2], (p, x, s) => stump(p, x, MID_BASE + 2, vary(s, 1, 9, 13), vary(s, 2, 8, 14), GREY, s), { n: 2 }),
          plant(20, [0.5, 0.1, 0, 0.8, 0.8], (p, x, s) => mushroom(p, x, MID_BASE + 2, vary(s, 1, 9, 14), 10, CAP, PALE, s, PALE), { n: 3, glow: (p, x, _s, e) => (e.night ? glowCaps(p, [[x, MID_BASE - 7, 9]]) : undefined) }),
        ],
      },
    ],
    over: [{ haze: 0, paint: (p, e) => void p.life.push(motion('mist', 0, 106, W, 12, e.night ? '#9fd8c0' : '#eef7e6', { s: 5 })) }],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => marshSoil(p) }],
    critters: marshCritters,
    tiers: [
      {
        gap: [1.7, 1.5, 1.5, 1.6, 1.6],
        of: [
          plant(150, [1, 0.4, 0, 1, 0.4], (p, x, s) => patch(p, x, 170, 121, 5, MUD, s, { light: 0 }), { box: 200 }),
          plant(150, [0.5, 1, 0, 0, 1.6], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#8aa04a'), s, { speck: LILY }), { box: 200 }),
          plant(150, [0, 0, 2, 0.3, 0], (p, x, s) => patch(p, x, 170, 121, 6, ramp('#3c3038'), s, { light: 0, speck: TAR }), { box: 200 }),
        ],
      },
      {
        gap: [2.6, 2.2, 1.25, 2.4, 3],
        of: [
          plant(66, [0.4, 0.2, 4, 0.8, 0.2], (p, x, s) => {
            tarPool(p, x, 133, vary(s, 1, 20, 34), 4, s)
            if (s % 3 === 0) ribs(p, x - 10, 131, 5)
          }, { n: 4, box: 110 }),
          plant(64, [1.4, 3, 0.1, 1.2, 1], (p, x, s) => {
            pond(p, x, 135, vary(s, 1, 22, 32), 4, WATER, s, { bank: MUD, glint: '#e4ffe8' })
            lily(p, Math.round(x - 9), 135, 5, s % 2 === 0)
            lily(p, Math.round(x + 10), 136, 4, s % 2 === 1)
          }, { n: 3, box: 100 }),
        ],
      },
      {
        gap: [1.8, 1.2, 2.2, 1.9, 1.5],
        of: [
          plant(24, [1, 3, 0.6, 0.8, 0.8], (p, x, s) => tufts(p, x, 123, 18, 3, 11, [REED], s, { spread: 0.4 }), { n: 5, box: 52, move: windy(2.4, 0.5) }),
          plant(20, [1, 0.3, 0.1, 0.4, 2.6], (p, x, s) => fernBush(p, x, 123, vary(s, 1, 7, 10), FERN, s), { n: 3, box: 46, move: windy(1.4, 2.1) }),
          plant(36, [0.6, 0.2, 0.4, 1.6, 0.4], (p, x, s) => log(p, x, 124, vary(s, 1, 20, 32), 5, GREY, s, MOSS), { n: 3 }),
          plant(22, [0.4, 0.2, 1, 0.5, 0.4], (p, x, s) => pebbles(p, x, 123, 18, 3, STONE, s, 4.5, MOSS), { n: 3 }),
          plant(20, [0.5, 1, 0, 0.1, 0.8], (p, x, s) => flowers(p, x, 122, 18, 3, [PINK, PALE], s, 7), { n: 3, box: 40, move: windy(1.2, 1.4) }),
          plant(12, [0.4, 0, 0, 0.6, 0.6], (p, x, s) => mushroom(p, x, 123, vary(s, 1, 5, 8), 7, CAP, PALE, s), { n: 2, glow: (p, x, _s, e) => (e.night ? glowCaps(p, [[x, 119, 6]]) : undefined) }),
          plant(90, [0.3, 0.4, 0.5, 0.3, 0.2], (p, x, s) => prints(p, x, 127, 6, 13, ramp('#6a5038'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.2, 1.5, 2.8, 2.6, 2],
      of: [
        plant(36, [1.4, 4, 0.6, 1, 0.8], (p, x, s) => tufts(p, x, GAME_HEIGHT + 2, 26, 3, 17, [ramp('#7a8a44')], s, { head: HEAD, spread: 0.4 }), { n: 4, box: 76, move: windy(2.8, 2.8) }),
        plant(40, [1, 0.2, 0.1, 0.4, 2.6], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, vary(s, 1, 12, 17), FERN, s), { n: 3, box: 80, move: windy(2, 1.3) }),
        plant(48, [0.6, 0.1, 1, 1.8, 0.4], (p, x, s) => log(p, x, GAME_HEIGHT + 1, 42, 8, GREY, s, MOSS), { box: 76 }),
        plant(36, [0.2, 0.1, 1.2, 0.2, 0.2], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 14, 9, STONE, s, { cap: MOSS, facet: 6 }), { n: 2 }),
      ],
    }],
  },
]
