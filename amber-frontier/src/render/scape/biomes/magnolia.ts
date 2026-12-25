import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { broadleaf, cycad, fernBush, treeFern } from '../../art/flora'
import { waterfall } from '../../art/geo'
import { clump, mass, rock } from '../../art/nature'
import { ramp, tone, type Painter, type Ramp } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { BARK, bloom, CREAM, GRASS, LEAF, magnolia, magnoliaSoil, PINK, RIVER, ROSE } from '../../backgrounds/biomes/magnolia'
import { FALL } from '../../backgrounds/biomes/valley'
import { magnoliaCritters } from '../../backgrounds/critters'
import { nightBlooms } from '../../backgrounds/nightGlow'
import { hash } from '../../sprites/dino/Raster'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { copse, flowers, log, oneOf, patch, peak, pebbles, plant, pond, prints, tufts, vary } from '../shapes'

const MONT = ramp('#8f96bc', 1, '#3a3a80')
const SNOW = ramp('#f4eef8', 0.8, '#8a8ac4')
const STONE = ramp('#9a94a4')
const WOOD = [ROSE, PINK, LEAF, PINK] as const
const GREEN = [LEAF, ramp('#6fa84e'), ramp('#4f8f56')] as const
const FERN = ramp('#6fae52')
const CYCAD = ramp('#4f9a62')
const GOLD = ramp('#f6d060')
const LILAC = ramp('#b08ae0')
const WHITE = ramp('#fdf4f8', 0.6)
const REED = ramp('#8fae5c')

/** Franjas de flores que siguen la loma pintada bajo ellas. */
function stripes(p: Painter, x: number, w: number, s: number): void {
  for (let q = Math.round(x - w / 2); q < x + w / 2; q++) {
    let top = 80
    while (top < 116 && !p.has(q, top)) top++
    for (let k = 3; k < 26 && top + k < 118; k++) {
      const v = Math.sin(k * 0.7 + q * 0.04 + s)
      if (v > 0.35 && hash(q, k, s) > 0.42) p.put(q, top + k, tone(k % 3 ? PINK : CREAM, (hash(q, k, s + 5) - 0.4) * 1.2))
    }
  }
}
/** Pétalos caídos en el suelo. */
function petals(p: Painter, x: number, w: number, n: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const d = (hash(i, s) + hash(i, s + 9) - 1) * 0.5
    p.rect(x + d * w, 121 + hash(i, s + 7) * 13, 2, 1, (i % 3 ? PINK : CREAM)[i % 2 ? 5 : 4])
  }
}
const lights = (p: Painter, x: number, y: number, rx: number, ry: number, n: number, on: boolean): void => {
  if (on) nightBlooms(p, [[x, y, rx, ry, n]])
}

