import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { cycad, fernBush, snag } from '../../art/flora'
import { arch, column, crystals } from '../../art/geo'
import { clump, mass, rock } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { hash } from '../../sprites/dino/Raster'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { AMBER, canyonSoil, PALE, ROCK, SAGE } from '../../backgrounds/biomes/canyon'
import { canyonCritters } from '../../backgrounds/critters'
import { buried } from '../../backgrounds/biomes/dunes'
import { ammonite } from '../../backgrounds/biomes/valley'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { flowers, log, oneOf, patch, pebbles, plant, prints, tufts, vary } from '../shapes'

const SOFT = { ink: 0.2, shadow: 0.1 } as const
const HILL = { ink: 0.4, shadow: 0.2 } as const
const DRY = ramp('#8d7358')
const STRAW = ramp('#c8a850')
const OLIVE = ramp('#8ea04a')
const PLUM = ramp('#b0647a')
const GOLD = ramp('#f0c040')

/** Veta de ámbar que cruza una pared de roca. */
function vein(p: Painter, x: number, y: number, len: number, s: number, fat = 3): void {
  const slope = (hash(s, 3) - 0.5) * 0.8
  for (let k = 0; k < len; k++) {
    const q = k / (len - 1)
    const yy = y + (p.noise(k, 0, 13, s + 4) - 0.5) * 16 + (k - len / 2) * slope
    const h = 1 + Math.sin(q * Math.PI) * fat * (0.6 + p.noise(x + k, 0, 5, s) * 0.8)
    p.put(x + k, yy - h - 1, ROCK[4][0])
    for (let j = -h; j <= h; j++) p.put(x + k, yy + j, tone(AMBER, (-j / h) * 0.7 + (p.noise(x + k, yy + j, 4, s + 2) - 0.4) * 1.2))
    p.put(x + k, yy + h + 1, ROCK[4][1])
  }
  p.life.push(motion('sparkle', x, y - 5, len, 16, '#fff0b0', { s: s % 9 }))
}

