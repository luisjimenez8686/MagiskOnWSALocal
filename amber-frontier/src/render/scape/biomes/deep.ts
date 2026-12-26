import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { boneFall, glassSponge, tubeWorms } from '../../art/floraDeep'
import { anemone, fanCoral, tubes } from '../../art/flora'
import { seaLily, seaPen, whips } from '../../art/floraReef'
import { basalt } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { ramp, tone, type Painter } from '../../art/Painter'
import { MID_BASE, tide, W, wave } from '../../backgrounds/biomeKit'
import { AMBER, BONE, CRUST, CYAN, DEEP, deepSoil, ember, FILM, GLASSES, PLUME, ROSE, SILT, SLATE, STALK, VIOLET } from '../../backgrounds/biomes/deep'
import { deepCritters } from '../../backgrounds/critters'
import { motion } from '../../Motion'
import { sort } from '../flora/sort'
import type { Layer } from '../scapeKit'
import { patch, peak, pebbles, plant, pond, vary } from '../shapes'

const LILY = [ROSE, AMBER, VIOLET] as const
const BASALT = ramp('#4a5470', 1, '#0e1436', '#c8d8f4')
const BRINE = ramp('#2f5a8a', 1, '#0c1a48', '#a8f0ff')
const MAT = ramp('#e8eef0', 0.8, '#6a86a8')
const BUBBLE = '#dff4ff'

/** Chimenea de carbonato: agujas pálidas de las que sale agua templada (no humo negro, que es de la Laguna). */
function spire(p: Painter, x: number, base: number, h: number, s: number): void {
  for (const [d, k] of [[-0.24, 0.62], [0.26, 0.5], [0, 1]] as const) {
    const hh = h * k
    const cx = x + d * h
    p.begin()
    p.area(cx - hh * 0.3, base - hh, cx + hh * 0.3 + 1, base + 1, (px, py) => {
      const t = (base - py) / hh
      const hw = 1.4 + (1 - t) ** 1.3 * hh * 0.17 + (p.noise(px < cx ? 2 : 40, py, 5, s + k * 9) - 0.5) * 4 + (Math.round(base - py) % 9 < 3 ? 1.4 : 0)
      const u = (px - cx) / hw
      return Math.abs(u) > 1 ? null : tone(p.noise(px, py, 6, s + 3) > 0.66 ? CRUST : MAT, -u * 0.6 - 0.15 + p.relief(px, py, 5, s) * 0.6 + t * 0.35)
    })
    p.end({ ink: 0.5, shadow: 0.25 })
  }
  p.life.push(motion('bubbles', x - 5, base - h, 10, 56, BUBBLE, { s: s % 11 }))
}

