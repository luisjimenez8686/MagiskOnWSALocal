import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { anemone, brainCoral, branchCoral, fanCoral, kelp, tubes } from '../../art/flora'
import { arch } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { ramp, rgb, tone, type Painter, type Ramp } from '../../art/Painter'
import { MID_BASE, tide, W, wave } from '../../backgrounds/biomeKit'
import { ALGAE, KELP, LAGOON, lagoonSoil, ORANGE, PINK, PURPLE, REEF, SAND, shell, star, TEAL, WHITE, YELLOW } from '../../backgrounds/biomes/lagoon'
import { lagoonCritters } from '../../backgrounds/critters'
import { hash } from '../../sprites/dino/Raster'
import { motion } from '../../Motion'
import type { Stamp } from '../scapeKit'
import type { Layer } from '../scapeKit'
import { oneOf, patch, peak, pebbles, plant, vary } from '../shapes'

const CORALS = [ORANGE, PINK, PURPLE, YELLOW, TEAL] as const
const GRASS = ramp('#5f9a5a', 1, '#0f3f4a', '#d8ffc0')
const VENT = ramp('#5a5f6c', 1, '#101c30', '#d0e0e8')
const RUST = ramp('#b8683a', 1, '#3a2038', '#ffe0a8')
const STRATA = [REEF, ramp('#5f8088', 1, '#123a5e'), ramp('#86a39c', 1, '#123a5e')] as const
const BUBBLE = '#ecfff8'

/** Pradera de hierba marina: cintas que ondean con la corriente. */
function seagrass(p: Painter, x: number, base: number, w: number, n: number, h: number, r: Ramp, s: number): void {
  for (let i = 0; i < n; i++) {
    const bx = x + ((i + hash(i, s)) / n - 0.5) * w
    const t = h * (0.6 + hash(i, s + 1) * 0.6)
    for (let j = 0; j < t; j++) {
      const q = bx + Math.sin(j * 0.32 + i * 1.7 + s) * (0.6 + j * 0.07)
      p.put(q, base - j, tone(r, -0.5 + (j / t) * 1.1))
      if (j < t * 0.6) p.put(q + 1, base - j, tone(r, -0.8 + (j / t) * 0.9))
    }
  }
}

/** Chimenea del fondo: cono de minerales con su humo. */
function chimney(p: Painter, x: number, base: number, h: number, s: number): void {
  h = Math.round(h)
  p.begin()
  p.area(x - h * 0.7, base - h, x + h * 0.7, base, (px, py) => {
    const t = (base - py) / h
    const hw = 2.4 + Math.pow(1 - t, 2.2) * h * 0.42 + (p.noise(px < x ? 3 : 60, py, 4, s) - 0.5) * 3
    const u = (px - x) / hw
    if (Math.abs(u) > 1) return null
    if (t > 0.93 && Math.abs(px - x) < 2) return [20, 24, 40]
    return tone(p.noise(px, py, 5, s + 3) > 0.62 ? RUST : VENT, -u * 0.7 + p.relief(px, py, 5, s) * 0.8 + (t > 0.85 ? 0.3 : 0))
  })
  p.end()
  p.life.push(motion('smoke', x, base - h, 9, 34, '#8fa0b0', { c2: '#4f6478', s: s % 7 }), motion('bubbles', x - 5, base - h, 10, 60, BUBBLE, { s: s % 11 }))
}

/** Un coral cualquiera: ramas, cerebro o tubos (los que no se doblan). */
function hard(p: Painter, x: number, base: number, size: number, s: number): void {
  // Cada variedad, de otro color y de otra forma: con quince seguidas salen todas las combinaciones.
  const c = CORALS[s % 5] ?? PINK
  const k = s % 3
  if (k === 0) branchCoral(p, x, base, size, c, WHITE, s)
  else if (k === 1) brainCoral(p, x, base, size * 0.62, size * 0.52, c, s)
  else tubes(p, x, base, size * 0.8, c, s, 4)
}
const shine = (c: string, y: number): NonNullable<Stamp['glow']> => (p, x, s, e) => {
  if (!e.night) return
  p.glow(x, y, 17, 14, rgb(c), 0.28)
  p.life.push(motion('glow', x, y, 40, 34, c, { s: s % 7 }))
}