/** Cañón del Ámbar. Zonas: mesas, agujas, matorral, vetas de ámbar y bosque seco. */
export const CANYON_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.5,
    base: [{ haze: 0.5, paint: (p) => mass(p, 0, W, (x) => 101 + wave(x, [3, 4, 1]), GROUND_Y, ramp('#d6a06c', 0.8), { relief: 18, seed: 5 }) }],
    tiers: [
      {
        gap: [0.95, 0.9, 1.7, 1, 1.5],
        of: [
          plant(110, [3, 0.4, 1, 1, 1], (p, x, s) => {
            const w = vary(s, 1, 70, 104)
            column(p, x, vary(s, 2, 54, 72), 112, w, w * 1.28, PALE, { band: 5, seed: s, talus: 14, end: SOFT })
          }, { n: 4, box: 170 }),
          plant(56, [0.6, 3, 0.8, 0.8, 0.8], (p, x, s) => {
            for (const [dx, dy, w] of [[-16, 12, 9], [2, 0, 13], [18, 18, 8]] as const) column(p, x + dx, vary(s, dx, 48, 58) + dy, 112, w, w * 1.7, PALE, { band: 5, seed: s + dx, talus: 8, waist: 0.2, end: SOFT })
          }, { n: 4, box: 100 }),
          plant(90, [1, 0.6, 1.4, 2, 1], (p, x, s) => {
            column(p, x - 14, vary(s, 1, 74, 84), 112, 40, 58, PALE, { band: 5, seed: s, talus: 12, end: SOFT })
            column(p, x + 26, vary(s, 2, 84, 92), 112, 20, 34, PALE, { band: 5, seed: s + 3, talus: 9, end: SOFT })
          }, { n: 3, box: 140 }),
          // Arco colosal recortado en el horizonte.
          plant(170, [1, 1, 1, 0, 0], (p, x, s) => arch(p, x, 112, 104, 52, 20, PALE, s, SOFT), { few: 1, n: 1, box: 230 }),
          // Tres frailes de piedra.
          plant(120, [0, 1, 0, 1, 1], (p, x, s) => {
            for (const [dx, t, w] of [[-34, 58, 15], [0, 46, 19], [33, 63, 13]] as const) column(p, x + dx, t, 112, w * 1.25, w * 1.7, PALE, { band: 4, seed: s + dx, talus: 12, waist: 0.34, end: SOFT })
          }, { few: 2, box: 160 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.22,
    base: [{ haze: 0.22, paint: (p) => mass(p, 0, W, (x) => 109 + wave(x, [2, 5, 0], [1.5, 9, 2]), GROUND_Y, ramp('#c98a52', 0.9), { relief: 14, seed: 9 }) }],
    tiers: [
      {
        gap: [1, 0.85, 2.2, 1.1, 1.8],
        of: [
          plant(80, [3, 0.4, 0.6, 1, 0.6], (p, x, s) => {
            const w = vary(s, 1, 44, 66)
            column(p, x, vary(s, 2, 72, 84), 118, w, w * 1.28, ROCK, { band: 5, seed: s, talus: 15, end: HILL })
            p.life.push(motion('dust', x - 36, 112, 76, 9, '#f6d8ac', { s: s % 11 }))
          }, { n: 4, box: 130 }),
          plant(38, [0.5, 3.4, 0.4, 0.7, 0.5], (p, x, s) => {
            const w = vary(s, 1, 11, 16)
            column(p, x, vary(s, 2, 66, 82), 118, w, w * 1.6, ROCK, { band: 5, seed: s, talus: 9, waist: 0.28, end: HILL })
            if (s % 2) column(p, x + 14, vary(s, 3, 88, 96), 118, 8, 14, ROCK, { band: 5, seed: s + 4, talus: 6, waist: 0.2, end: HILL })
          }, { n: 4, box: 76 }),
          plant(84, [0.12, 0.35, 0.05, 0.12, 0.05], (p, x, s) => arch(p, x, 118, vary(s, 1, 40, 54), vary(s, 2, 24, 32), 13, ROCK, s, HILL), { box: 130 }),
          plant(44, [0.7, 0.5, 1.4, 1.4, 1], (p, x, s) => {
            rock(p, x - 6, 117, vary(s, 1, 14, 20), vary(s, 2, 12, 20), ROCK[0], s, { facet: 7, end: HILL })
            rock(p, x + 14, 117, 9, 9, ROCK[2], s + 4, { facet: 5, end: HILL })
          }, { n: 3, box: 80 }),
        ],
      },
      {
        gap: [1.6, 1.7, 0.8, 1.7, 1],
        of: [
          plant(26, [1, 1, 3, 1, 1], (p, x, s) => tufts(p, x, 115, 22, 4, 5, [SAGE, OLIVE], s), { n: 4, box: 50, move: windy(0.8, 1.2) }),
          plant(22, [0.2, 0.2, 0.7, 0.2, 2.4], (p, x, s) => snag(p, x, 115, vary(s, 1, 20, 32), DRY, s, 4), { n: 4, box: 60 }),
          plant(20, [0.3, 0.3, 1.6, 0.4, 0.4], (p, x, s) => cycad(p, x, 116, vary(s, 1, 14, 20), OLIVE, ramp('#9a6a3e'), s), { n: 3, box: 50, move: windy(0.8, 2.6) }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.09,
    base: [{ haze: 0.09, paint: (p) => mass(p, 0, W, (x) => 115 + wave(x, [2, 4, 1], [1, 9, 0]), GAME_HEIGHT, ramp('#bd7440'), { relief: 10, seed: 19 }) }],
    tiers: [
      {
        gap: [1.25, 1.35, 3.4, 1.3, 2.6],
        of: [
          plant(80, [3, 0.3, 0.6, 0.7, 0.5], (p, x, s) => {
            const w = vary(s, 1, 44, 62)
            column(p, x, vary(s, 2, 62, 80), MID_BASE + 2, w, w * 1.25, ROCK, { band: 6, seed: s, talus: 13 })
          }, { n: 4, box: 130 }),
          plant(44, [0.4, 4, 0.5, 0.4, 0.5], (p, x, s) => {
            const w = vary(s, 1, 17, 23)
            column(p, x, vary(s, 2, 50, 68), MID_BASE + 2, w, w * 1.55, ROCK, { band: 6, seed: s, talus: 12, waist: vary(s, 3, 0.24, 0.4) })
            if (s % 3) column(p, x + 23, vary(s, 4, 78, 92), MID_BASE + 2, 12, 20, ROCK, { band: 6, seed: s + 5, talus: 8, waist: 0.3 })
          }, { n: 5, box: 100 }),
          // Pared con su veta.
          plant(86, [0.2, 0.2, 0, 4, 0.2], (p, x, s) => {
            const w = vary(s, 1, 52, 64)
            column(p, x, vary(s, 2, 68, 80), MID_BASE + 2, w, w * 1.2, ROCK, { band: 6, seed: s, talus: 13 })
            vein(p, Math.round(x - w * 0.42), Math.round(vary(s, 5, 90, 98)), Math.round(w * vary(s, 6, 0.55, 0.8)), s)
            if (s % 2) vein(p, Math.round(x - w * 0.1), 106, Math.round(w * 0.4), s + 3, 1.6)
          }, {
            n: 5,
            box: 150,
            glow: (p, x, s, e) => {
              if (!e.lit) return
              p.glow(x, 97, 26, 15, rgb('#ffb42e'), 0.28)
              p.life.push(motion('glow', x, 97, 60, 34, '#ffb42e', { s: s % 7 }))
            },
          }),
          plant(56, [0.7, 0.8, 1.6, 1.2, 1.4], (p, x, s) => {
            rock(p, x - 8, MID_BASE + 2, vary(s, 1, 18, 25), vary(s, 2, 18, 30), oneOf(s, 3, [ROCK[0], ROCK[2], ROCK[4]]), s, { facet: 9 })
            rock(p, x + 17, MID_BASE + 2, 11, vary(s, 3, 9, 15), ROCK[2], s + 6, { facet: 7 })
          }, { n: 4 }),
          plant(96, [0.12, 0.4, 0.06, 0.05, 0.05], (p, x, s) => arch(p, x, MID_BASE + 2, vary(s, 1, 44, 56), vary(s, 2, 32, 42), 15, ROCK, s), { box: 160 }),
        ],
      },
      {
        gap: [1.4, 1.4, 0.9, 1.1, 0.95],
        of: [
          plant(38, [0.4, 0.3, 0.6, 0.3, 4], (p, x, s) => snag(p, x, MID_BASE + 1, vary(s, 1, 36, 66), DRY, s, 5 + (s % 3)), { n: 5, box: 110, move: windy(0.7, 1.3) }),
          plant(30, [0.5, 0.3, 2.2, 0.4, 0.5], (p, x, s) => cycad(p, x, MID_BASE + 1, vary(s, 1, 28, 40), OLIVE, ramp('#9a6a3e'), s), { n: 3, box: 90, move: windy(1.7, 1.1) }),
          plant(26, [1.4, 1.4, 3, 1, 1.6], (p, x, s) => tufts(p, x, MID_BASE + 2, 20, 4, 11, [SAGE, STRAW], s), { n: 5, box: 54, move: windy(2.1, 0.5) }),
          plant(26, [0.1, 0.1, 0.1, 3, 0.1], (p, x, s) => crystals(p, x, MID_BASE + 1, vary(s, 1, 14, 25), AMBER, s, 4 + (s % 2)), {
            n: 4,
            box: 90,
            glow: (p, x, s, e) => {
              if (!e.lit) return
              p.glow(x, 112, 17, 14, rgb('#ffb42e'), 0.3)
              p.life.push(motion('glow', x, 112, 40, 32, '#ffb42e', { s: s % 7 }))
            },
          }),
          plant(26, [0.4, 0.4, 2, 0.3, 0.4], (p, x, s) => clump(p, x, MID_BASE - 3, vary(s, 1, 10, 15), vary(s, 2, 6, 9), SAGE, s, { flat: true, dots: oneOf(s, 3, [GOLD, PLUM]), dotAmount: 0.1 }), { n: 3, box: 56, move: windy(1.3, 2.4) }),
          plant(54, [0.2, 0.2, 0.3, 0.2, 1.4], (p, x, s) => log(p, x, MID_BASE + 1, vary(s, 1, 36, 52), 9, DRY, s), { box: 90 }),
          plant(52, [0.3, 0.2, 0.2, 0.2, 0.6], (p, x, s) => buried(p, x - 26, MID_BASE + 2, vary(s, 1, 24, 32)), { box: 90 }),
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
        canyonSoil(p)
        for (const [x, w] of [[30, 90], [200, 110], [360, 90]] as const) p.life.push(motion('dust', x, 122, w, 6, '#ffe4ba', { s: x }))
      },
    }],
    critters: canyonCritters,
    tiers: [
      {
        gap: [1.6, 1.5, 1.4, 1.5, 1.6],
        of: [
          plant(160, [1, 0, 1, 0, 1], (p, x, s) => patch(p, x, 180, 121, 5, ramp('#e8c088', 0.8), s, { speck: STRAW }), { box: 210 }),
          plant(150, [1, 2, 0, 0.4, 0], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#a5522f'), s, { speck: ROCK[3], light: 0.1 }), { box: 200 }),
          plant(150, [0, 0, 0, 2, 0], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#c98a3a'), s, { speck: AMBER }), { box: 200 }),
          plant(160, [0, 0, 2, 0, 0.3], (p, x, s) => patch(p, x, 180, 121, 4, SAGE, s, { speck: GOLD, light: 0.1 }), { box: 210 }),
        ],
      },
      {
        gap: [1.9, 1.9, 1.5, 1.7, 1.8],
        of: [
          plant(24, [1, 0.8, 2.6, 0.6, 1.2], (p, x, s) => tufts(p, x, 122, 20, 4, 7, [SAGE, STRAW, ramp('#b9a24e')], s), { n: 5, box: 50, move: windy(1.8, 0.4) }),
          plant(22, [1.4, 2, 0.5, 0.8, 0.8], (p, x, s) => pebbles(p, x, 123, 18, 3, oneOf(s, 1, [ROCK[0], ROCK[2], ROCK[3]]), s, 4.5), { n: 5 }),
          plant(14, [0.1, 0.1, 0, 2.4, 0], (p, x, s) => crystals(p, x, 123, vary(s, 1, 6, 10), AMBER, s, 3), { n: 3, glow: (p, x, _s, e) => (e.lit ? p.glow(x, 119, 9, 7, rgb('#ffb42e'), 0.35) : undefined) }),
          plant(22, [0, 0, 1.4, 0, 0.2], (p, x, s) => flowers(p, x, 122, 20, 4, [GOLD, PLUM], s, 5, [120, 128, 70]), { n: 3, box: 44, move: windy(1, 1.9) }),
          plant(36, [0.2, 0.2, 0.2, 0.2, 1.4], (p, x, s) => log(p, x, 124, vary(s, 1, 20, 32), 5, DRY, s), { n: 3 }),
          plant(16, [0.5, 0.3, 0.2, 0.7, 0.3], (p, x, s) => ammonite(p, x, vary(s, 1, 130, 136), 3), { n: 2, box: 40 }),
          plant(90, [0.5, 0.3, 0.6, 0.2, 0.5], (p, x, s) => prints(p, x, 127, 6, 13, ramp('#a8683c'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.8, 2.6, 2.2, 2.7, 2.6],
      of: [
        plant(36, [2, 3, 0.6, 1.4, 1], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, vary(s, 1, 11, 18), vary(s, 2, 7, 12), ROCK[2], s, { facet: 6 }), { n: 4 }),
        plant(34, [1, 0.6, 3, 0.6, 1.4], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 24, 3, 12, [ramp('#b59a4a'), SAGE], s), { n: 4, box: 70, move: windy(2.1, 2.6) }),
        plant(30, [0, 0, 1, 0, 0.3], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, 12, SAGE, s), { box: 64, move: windy(1.8, 1.2) }),
        plant(30, [0, 0, 0, 1.6, 0], (p, x, s) => crystals(p, x, GAME_HEIGHT + 2, 12, AMBER, s, 4), { box: 60 }),
        plant(44, [0.1, 0.1, 0.1, 0.1, 1.4], (p, x, s) => log(p, x, GAME_HEIGHT + 1, 38, 7, DRY, s), { box: 70 }),
      ],
    }],
  },
]