/** Jardín Abisal. Zonas: pradera de lirios, castillos de cristal, cementerio de gigantes, paredones y filtraciones. */
export const DEEP_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.7,
    base: [{
      haze: 0.7,
      paint: (p) => {
        mass(p, 0, W, (x) => 95 + wave(x, [6, 2, 1], [3, 5, 0]), GROUND_Y, SLATE, { facet: 14, relief: 24, seed: 4 })
        p.life.push(motion('fish', 20, 50, 260, 14, '#a8d4f0', { c2: '#ffffff', s: 5 }))
      },
    }],
    tiers: [
      {
        gap: [1.2, 1, 1.5, 0.5, 0.9],
        of: [
          plant(160, [1, 1.4, 1, 0.8, 1], (p, x, s) => peak(p, x, vary(s, 1, 130, 190), vary(s, 2, 20, 38), 112, SLATE, s, { sharp: 0.7, facet: 13, relief: 22 }), { n: 3, box: 220 }),
          // Paredones: el borde por el que la meseta cae a la fosa.
          plant(110, [0.2, 0.4, 0.1, 3.4, 0.4], (p, x, s) => peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 54, 72), 112, SLATE, s, { flat: 0.6, sharp: 0.5, rough: 0.12, facet: 12, relief: 20, gully: 0.6 }), { n: 4, box: 160 }),
          plant(80, [0, 0, 0.1, 0.3, 2], (p, x, s) => {
            peak(p, x, vary(s, 1, 70, 100), vary(s, 2, 30, 44), 112, BASALT, s, { sharp: 1.2, facet: 9, relief: 14, gully: 0.5 })
            p.life.push(motion('smoke', x, 78, 14, 34, '#9ab8d8', { c2: '#5a78a8', s: s % 5 }))
          }, { n: 3, box: 130 }),
          // Un costillar inmenso, medio borrado por la distancia.
          plant(200, [0.4, 0.2, 2, 0.2, 0.1], (p, x, s) => boneFall(p, x, 112, 170, BONE, s), { few: 3, n: 2, box: 250 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.44,
    base: [{
      haze: 0.44,
      paint: (p) => {
        mass(p, 0, W, (x) => 106 + wave(x, [3, 3, 2], [2, 8, 0]), GROUND_Y, SLATE, { facet: 11, moss: FILM, relief: 18, seed: 9 })
        p.life.push(motion('fish', 60, 60, 300, 18, '#8ae8ff', { c2: '#ffffff', s: 3 }), motion('fish', 210, 78, 250, 12, '#e8a0ff', { c2: '#ffffff', s: 6 }))
      },
    }],
    tiers: [
      {
        gap: [1.5, 1.5, 1.6, 0.55, 1.2],
        of: [
          plant(110, [1.2, 1.4, 1, 0.4, 1], (p, x, s) => peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 9, 18), 117, SILT, s, { sharp: 0.6, rough: 0.05, relief: 14 }), { n: 3, box: 160 }),
          plant(66, [0.3, 0.4, 0.2, 3.4, 0.5], (p, x, s) => {
            rock(p, x - 7, 117, vary(s, 1, 18, 26), vary(s, 2, 38, 58), SLATE, s, { cap: FILM, facet: 9, sharp: 0.9 })
            rock(p, x + 17, 117, 13, vary(s, 3, 18, 30), SLATE, s + 4, { cap: FILM, facet: 7 })
          }, { n: 4, box: 100 }),
          plant(40, [0.3, 3, 0.4, 0.5, 0.3], (p, x, s) => {
            glassSponge(p, x - 8, 115, vary(s, 1, 11, 16), vary(s, 2, 20, 32), sort(s, 6, GLASSES), s)
            glassSponge(p, x + 8, 116, vary(s, 3, 8, 11), vary(s, 4, 13, 19), sort(s, 7, GLASSES), s + 2)
          }, { n: 4, box: 60, glow: (p, x, s, e) => ember(p, e, x - 4, 100, 17, '#6ad8ff', s, 0.8) }),
          plant(90, [0.1, 0.1, 2, 0, 0.1], (p, x, s) => boneFall(p, x, 116, vary(s, 1, 66, 90), BONE, s), { n: 3, box: 130 }),
          plant(30, [0, 0, 0, 0.1, 3], (p, x, s) => spire(p, x, 115, vary(s, 1, 20, 32), s), { n: 3, box: 90 }),
        ],
      },
      {
        gap: [0.55, 1.6, 1.9, 1.7, 1.7],
        of: [
          plant(28, [5, 0.6, 0.6, 0.6, 0.4], (p, x, s) => {
            seaLily(p, x - 8, 114, vary(s, 1, 22, 34), sort(s, 2, LILY), STALK, s)
            seaLily(p, x + 7, 115, vary(s, 3, 16, 26), sort(s, 3, LILY), STALK, s + 3)
          }, { n: 6, box: 60, move: tide(1.4, 0.8) }),
          plant(22, [0.4, 0.8, 0.3, 2.4, 0.3], (p, x, s) => fanCoral(p, x, 114, vary(s, 1, 9, 14), sort(s, 2, [ROSE, VIOLET, AMBER]), s), { n: 3, box: 60, move: tide(1.1, 2) }),
        ],
      },
    ],
    over: DEEP.air?.[1] ? [{ ...DEEP.air[1], haze: 0 }] : [],
  },
  {
    plane: 'mid',
    haze: 0.12,
    base: [{
      haze: 0.12,
      paint: (p) => {
        mass(p, 0, W, (x) => 116 + wave(x, [2.5, 3, 1], [1.5, 7, 0]), GAME_HEIGHT, SILT, { relief: 14, seed: 12 })
        p.life.push(motion('fish', 40, 70, 400, 20, '#ffa8d8', { c2: '#ffffff', s: 7 }))
      },
    }],
    tiers: [
      {
        gap: [3, 1.5, 1, 0.9, 1.7],
        of: [
          plant(150, [0.2, 0.1, 4, 0.1, 0.2], (p, x, s) => {
            boneFall(p, x, MID_BASE + 4, vary(s, 1, 116, 156), BONE, s)
            for (const d of [-0.36, 0.1, 0.34]) anemone(p, x + d * 130, MID_BASE + 3, 7, sort(s + Math.round(d * 70), 2, [CYAN, ROSE, AMBER]), STALK, s + Math.round(d * 9))
          }, { n: 4, box: 200 }),
          // Paredón con abanicos y látigos colgados de sus repisas.
          plant(74, [0.3, 0.4, 0.2, 5, 0.4], (p, x, s) => {
            const h = vary(s, 1, 52, 84)
            rock(p, x - 9, MID_BASE + 4, vary(s, 2, 22, 30), h, SLATE, s, { cap: FILM, facet: 11, sharp: 0.9 })
            rock(p, x + 20, MID_BASE + 4, 17, vary(s, 3, 26, 42), SLATE, s + 3, { cap: FILM, facet: 9 })
            fanCoral(p, x - 12, MID_BASE + 6 - h * 0.9, 15, sort(s, 4, [ROSE, VIOLET, AMBER]), s)
            whips(p, x + 22, MID_BASE + 7 - vary(s, 3, 26, 42) * 0.86, 24, sort(s, 5, [CYAN, AMBER, ROSE]), STALK, s, 6)
          }, { n: 5, box: 130, glow: (p, x, s, e) => ember(p, e, x + 8, 88, 20, '#ff8ac8', s, 0.6) }),
          plant(110, [1, 0.6, 0.3, 0, 0.5], (p, x, s) => peak(p, x, vary(s, 1, 90, 124), vary(s, 2, 8, 13), MID_BASE + 6, SILT, s, { sharp: 0.6, rough: 0.05, relief: 12 }), { n: 2, box: 150 }),
          plant(64, [0, 0, 0, 0.2, 5], (p, x, s) => {
            spire(p, x - 8, MID_BASE + 3, vary(s, 1, 38, 58), s)
            tubeWorms(p, x + 20, MID_BASE + 3, vary(s, 2, 18, 27), STALK, PLUME, s)
            tubeWorms(p, x - 30, MID_BASE + 3, vary(s, 3, 13, 19), STALK, PLUME, s + 4, 5)
          }, { n: 4, box: 130, glow: (p, x, s, e) => ember(p, e, x, 106, 28, '#ffb060', s) }),
          // Charca de salmuera: un lago dentro del mar, con su orilla de mejillones.
          plant(130, [0.1, 0, 0.3, 0, 1.4], (p, x, s) => {
            pond(p, x, 122, 58, 6, BRINE, s, { bank: CRUST, glint: '#a8f0ff' })
            pebbles(p, x - 50, MID_BASE + 4, 24, 4, CRUST, s, 5)
            pebbles(p, x + 48, MID_BASE + 4, 24, 4, CRUST, s + 2, 5)
          }, { n: 2, few: 5, box: 160 }),
        ],
      },
      {
        gap: [0.55, 0.92, 2, 2.6, 1.8],
        of: [
          plant(34, [6, 0.6, 0.8, 0.8, 0.5], (p, x, s) => {
            seaLily(p, x - 8, MID_BASE + 3, vary(s, 1, 44, 70), sort(s, 2, LILY), STALK, s)
            seaLily(p, x + 10, MID_BASE + 3, vary(s, 3, 28, 44), sort(s, 3, LILY), STALK, s + 3)
          }, { n: 6, box: 86, move: tide(2.8, 0.6), glow: (p, x, s, e) => ember(p, e, x - 8, MID_BASE - vary(s, 1, 44, 70) * 0.75, 19, sort(s, 2, ['#ff9ac8', '#ffc870', '#c0a0ff']), s, 0.7) }),
          // Castillo de cristal: tres vasijas de distinta altura, encendidas por dentro.
          plant(50, [0.4, 5, 0.4, 0.5, 0.4], (p, x, s) => {
            glassSponge(p, x - 13, MID_BASE + 3, vary(s, 1, 14, 18), vary(s, 2, 28, 42), sort(s, 6, GLASSES), s)
            glassSponge(p, x + 15, MID_BASE + 3, vary(s, 3, 11, 15), vary(s, 4, 20, 30), sort(s, 7, GLASSES), s + 2)
            glassSponge(p, x, MID_BASE + 4, vary(s, 5, 20, 26), vary(s, 6, 44, 66), sort(s, 8, GLASSES), s + 4)
          }, { n: 5, box: 80, glow: (p, x, s, e) => {
            ember(p, e, x, MID_BASE - vary(s, 6, 44, 66) * 0.55, 26, '#6ad8ff', s)
            ember(p, e, x + 14, MID_BASE - 14, 14, '#9affd8', s + 3, 0.8)
          } }),
          plant(26, [0.8, 1.2, 1, 0.4, 0.6], (p, x, s) => anemone(p, x, MID_BASE + 3, vary(s, 1, 9, 13), sort(s, 2, [CYAN, ROSE, VIOLET]), STALK, s), { n: 4, box: 60, move: tide(1.6, 1.2), glow: (p, x, s, e) => ember(p, e, x, 112, 13, sort(s, 2, ['#5af0ff', '#ff9ac8', '#c0a0ff']), s, 0.8) }),
        ],
      },
      {
        gap: [1.5, 1.4, 1.3, 1.2, 1.4],
        of: [
          plant(26, [0.6, 1.6, 0.6, 0.6, 0.4], (p, x, s) => glassSponge(p, x, MID_BASE + 3, vary(s, 1, 11, 16), vary(s, 2, 18, 30), sort(s, 6, GLASSES), s), { n: 4, box: 50, glow: (p, x, s, e) => ember(p, e, x, 106, 13, '#6ad8ff', s, 0.7) }),
          plant(26, [1, 0.8, 0.8, 2.2, 2], (p, x, s) => pebbles(p, x, MID_BASE + 3, 22, 3, SLATE, s, 8, FILM), { n: 3 }),
          plant(46, [0, 0, 0, 0.8, 1.4], (p, x, s) => basalt(p, x - 16, MID_BASE + 3, 32, vary(s, 1, 14, 24), BASALT, s), { n: 3, box: 64 }),
          plant(24, [0.6, 0.4, 0.4, 1.2, 0.5], (p, x, s) => seaPen(p, x, MID_BASE + 3, vary(s, 1, 20, 30), sort(s, 2, [AMBER, ROSE]), STALK, s), { n: 3, box: 48, move: tide(1.6, 0.4) }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => deepSoil(p) }],
    critters: deepCritters,
    tiers: [
      {
        gap: [1.7, 1.8, 1.4, 1.5, 1.1],
        of: [
          plant(150, [1.4, 0.4, 0.4, 1.8, 0.2], (p, x, s) => patch(p, x, 170, 121, 5, SLATE, s, { speck: FILM, light: 0.1 }), { n: 2, box: 200 }),
          plant(150, [0, 0, 0, 0, 2.6], (p, x, s) => patch(p, x, 170, 121, 6, BASALT, s, { speck: MAT, light: 0 }), { n: 2, box: 200 }),
          plant(150, [0.2, 0.2, 2.2, 0, 0.2], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#b8b8c0', 0.9, '#3a4678'), s, { speck: BONE, light: 0.2 }), { n: 2, box: 200 }),
        ],
      },
      {
        gap: [1.2, 1.2, 1.4, 1.5, 1.3],
        of: [
          plant(20, [2.6, 0.8, 0.5, 0.5, 0.3], (p, x, s) => seaLily(p, x, 125, vary(s, 1, 14, 21), sort(s, 2, LILY), STALK, s), { n: 5, box: 40, move: tide(1.3, 1.3) }),
          plant(18, [0.4, 2.8, 0.4, 0.5, 0.3], (p, x, s) => glassSponge(p, x, 125, vary(s, 1, 8, 11), vary(s, 2, 12, 18), sort(s, 6, GLASSES), s), { n: 4, box: 34, glow: (p, x, s, e) => ember(p, e, x, 117, 9, '#6ad8ff', s, 0.8) }),
          plant(18, [0.6, 0.8, 0.8, 0.8, 0.6], (p, x, s) => anemone(p, x, 125, 6, sort(s, 1, [CYAN, ROSE, AMBER, VIOLET]), STALK, s), { n: 4, box: 40, move: tide(1, 0.4) }),
          plant(26, [0.1, 0.1, 2.4, 0.1, 0.1], (p, x, s) => {
            // Vértebras sueltas, medio hundidas.
            for (let k = 0; k < 3; k++) rock(p, x - 9 + k * 9, 125 + (k % 2), 4 - k * 0.5, 5 - k, BONE, s + k, { facet: 3 })
          }, { n: 3, box: 44 }),
          plant(24, [0.4, 0.5, 0.4, 2.4, 1], (p, x, s) => pebbles(p, x, 124, 20, 3, SLATE, s, 5, FILM), { n: 4 }),
          plant(20, [0, 0, 0.1, 0, 2.8], (p, x, s) => tubeWorms(p, x, 125, vary(s, 1, 10, 15), STALK, PLUME, s, 5), { n: 4, box: 40 }),
          plant(16, [0, 0, 0, 0, 1.4], (p, x, s) => spire(p, x, 125, vary(s, 1, 10, 15), s), { n: 2, box: 50 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [1.8, 2, 2.3, 2.4, 2.3],
      of: [
        plant(34, [3, 0.8, 1, 0.6, 0.3], (p, x, s) => seaPen(p, x, GAME_HEIGHT + 2, vary(s, 1, 20, 26), sort(s, 2, [ROSE, AMBER, VIOLET]), STALK, s), { n: 3, box: 60, move: tide(2.2, 0.4) }),
        plant(28, [0.4, 3, 0.4, 0.4, 0.3], (p, x, s) => glassSponge(p, x, GAME_HEIGHT + 2, vary(s, 1, 12, 16), vary(s, 2, 18, 25), sort(s, 6, GLASSES), s), { n: 3, box: 50 }),
        plant(30, [0.6, 0.6, 1, 0.6, 0.6], (p, x, s) => anemone(p, x, GAME_HEIGHT + 2, vary(s, 1, 9, 12), sort(s, 2, [CYAN, ROSE, VIOLET]), STALK, s), { n: 3, box: 60, move: tide(1.8, 1.7) }),
        plant(36, [0.2, 0.3, 0.3, 2.6, 1.2], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 16, 11, SLATE, s, { cap: FILM, facet: 6 }), { n: 3 }),
        plant(28, [0, 0, 0, 0.1, 2.2], (p, x, s) => tubes(p, x, GAME_HEIGHT + 2, 14, STALK, s, 5), { n: 2, box: 50 }),
      ],
    }],
  },
]
