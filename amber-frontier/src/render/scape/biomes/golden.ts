import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { dawnRedwood, leafCarpet, leafPile } from '../../art/floraAutumn'
import { broadleaf, fernBush, mushroom } from '../../art/flora'
import { ginkgo } from '../../art/floraTrees'
import { waterfall } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { ramp, tone, type Painter } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { BARK, COPPER, CRIMSON, GINKGO, goldenSoil, LEAVES, MERE, PALE_BARK, PINE, RUSSET, STONE, STRAW, TURF } from '../../backgrounds/biomes/golden'
import { FALL } from '../../backgrounds/biomes/valley'
import { goldenCritters } from '../../backgrounds/critters'
import { nightBlooms } from '../../backgrounds/nightGlow'
import { hash } from '../../sprites/dino/Raster'
import { motion } from '../../Motion'
import { sort } from '../flora/sort'
import type { Layer } from '../scapeKit'
import { copse, flowers, log, patch, peak, pebbles, pinery, plant, pond, prints, stump, tufts, vary } from '../shapes'

const MONT = ramp('#7f8ab0', 1, '#2c2f66')
const SNOW = ramp('#f4f0f0', 0.8, '#8a8ec0')
const LOMA = ramp('#a89a58', 0.95, '#443a44')
const WOOD = [GINKGO, COPPER, RUSSET, GINKGO, CRIMSON] as const
const ASTER = ramp('#a07ad8', 1, '#3a2068', '#f8ecff')
const WHITE = ramp('#fdf6ec', 0.6)
const REED = ramp('#c8a052', 1, '#4a3230')
const GLOW = ramp('#ffd878')

/** Reflejo del bosque en el lago: columnas de oro y de cobre que tiemblan. */
function mirror(p: Painter, x: number, y: number, w: number, h: number, s: number): void {
  for (let i = 0; i < w * 0.5; i++) {
    const q = x + (hash(i, s) - 0.5) * w
    const r = LEAVES[Math.floor(hash(i, s + 3) * LEAVES.length)] ?? GINKGO
    const l = h * (0.35 + hash(i, s + 5) * 0.6)
    for (let k = 0; k < l; k++) if ((k + i) % 3) p.put(q + (k % 2), y + k, tone(r, 0.1 - k * 0.09), 0.6)
  }
}
const evening = (p: Painter, x: number, y: number, rx: number, ry: number, n: number, on: boolean): void => {
  if (on) nightBlooms(p, [[x, y, rx, ry, n]])
}