/** Laguna de Coral. Zonas: bosque de kelp, arrecife, bancos de arena, cañones y chimeneas del fondo. */
export const LAGOON_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.7,
    base: [{
      haze: 0.7,
      paint: (p) => {
        mass(p, 0, W, (x) => 94 + wave(x, [6, 2, 1], [3, 5, 0]), GROUND_Y, REEF, { facet: 13, relief: 24, seed: 4 })
        p.life.push(motion('fish', 20, 44, 260, 14, '#d8ecd0', { c2: '#ffffff', s: 5 }))
      },
    }],
    tiers: [
      {
        gap: [1.1, 0.85, 1.7, 0.6, 1],
        of: [
          plant(150, [1, 2, 1, 1, 1], (p, x, s) => peak(p, x, vary(s, 1, 120, 180), vary(s, 2, 22, 40), 112, REEF, s, { sharp: 0.7, facet: 12, relief: 22 }), { n: 3, box: 210 }),
          plant(90, [0.2, 0.4, 0.2, 3, 0.6], (p, x, s) => peak(p, x, vary(s, 1, 70, 104), vary(s, 2, 48, 66), 112, REEF, s, { sharp: 0.4, facet: 11, relief: 20, gully: 0.4 }), { n: 4, box: 130 }),
          plant(80, [0, 0, 0.1, 0.3, 2], (p, x, s) => {
            peak(p, x, vary(s, 1, 70, 100), vary(s, 2, 34, 46), 112, VENT, s, { sharp: 1.3, facet: 8, relief: 14, gully: 0.5 })
            p.life.push(motion('smoke', x, 74, 16, 36, '#8fa8b8', { c2: '#5a7488', s: s % 5 }))
          }, { n: 3, box: 130 }),
          // Arco submarino por el que cruzan los bancos de peces.
          plant(190, [1, 1, 1, 1, 0], (p, x, s) => {
            arch(p, x, 112, 96, 48, 22, STRATA, s, { ink: 0.2, shadow: 0.1 })
            p.life.push(motion('fish', x - 90, 74, 180, 18, '#e8f4d8', { c2: '#ffffff', s: 2 }))
          }, { few: 2, n: 1, box: 230 }),
        ],
      },
      { gap: [0.7, 2.6, 4, 3, 4], of: [plant(34, [1, 1, 1, 1, 1], (p, x, s) => { for (const dx of [-9, 0, 10]) kelp(p, x + dx, 102, vary(s, dx + 20, 34, 52), KELP, s + dx) }, { n: 4, box: 80, move: { ...tide(2, 0.8), root: 102 } })] },
    ],
  },
  {
    plane: 'hills',
    haze: 0.44,
    base: [{
      haze: 0.44,
      paint: (p) => {
        mass(p, 0, W, (x) => 105 + wave(x, [3, 3, 2], [2, 8, 0]), GROUND_Y, REEF, { facet: 10, moss: ALGAE, relief: 18, seed: 9 })
        p.life.push(motion('fish', 60, 56, 300, 18, '#f0c040', { c2: '#fff4c0', s: 3 }), motion('fish', 200, 72, 270, 14, '#ec7890', { c2: '#ffe0e4', s: 6 }))
      },
    }],
    tiers: [
      {
        gap: [1.4, 0.75, 1.6, 0.6, 1.1],
        of: [
          plant(90, [1, 2, 0.4, 1.4, 0.6], (p, x, s) => {
            const h = vary(s, 1, 14, 26)
            peak(p, x, vary(s, 2, 70, 104), h, 116, REEF, s, { sharp: 0.6, facet: 9, moss: ALGAE, relief: 16 })
            for (let i = 0; i < 4; i++) hard(p, x - 26 + i * 17, 115 - h * (1 - Math.abs(i - 1.5) / 2.4) + 3, vary(s, i + 5, 11, 17), s + i * 3)
          }, { n: 4, box: 140 }),
          plant(56, [0.4, 0.3, 0.1, 3, 0.6], (p, x, s) => {
            rock(p, x - 6, 117, vary(s, 1, 16, 24), vary(s, 2, 34, 52), REEF, s, { cap: ALGAE, facet: 8, sharp: 0.8 })
            rock(p, x + 16, 117, 12, vary(s, 3, 16, 28), REEF, s + 4, { cap: ALGAE, facet: 7 })
          }, { n: 4, box: 90 }),
          plant(100, [0.3, 0.2, 2, 0, 0.3], (p, x, s) => peak(p, x, vary(s, 1, 84, 120), vary(s, 2, 8, 14), 117, SAND, s, { sharp: 0.6, rough: 0.05, relief: 14 }), { n: 2, box: 150 }),
          plant(30, [0, 0, 0, 0.2, 3], (p, x, s) => chimney(p, x, 114, vary(s, 1, 20, 32), s), { n: 3, box: 90 }),
        ],
      },
      {
        gap: [0.62, 1.3, 2.6, 1.8, 1.6],
        of: [
          plant(30, [5, 0.5, 0.5, 0.6, 0.3], (p, x, s) => { for (const dx of [-8, 1, 9]) kelp(p, x + dx, 113, vary(s, dx + 20, 40, 74), KELP, s + dx) }, { n: 5, box: 80, move: { ...tide(3, 1.4), root: 113 } }),
          plant(22, [0.3, 3, 0.4, 0.8, 0.3], (p, x, s) => fanCoral(p, x, 114, vary(s, 1, 9, 14), oneOf(s, 2, CORALS), s), { n: 5, box: 60, move: tide(1.1, 2) }),
          plant(26, [0.4, 0.4, 2, 0.3, 0.4], (p, x, s) => seagrass(p, x, 114, 26, 9, 9, GRASS, s), { n: 3, box: 46, move: tide(1.4, 0.3) }),
        ],
      },
    ],
    over: LAGOON.air?.[2] ? [{ ...LAGOON.air[2], haze: 0 }] : [],
  },
  {
    plane: 'mid',
    haze: 0.12,
    base: [{
      haze: 0.12,
      paint: (p) => {
        mass(p, 0, W, (x) => 115 + wave(x, [3, 3, 1], [1.5, 8, 0]), GAME_HEIGHT, SAND, { relief: 14, seed: 12 })
        p.life.push(motion('fish', 40, 66, 400, 22, '#f08a3a', { c2: '#fff0dc', s: 7 }))
      },
    }],
    tiers: [
      {
        gap: [2.4, 1.15, 2.8, 0.95, 1.9],
        of: [
          // Peñón con su jardín de coral.
          plant(86, [1, 3, 0.4, 1.6, 0.3], (p, x, s) => {
            const h = vary(s, 1, 30, 48)
            rock(p, x, MID_BASE + 4, vary(s, 2, 30, 40), h, REEF, s, { cap: ALGAE, facet: 10 })
            hard(p, x - 14, MID_BASE + 8 - h * 0.86, 21, s + 2)
            hard(p, x + 12, MID_BASE + 9 - h * 0.88, 17, s + 5)
            hard(p, x - 32, MID_BASE + 3, 23, s + 8)
            hard(p, x + 36, MID_BASE + 3, 18, s + 11)
            p.life.push(motion('bubbles', x - 5, 112, 10, 76, BUBBLE, { s: s % 9 }))
          }, { n: 5, box: 170, glow: shine('#b98aff', 96) }),
          plant(60, [0.4, 0.2, 0.2, 4, 0.5], (p, x, s) => {
            rock(p, x - 8, MID_BASE + 4, vary(s, 1, 18, 26), vary(s, 2, 50, 76), REEF, s, { cap: ALGAE, facet: 10, sharp: 0.9 })
            rock(p, x + 18, MID_BASE + 4, 15, vary(s, 3, 24, 38), REEF, s + 3, { cap: ALGAE, facet: 8 })
            brainCoral(p, x + 30, MID_BASE + 3, 10, 8, oneOf(s, 4, CORALS), s)
          }, { n: 4, box: 110 }),
          plant(110, [0.6, 0.2, 3, 0, 0.6], (p, x, s) => {
            peak(p, x, vary(s, 1, 90, 124), vary(s, 2, 9, 15), MID_BASE + 6, SAND, s, { sharp: 0.6, rough: 0.05, relief: 12 })
            for (const dx of [-20, 14]) anemone(p, x + dx, MID_BASE + 2, 8, oneOf(s + dx, 1, CORALS), WHITE, s + dx)
          }, { n: 3, box: 150 }),
          plant(56, [0, 0, 0, 0.3, 5], (p, x, s) => {
            chimney(p, x - 10, MID_BASE + 3, vary(s, 1, 34, 52), s)
            chimney(p, x + 14, MID_BASE + 3, vary(s, 2, 18, 30), s + 4)
            for (const dx of [-26, 27]) tubes(p, x + dx, MID_BASE + 3, 15, WHITE, s + dx, 5)
          }, {
            n: 4,
            box: 130,
            glow: (p, x, s, e) => {
              p.glow(x - 10, 114, 24, 12, rgb('#ffb060'), e.night ? 0.42 : 0.2)
              if (e.night) p.life.push(motion('glow', x - 8, 108, 56, 40, '#ffa060', { s: s % 7 }))
            },
          }),
        ],
      },
      {
        gap: [0.6, 1.5, 2.7, 2.4, 2],
        of: [
          plant(36, [6, 0.5, 0.4, 0.8, 0.2], (p, x, s) => {
            for (const dx of [-11, 0, 11]) kelp(p, x + dx, MID_BASE + 3, vary(s, dx + 20, 60, 94), KELP, s + dx)
            if (s % 3 === 0) p.life.push(motion('bubbles', x - 7, 116, 14, 84, BUBBLE, { s: s % 11 }))
          }, { n: 5, box: 90, move: tide(4.4, 0.6) }),
          plant(34, [0.3, 3, 0.4, 1, 0.4], (p, x, s) => fanCoral(p, x, MID_BASE + 3, vary(s, 1, 15, 23), oneOf(s, 2, CORALS), s), { n: 5, box: 80, move: tide(1.8, 3.4), glow: shine('#ffb060', 104) }),
          plant(30, [0.4, 2, 0.6, 0.6, 0.6], (p, x, s) => anemone(p, x, MID_BASE + 3, vary(s, 1, 9, 13), oneOf(s, 2, CORALS), oneOf(s, 3, [WHITE, YELLOW, PINK]), s), { n: 4, box: 60, move: tide(1.6, 1.2), glow: shine('#5dffd8', 112) }),
          plant(40, [0.8, 0.4, 3, 0.4, 0.5], (p, x, s) => seagrass(p, x, MID_BASE + 3, 40, 14, vary(s, 1, 14, 22), GRASS, s), { n: 4, box: 70, move: tide(2.4, 2.2) }),
        ],
      },
      {
        gap: [1.7, 0.95, 2.2, 1.4, 1.6],
        of: [
          plant(30, [0.6, 3, 0.4, 1, 0.4], (p, x, s) => hard(p, x, MID_BASE + 3, vary(s, 1, 22, 36), s), { n: 7, box: 80, glow: shine('#ff7ab8', 106) }),
          plant(24, [1, 1, 1, 1, 1], (p, x, s) => pebbles(p, x, MID_BASE + 3, 20, 3, REEF, s, 7, ALGAE), { n: 3 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => lagoonSoil(p) }, ...LAGOON.ground.slice(1, 3)],
    critters: lagoonCritters,
    tiers: [
      {
        gap: [1.7, 1.6, 2.2, 1.5, 1.3],
        of: [
          plant(150, [2, 0.4, 0.6, 0.3, 0], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#8fa868', 1, '#2a5a5a'), s, { speck: GRASS, light: 0.1 }), { box: 200 }),
          plant(150, [0, 1.6, 0, 1.6, 0], (p, x, s) => patch(p, x, 170, 121, 5, REEF, s, { speck: oneOf(s, 1, CORALS), light: 0.1 }), { n: 3, box: 200 }),
          plant(150, [0, 0, 0, 0.2, 2], (p, x, s) => patch(p, x, 170, 121, 6, VENT, s, { speck: RUST, light: 0 }), { box: 200 }),
        ],
      },
      {
        gap: [1.5, 1.5, 1.5, 1.7, 1.8],
        of: [
          plant(26, [3, 0.8, 2, 0.6, 0.2], (p, x, s) => seagrass(p, x, 124, 24, 8, 9, GRASS, s), { n: 4, box: 46, move: tide(1.8, 1.3) }),
          plant(20, [0.4, 1, 1.6, 0.6, 0.3], (p, x, s) => star(p, Math.round(x), Math.round(vary(s, 1, 128, 134)), oneOf(s, 2, CORALS)), { n: 4 }),
          plant(16, [0.4, 0.6, 2, 0.5, 0.4], (p, x, s) => shell(p, Math.round(x), Math.round(vary(s, 1, 128, 135))), { n: 3 }),
          plant(24, [0.2, 2.2, 0.1, 0.8, 0.2], (p, x, s) => hard(p, x, 124, vary(s, 1, 9, 14), s), { n: 6, box: 46 }),
          plant(18, [0.2, 1.2, 0.3, 0.4, 0.8], (p, x, s) => anemone(p, x, 124, 6, oneOf(s, 1, CORALS), WHITE, s), { n: 3, box: 40, move: tide(1, 0.4) }),
          plant(24, [0.4, 0.5, 0.3, 2.4, 1.4], (p, x, s) => pebbles(p, x, 124, 20, 3, REEF, s, 5, ALGAE), { n: 4 }),
          plant(16, [0, 0, 0, 0, 1.6], (p, x, s) => chimney(p, x, 124, vary(s, 1, 9, 13), s), { n: 2, box: 50 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [1.8, 1.9, 2.4, 2.4, 2.6],
      of: [
        plant(36, [3, 0.8, 2.4, 0.6, 0.3], (p, x, s) => seagrass(p, x, GAME_HEIGHT, 34, 12, 14, ALGAE, s), { n: 3, box: 70, move: tide(2.4, 0.4) }),
        plant(32, [0.3, 3, 0.3, 0.8, 0.3], (p, x, s) => hard(p, x, GAME_HEIGHT + 2, vary(s, 1, 14, 19), s), { n: 6, box: 66 }),
        plant(36, [0.2, 0.4, 0.2, 2.4, 1.4], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 16, 11, REEF, s, { cap: ALGAE, facet: 6 }), { n: 3 }),
        plant(26, [0, 0.1, 0, 0.2, 1.6], (p, x, s) => tubes(p, x, GAME_HEIGHT + 2, 14, WHITE, s, 5), { n: 2, box: 50 }),
      ],
    }],
  },
]