/** Valle de las Magnolias. Zonas: bosque en flor, prado, ribera, helechal y peñas. */
export const MAGNOLIA_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.54,
    base: [{ haze: 0.54, paint: (p) => mass(p, 0, W, (x) => 97 + wave(x, [4, 2, 1], [2, 5, 0]), GROUND_Y, ramp('#8fae8c', 0.9), { relief: 18, seed: 3 }) }],
    tiers: [
      {
        gap: [0.75, 0.95, 0.9, 0.85, 0.5],
        of: [
          plant(180, [1, 1, 1, 1, 2], (p, x, s) => peak(p, x, vary(s, 1, 160, 220), vary(s, 2, 38, 58), 112, MONT, s, { facet: 11, cap: SNOW, capTo: 12, relief: 22, gully: 0.4 }), { n: 4, box: 260 }),
          plant(100, [0.4, 0.2, 0.3, 0.4, 2.4], (p, x, s) => peak(p, x, vary(s, 1, 84, 120), vary(s, 2, 52, 66), 112, MONT, s, { sharp: 0.75, facet: 9, cap: SNOW, capTo: 14, relief: 18, gully: 0.5 }), { n: 3, box: 150 }),
          plant(180, [1.4, 2, 1.6, 1.4, 0.3], (p, x, s) => peak(p, x, vary(s, 1, 160, 220), vary(s, 2, 16, 28), 114, ramp('#8fae8c', 0.9), s, { sharp: 0.7, rough: 0.1, relief: 22 }), { n: 3, box: 250 }),
          // La montaña sagrada: un cono casi perfecto, siempre nevado.
          plant(260, [0, 1, 1, 0, 0], (p, x, s) => peak(p, x, 240, 72, 112, MONT, s, { sharp: 1.45, rough: 0.05, facet: 12, cap: SNOW, capTo: 34, relief: 20, gully: 0.6 }), { few: 2, n: 1, box: 290 }),
          plant(170, [0, 0, 1, 1, 1], (p, x, s) => {
            peak(p, x, 170, 54, 112, MONT, s, { flat: 0.5, sharp: 0.7, rough: 0.05, facet: 10, moss: ramp('#8fae8c', 0.9), gully: 0.5, relief: 20 })
            waterfall(p, x + 12, 62, 108, 7, FALL, s)
            p.life.push(motion('mist', x - 20, 100, 64, 9, '#ffffff', { s: 3 }))
          }, { few: 2, n: 1, box: 220 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.24,
    base: [{ haze: 0.24, paint: (p) => mass(p, 0, W, (x) => 106 + wave(x, [3, 2, 2], [2, 6, 0]), GROUND_Y, GRASS, { relief: 20, seed: 8 }) }],
    tiers: [
      {
        gap: [0.8, 0.7, 1, 0.9, 0.9],
        of: [
          plant(180, [1, 1, 1, 1, 1], (p, x, s) => {
            peak(p, x, vary(s, 1, 150, 220), vary(s, 2, 9, 20), 116, GRASS, s, { sharp: 0.7, rough: 0.08, relief: 20 })
            if (s % 2) stripes(p, x, 150, s)
          }, { n: 4, box: 250 }),
          plant(180, [0.3, 2.4, 0.4, 0, 0], (p, x, s) => {
            peak(p, x, vary(s, 1, 170, 220), vary(s, 2, 12, 18), 116, GRASS, s, { sharp: 0.6, rough: 0.06, relief: 20 })
            stripes(p, x, 180, s)
          }, { n: 2, box: 250 }),
          plant(120, [0, 0.2, 3, 0, 0.2], (p, x, s) => pond(p, x, 115, vary(s, 1, 46, 62), 6, RIVER, s, { bank: GRASS, glint: '#ffffff' }), { n: 3, box: 150 }),
          plant(56, [0, 0.1, 0.1, 0.1, 3], (p, x, s) => {
            rock(p, x - 6, 116, vary(s, 1, 16, 24), vary(s, 2, 18, 34), STONE, s, { cap: GRASS, facet: 7 })
            rock(p, x + 16, 116, 11, 13, STONE, s + 4, { cap: GRASS, facet: 6 })
          }, { n: 3, box: 90 }),
        ],
      },
      {
        gap: [0.5, 1.9, 1.15, 0.8, 1.4],
        of: [
          plant(58, [4, 1, 1, 1, 1], (p, x, s) => copse(p, x, vary(s, 1, 44, 68), 113, vary(s, 2, 7, 9), vary(s, 3, 12, 21), WOOD, s), { n: 5, box: 106, move: windy(0.9, 2) }),
          plant(54, [0.6, 0.7, 1, 1.4, 1], (p, x, s) => copse(p, x, vary(s, 1, 40, 60), 113, 8, vary(s, 2, 10, 18), GREEN, s), { n: 3, box: 100, move: windy(0.9, 0.4) }),
          plant(28, [1, 1, 0.6, 0.3, 0.4], (p, x, s) => broadleaf(p, x, 114, vary(s, 1, 25, 34), vary(s, 2, 24, 32), oneOf(s, 3, [PINK, ROSE]), BARK, s, { dots: CREAM, dotAmount: 0.2 }), { n: 3, box: 64, move: windy(1, 1.2) }),
          plant(26, [0.1, 0, 0.4, 3, 0.2], (p, x, s) => treeFern(p, x, 114, vary(s, 1, 20, 34), FERN, BARK, s), { n: 3, box: 70, move: windy(1.2, 2.8) }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.09,
    base: [{ haze: 0.09, paint: (p) => mass(p, 0, W, (x) => 115 + wave(x, [2.5, 3, 0], [1, 8, 1]), GAME_HEIGHT, GRASS, { relief: 12, seed: 14 }) }],
    tiers: [
      {
        gap: [4.5, 4, 1.15, 4, 1.1],
        of: [
          plant(160, [0.4, 0.5, 4, 0.4, 0.3], (p, x, s) => {
            pond(p, x, 123, vary(s, 1, 64, 84), 9, RIVER, s, { bank: ramp('#7a6a5a'), glint: '#ffffff' })
            rock(p, x - 70, MID_BASE + 3, 13, 12, STONE, s, { cap: GRASS })
            rock(p, x + 70, MID_BASE + 3, 11, 10, STONE, s + 3, { cap: GRASS })
            for (let i = 0; i < 14; i++) p.rect(x + (hash(i, s) - 0.5) * 100, 119 + hash(i, s + 2) * 8, 2, 1, (i % 2 ? PINK : CREAM)[5])
          }, { n: 3, box: 220 }),
          plant(76, [0.4, 0.4, 0.3, 0.6, 4], (p, x, s) => {
            rock(p, x - 9, MID_BASE + 3, vary(s, 1, 20, 28), vary(s, 2, 26, 50), STONE, s, { cap: GRASS, facet: 9 })
            rock(p, x + 18, MID_BASE + 3, 14, vary(s, 3, 13, 24), STONE, s + 6, { cap: GRASS, facet: 7 })
          }, { n: 5, box: 110 }),
          plant(110, [0, 0, 0.5, 0.4, 0.8], (p, x, s) => {
            rock(p, x - 22, MID_BASE + 2, 28, 50, STONE, s, { cap: GRASS, facet: 10 })
            rock(p, x + 22, MID_BASE + 2, 25, 42, STONE, s + 3, { cap: GRASS, facet: 9 })
            waterfall(p, x + 1, 84, 119, 9, FALL, s)
            pond(p, x + 3, 122, 32, 5, RIVER, s, { glint: '#ffffff' })
            p.life.push(motion('mist', x - 28, 110, 60, 8, '#ffffff', { s: 4 }))
          }, { few: 4, n: 2, box: 170 }),
        ],
      },
      {
        gap: [0.78, 3, 2.1, 1.35, 1.9],
        of: [
          plant(76, [4, 1, 1, 0.5, 0.8], (p, x, s) => magnolia(p, x, vary(s, 1, 76, 92), vary(s, 2, 74, 90), s), {
            n: 4,
            box: 160,
            move: windy(2.2),
            glow: (p, x, s, e) => lights(p, x, MID_BASE - vary(s, 1, 76, 92) * 0.68, 38, 18, 13, e.night),
          }),
          plant(60, [3, 1.2, 1, 0.6, 1], (p, x, s) => magnolia(p, x, vary(s, 1, 52, 68), vary(s, 2, 56, 70), s), {
            n: 4,
            box: 130,
            move: windy(2, 2.1),
            glow: (p, x, s, e) => lights(p, x, MID_BASE - vary(s, 1, 52, 68) * 0.68, 29, 14, 9, e.night),
          }),
          plant(60, [0.5, 0.4, 0.6, 0.8, 0.6], (p, x, s) => broadleaf(p, x, MID_BASE + 1, vary(s, 1, 60, 82), vary(s, 2, 50, 66), oneOf(s, 3, GREEN as unknown as readonly [Ramp, ...Ramp[]]), BARK, s), { n: 3, box: 126, move: windy(2.2, 1) }),
          plant(38, [0.1, 0.1, 0.3, 4, 0.3], (p, x, s) => treeFern(p, x, MID_BASE + 2, vary(s, 1, 42, 70), FERN, BARK, s), { n: 4, box: 112, move: windy(2.8, 3) }),
        ],
      },
      {
        gap: [0.95, 0.72, 0.95, 0.75, 1],
        of: [
          plant(30, [2, 1.4, 1, 0.8, 1], (p, x, s) => clump(p, x, MID_BASE - 3, vary(s, 1, 11, 16), vary(s, 2, 7, 10), LEAF, s, { flat: true, dots: oneOf(s, 3, [PINK, CREAM, LILAC]), dotAmount: 0.28 }), { n: 4, box: 62, move: windy(1.5, 3.8) }),
          plant(26, [1, 0.6, 1, 4, 1], (p, x, s) => fernBush(p, x, MID_BASE + 3, vary(s, 1, 10, 16), FERN, s), { n: 4, box: 68, move: windy(1.7, 1.6) }),
          plant(26, [0.6, 5, 0.6, 0.2, 0.5], (p, x, s) => {
            tufts(p, x, MID_BASE + 2, 22, 4, 11, [GRASS, ramp('#96c25a')], s)
            flowers(p, x, MID_BASE + 1, 26, 6, [PINK, GOLD, WHITE, LILAC], s, 12)
          }, { n: 5, box: 60, move: windy(1.6, 0.5) }),
          plant(28, [0.4, 0.3, 0.4, 1, 0.6], (p, x, s) => cycad(p, x, MID_BASE + 2, vary(s, 1, 24, 34), CYCAD, ramp('#8a6a50'), s), { n: 3, box: 80, move: windy(1.6, 2.6) }),
          plant(24, [0, 0.1, 2.6, 0, 0], (p, x, s) => tufts(p, x, MID_BASE + 3, 20, 3, 20, [REED], s, { spread: 0.3 }), { n: 3, box: 56, move: windy(2.6, 2.2) }),
          plant(56, [0.6, 0.1, 0.2, 0.3, 0.3], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 36, 54), 10, BARK, s, GRASS), { n: 2, box: 90 }),
          plant(32, [0.2, 0.2, 0.4, 0.3, 2], (p, x, s) => pebbles(p, x, MID_BASE + 3, 26, 3, STONE, s, 9, GRASS), { n: 3 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => magnoliaSoil(p) }],
    critters: magnoliaCritters,
    tiers: [
      {
        gap: [0.7, 1.3, 1.5, 1.6, 1.6],
        of: [
          plant(130, [4, 0.8, 1, 0.6, 0.6], (p, x, s) => petals(p, x, 200, 60, s), { n: 4, box: 230 }),
          plant(150, [0.4, 3, 0.2, 0.2, 0.1], (p, x, s) => patch(p, x, 180, 121, 5, ramp('#9cc65c'), s, { speck: oneOf(s, 1, [PINK, GOLD, WHITE, LILAC]) }), { n: 4, box: 210 }),
          plant(150, [0, 0, 2, 0.8, 0], (p, x, s) => patch(p, x, 170, 121, 6, ramp('#7a5644'), s, { light: 0 }), { n: 2, box: 200 }),
          plant(150, [0, 0, 0, 0, 2], (p, x, s) => patch(p, x, 170, 121, 5, STONE, s, { speck: WHITE, light: 0.1 }), { n: 2, box: 200 }),
        ],
      },
      {
        gap: [1.4, 1, 1.5, 1.3, 1.6],
        of: [
          plant(22, [1.4, 4, 1, 0.5, 0.6], (p, x, s) => flowers(p, x, 122, 20, 5, [PINK, GOLD, WHITE, LILAC], s, 6), { n: 5, box: 44, move: windy(1.2, 0.8) }),
          plant(24, [1.6, 1.6, 1, 0.8, 0.9], (p, x, s) => tufts(p, x, 122, 20, 4, 8, [GRASS, ramp('#96c25a')], s), { n: 4, box: 48, move: windy(1.7, 1.9) }),
          plant(20, [0.4, 0.2, 0.6, 3.4, 0.4], (p, x, s) => fernBush(p, x, 123, vary(s, 1, 7, 10), FERN, s), { n: 3, box: 46, move: windy(1.4, 0.2) }),
          plant(22, [0.2, 0.2, 1, 0.2, 2.6], (p, x, s) => pebbles(p, x, 123, 18, 3, STONE, s, 5, GRASS), { n: 3 }),
          plant(36, [0.5, 0.1, 0.2, 0.2, 0.1], (p, x, s) => log(p, x, 124, vary(s, 1, 20, 32), 5, BARK, s, GRASS), { n: 2 }),
          plant(90, [0.3, 0.4, 0.6, 0.3, 0.3], (p, x, s) => prints(p, x, 128, 6, 13, ramp('#9a7460'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2, 1.9, 2.4, 2, 2.6],
      of: [
        plant(38, [3, 0.8, 0.6, 0.5, 0.6], (p, x, s) => {
          clump(p, x, GAME_HEIGHT - 3, 15, 8, LEAF, s, { flat: true })
          for (let k = 0; k < 3; k++) bloom(p, x - 8 + k * 8, GAME_HEIGHT - 6 - (k & 1) * 3, 4, (k + s) & 1 ? PINK : CREAM)
        }, { n: 3, box: 66, move: windy(1.5, 2.5) }),
        plant(36, [0.6, 3.4, 0.6, 0.2, 0.6], (p, x, s) => flowers(p, x, GAME_HEIGHT, 32, 7, [PINK, GOLD, LILAC], s, 13), { n: 3, box: 62, move: windy(1.6, 1.2) }),
        plant(38, [0.4, 0.2, 0.5, 3.4, 0.4], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, vary(s, 1, 12, 16), FERN, s), { n: 2, box: 78, move: windy(1.9, 0.3) }),
        plant(32, [0.6, 1, 2, 0.6, 1], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 24, 3, 12, [GRASS], s), { n: 2, box: 66, move: windy(2, 3.1) }),
        plant(36, [0.1, 0.1, 0.4, 0.1, 2.4], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 15, 10, STONE, s, { cap: GRASS, facet: 6 }), { n: 2 }),
      ],
    }],
  },
]