/** Bosque Dorado. Zonas: ginkgos de oro, secuoyas del alba, lago espejo, claro de margaritas y peñas. */
export const GOLDEN_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.56,
    base: [{ haze: 0.56, paint: (p) => mass(p, 0, W, (x) => 98 + wave(x, [4, 2, 1], [2, 5, 0]), GROUND_Y, LOMA, { relief: 18, seed: 3 }) }],
    tiers: [
      {
        gap: [0.8, 0.95, 0.75, 1, 0.5],
        of: [
          plant(190, [1, 1, 1.6, 1, 2], (p, x, s) => peak(p, x, vary(s, 1, 170, 230), vary(s, 2, 36, 56), 112, MONT, s, { facet: 12, cap: SNOW, capTo: 9, relief: 22, gully: 0.4 }), { n: 4, box: 270 }),
          plant(110, [0.2, 0.2, 0.6, 0.3, 2.6], (p, x, s) => peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 50, 66), 112, MONT, s, { sharp: 0.85, facet: 10, cap: SNOW, capTo: 12, relief: 18, gully: 0.5 }), { n: 3, box: 160 }),
          // Lomas cubiertas de bosque: el oro que se ve desde el barco.
          plant(180, [2.4, 2, 1.2, 1.4, 0.4], (p, x, s) => {
            const w = vary(s, 1, 160, 220)
            const h = vary(s, 2, 14, 25)
            peak(p, x, w, h, 114, LOMA, s, { sharp: 0.7, rough: 0.1, relief: 20 })
            for (let k = 0; k < 4; k++) copse(p, x + (k - 1.5) * w * 0.17, w * 0.2, 114 - h * (0.86 - Math.abs(k - 1.5) * 0.3), 5, 5, WOOD, s + k * 7)
          }, { n: 4, box: 250 }),
          plant(180, [0.3, 0.3, 1, 0.3, 1], (p, x, s) => {
            peak(p, x, 176, 50, 112, MONT, s, { flat: 0.5, sharp: 0.7, rough: 0.05, facet: 10, moss: LOMA, gully: 0.5, relief: 20 })
            waterfall(p, x - 14, 66, 108, 6, FALL, s)
            p.life.push(motion('mist', x - 46, 100, 64, 9, '#ffffff', { s: 3 }))
          }, { few: 3, n: 1, box: 230 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.27,
    base: [{
      haze: 0.27,
      paint: (p) => {
        mass(p, 0, W, (x) => 106 + wave(x, [3, 2, 2], [2, 6, 0]), GROUND_Y, TURF, { relief: 20, seed: 8 })
        p.life.push(motion('mist', 40, 101, 190, 10, '#fff4dc', { s: 3 }), motion('mist', 280, 99, 170, 9, '#fff4dc', { s: 8 }))
      },
    }],
    tiers: [
      {
        gap: [0.9, 1, 1, 0.8, 0.85],
        of: [
          plant(180, [1, 1, 1, 1.6, 1], (p, x, s) => peak(p, x, vary(s, 1, 150, 220), vary(s, 2, 9, 19), 116, TURF, s, { sharp: 0.7, rough: 0.08, relief: 20 }), { n: 3, box: 250 }),
          plant(130, [0, 0.1, 3.4, 0, 0.1], (p, x, s) => {
            const rx = vary(s, 1, 52, 68)
            pond(p, x, 115, rx, 6, MERE, s, { bank: TURF, glint: '#fff2c0' })
            mirror(p, x, 111, rx * 1.5, 6, s)
          }, { n: 3, box: 170 }),
          plant(56, [0, 0.1, 0.1, 0.1, 3], (p, x, s) => {
            rock(p, x - 6, 116, vary(s, 1, 16, 24), vary(s, 2, 18, 36), STONE, s, { cap: TURF, facet: 7 })
            rock(p, x + 16, 116, 11, 13, STONE, s + 4, { cap: TURF, facet: 6 })
          }, { n: 3, box: 90 }),
        ],
      },
      {
        gap: [0.55, 0.6, 1.2, 1.7, 1],
        of: [
          plant(58, [4, 0.6, 1.4, 1, 0.7], (p, x, s) => copse(p, x, vary(s, 1, 44, 68), 113, vary(s, 2, 7, 9), vary(s, 3, 12, 21), WOOD, s), { n: 5, box: 106, move: windy(0.9, 2) }),
          plant(46, [0.3, 3.6, 0.8, 0.3, 0.5], (p, x, s) => {
            dawnRedwood(p, x - 9, 114, vary(s, 1, 38, 52), 19, sort(s, 3, [RUSSET, COPPER]), BARK, s)
            dawnRedwood(p, x + 9, 115, vary(s, 2, 28, 40), 16, sort(s, 4, [COPPER, RUSSET]), BARK, s + 3)
          }, { n: 4, box: 80, move: windy(0.7, 1.1) }),
          plant(40, [0.3, 0.6, 0.7, 0.5, 2.4], (p, x, s) => pinery(p, x, 34, 114, vary(s, 1, 24, 36), 4, [PINE], BARK, s), { n: 3, box: 70, move: windy(0.8, 0.5) }),
          plant(28, [1.4, 0.2, 0.8, 0.6, 0.4], (p, x, s) => broadleaf(p, x, 114, vary(s, 1, 24, 33), vary(s, 2, 24, 32), sort(s, 3, [CRIMSON, COPPER]), BARK, s, { dots: GINKGO, dotAmount: 0.2 }), { n: 4, box: 64, move: windy(1, 2.8) }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.09,
    base: [{ haze: 0.09, paint: (p) => mass(p, 0, W, (x) => 115 + wave(x, [2.5, 3, 0], [1, 8, 1]), GAME_HEIGHT, TURF, { relief: 12, seed: 14 }) }],
    tiers: [
      {
        gap: [4.6, 4.4, 1.05, 4, 1.1],
        of: [
          plant(170, [0.2, 0.2, 4, 0.2, 0.2], (p, x, s) => {
            const rx = vary(s, 1, 68, 88)
            pond(p, x, 123, rx, 9, MERE, s, { bank: ramp('#7a6048'), glint: '#fff2c0' })
            mirror(p, x, 117, rx * 1.5, 8, s)
            rock(p, x - rx, MID_BASE + 3, 13, 12, STONE, s, { cap: TURF })
            rock(p, x + rx, MID_BASE + 3, 11, 10, STONE, s + 3, { cap: TURF })
            leafCarpet(p, x, rx * 1.4, 119, 7, 26, LEAVES, s)
          }, { n: 3, box: 230 }),
          plant(76, [0.4, 0.5, 0.3, 0.6, 4], (p, x, s) => {
            rock(p, x - 9, MID_BASE + 3, vary(s, 1, 20, 28), vary(s, 2, 28, 54), STONE, s, { cap: TURF, facet: 9 })
            rock(p, x + 18, MID_BASE + 3, 14, vary(s, 3, 13, 24), STONE, s + 6, { cap: TURF, facet: 7 })
            leafPile(p, x + 2, MID_BASE + 4, 40, 7, LEAVES, s)
          }, { n: 5, box: 110 }),
          plant(120, [0, 0, 0.6, 0.3, 0.9], (p, x, s) => {
            rock(p, x - 24, MID_BASE + 2, 29, 54, STONE, s, { cap: TURF, facet: 10 })
            rock(p, x + 22, MID_BASE + 2, 25, 44, STONE, s + 3, { cap: TURF, facet: 9 })
            waterfall(p, x + 1, 82, 119, 9, FALL, s)
            pond(p, x + 3, 122, 34, 5, MERE, s, { glint: '#fff2c0' })
            p.life.push(motion('mist', x - 28, 110, 60, 8, '#ffffff', { s: 4 }))
          }, { few: 4, n: 2, box: 170 }),
        ],
      },
      {
        gap: [0.7, 0.72, 2, 2.6, 1.7],
        of: [
          plant(74, [4, 0.3, 0.8, 1, 0.6], (p, x, s) => ginkgo(p, x, MID_BASE + 1, vary(s, 1, 74, 94), vary(s, 2, 62, 78), GINKGO, PALE_BARK, s, { fallen: true }), {
            n: 5,
            box: 140,
            move: windy(1.9),
            glow: (p, x, s, e) => evening(p, x, MID_BASE - vary(s, 1, 74, 94) * 0.62, 27, 18, 9, e.night),
          }),
          plant(56, [0.3, 5, 0.6, 0.4, 0.8], (p, x, s) => dawnRedwood(p, x, MID_BASE + 1, vary(s, 1, 90, 116), vary(s, 2, 40, 48), sort(s, 3, [RUSSET, COPPER, RUSSET]), BARK, s), { n: 5, box: 96, move: windy(1.4, 2.1) }),
          plant(60, [1.6, 0.6, 1, 1.2, 1], (p, x, s) => broadleaf(p, x, MID_BASE + 1, vary(s, 1, 54, 76), vary(s, 2, 52, 68), sort(s, 3, [CRIMSON, COPPER, CRIMSON]), BARK, s, { dots: sort(s, 3, [COPPER, GINKGO, COPPER]), dotAmount: 0.3 }), { n: 4, box: 126, move: windy(2.1, 1) }),
          plant(46, [0.3, 0.5, 0.7, 0.4, 2], (p, x, s) => pinery(p, x, 30, MID_BASE + 1, vary(s, 1, 50, 72), 2, [PINE], BARK, s), { n: 3, box: 90, move: windy(1.4, 3) }),
        ],
      },
      {
        gap: [1, 0.95, 1, 0.68, 1],
        of: [
          plant(28, [2, 3, 0.8, 0.8, 1], (p, x, s) => fernBush(p, x, MID_BASE + 3, vary(s, 1, 10, 17), sort(s, 2, [STRAW, COPPER, RUSSET]), s), { n: 4, box: 68, move: windy(1.7, 1.6) }),
          plant(30, [0.6, 0.3, 1, 5, 1], (p, x, s) => {
            tufts(p, x, MID_BASE + 2, 28, 5, 14, [STRAW, TURF], s, { head: REED })
            flowers(p, x, MID_BASE + 1, 26, 5, [ASTER, WHITE, GINKGO], s, 11)
          }, { n: 5, box: 62, move: windy(1.8, 0.5) }),
          plant(30, [2.2, 1, 0.6, 0.4, 0.8], (p, x, s) => leafPile(p, x, MID_BASE + 3, vary(s, 1, 26, 40), vary(s, 2, 7, 11), LEAVES, s), { n: 4, box: 56 }),
          plant(26, [0.8, 2, 0.3, 0.3, 0.6], (p, x, s) => {
            mushroom(p, x - 7, MID_BASE + 3, vary(s, 1, 10, 15), vary(s, 2, 11, 15), sort(s, 3, [CRIMSON, COPPER]), WHITE, s, WHITE)
            mushroom(p, x + 5, MID_BASE + 3, vary(s, 4, 7, 10), 8, sort(s, 3, [CRIMSON, COPPER]), WHITE, s + 2, WHITE)
          }, { n: 3, box: 46 }),
          plant(26, [0, 0.1, 3, 0.1, 0], (p, x, s) => tufts(p, x, MID_BASE + 3, 22, 3, 21, [REED, STRAW], s, { spread: 0.3 }), { n: 3, box: 56, move: windy(2.6, 2.2) }),
          plant(58, [0.7, 1, 0.2, 0.2, 0.4], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 38, 58), 11, BARK, s, PINE), { n: 2, box: 90 }),
          plant(32, [0.2, 0.2, 0.4, 0.3, 2], (p, x, s) => pebbles(p, x, MID_BASE + 3, 26, 3, STONE, s, 9, TURF), { n: 3 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => goldenSoil(p) }],
    critters: goldenCritters,
    tiers: [
      {
        gap: [0.6, 0.8, 1.4, 1.5, 1.6],
        of: [
          plant(130, [4, 0.6, 0.8, 0.5, 0.6], (p, x, s) => leafCarpet(p, x, 210, 120, 15, 150, [GINKGO, GINKGO, COPPER], s), { n: 4, box: 230 }),
          plant(130, [0.6, 4, 0.5, 0.3, 0.6], (p, x, s) => leafCarpet(p, x, 210, 120, 15, 130, [RUSSET, COPPER, RUSSET, CRIMSON], s), { n: 4, box: 230 }),
          plant(150, [0.1, 0.1, 0.2, 3, 0.1], (p, x, s) => patch(p, x, 180, 121, 5, STRAW, s, { speck: sort(s, 1, [ASTER, WHITE]) }), { n: 3, box: 210 }),
          plant(150, [0, 0, 2, 0.4, 0], (p, x, s) => patch(p, x, 170, 121, 6, ramp('#5f4438'), s, { light: 0 }), { n: 2, box: 200 }),
          plant(150, [0, 0, 0, 0, 2], (p, x, s) => patch(p, x, 170, 121, 5, STONE, s, { speck: TURF, light: 0.1 }), { n: 2, box: 200 }),
        ],
      },
      {
        gap: [1.3, 1.3, 1.5, 1.05, 1.6],
        of: [
          plant(26, [2.6, 1.4, 0.4, 0.3, 0.6], (p, x, s) => leafPile(p, x, 125, vary(s, 1, 18, 28), vary(s, 2, 4, 7), LEAVES, s), { n: 4, box: 44 }),
          plant(24, [1, 0.6, 1, 3.4, 0.9], (p, x, s) => tufts(p, x, 122, 20, 4, 9, [STRAW, TURF], s), { n: 4, box: 48, move: windy(1.7, 1.9) }),
          plant(22, [0.4, 0.2, 0.6, 3, 0.4], (p, x, s) => flowers(p, x, 122, 20, 5, [ASTER, WHITE, GLOW], s, 6), { n: 4, box: 44, move: windy(1.2, 0.8) }),
          plant(20, [0.8, 2.6, 0.4, 0.3, 0.5], (p, x, s) => fernBush(p, x, 123, vary(s, 1, 7, 10), sort(s, 2, [STRAW, RUSSET]), s), { n: 3, box: 46, move: windy(1.4, 0.2) }),
          plant(16, [0.8, 1.4, 0.2, 0.3, 0.4], (p, x, s) => mushroom(p, x, 124, vary(s, 1, 5, 8), vary(s, 2, 6, 8), sort(s, 3, [CRIMSON, COPPER]), WHITE, s, WHITE), { n: 3 }),
          plant(22, [0.2, 0.2, 1.2, 0.2, 2.6], (p, x, s) => pebbles(p, x, 123, 18, 3, STONE, s, 5, TURF), { n: 3 }),
          plant(90, [0.4, 0.3, 0.7, 0.4, 0.3], (p, x, s) => prints(p, x, 128, 6, 13, ramp('#7a5444'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2, 1.9, 2.3, 1.9, 2.6],
      of: [
        plant(40, [3, 0.8, 0.6, 0.3, 0.6], (p, x, s) => leafPile(p, x, GAME_HEIGHT + 2, vary(s, 1, 34, 44), vary(s, 2, 10, 14), LEAVES, s), { n: 3, box: 66 }),
        plant(38, [0.6, 3.4, 0.5, 0.3, 0.5], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, vary(s, 1, 12, 17), sort(s, 2, [RUSSET, COPPER]), s), { n: 3, box: 78, move: windy(1.9, 0.3) }),
        plant(34, [0.6, 0.3, 2, 3, 1], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 26, 4, 14, [STRAW, REED], s), { n: 3, box: 66, move: windy(2, 3.1) }),
        plant(36, [0.1, 0.1, 0.5, 0.1, 2.4], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 15, 10, STONE, s, { cap: TURF, facet: 6 }), { n: 2 }),
        plant(30, [0.2, 0.7, 0.1, 0.1, 0.2], (p, x, s) => stump(p, x, GAME_HEIGHT + 1, 12, 9, BARK, s), { n: 2, box: 44 }),
      ],
    }],
  },
]
