import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { fernBush, snag } from '../../art/flora'
import { basalt, crystals, fissure, lava } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { ramp, type Painter } from '../../art/Painter'
import { MID_BASE, W, wave, windy, type Env } from '../../backgrounds/biomeKit'
import { ASH, BASALT, CHAR, CINDER, cone, CORE, CRUST, DEEP, embers, HOT, peaksSoil, SULFUR } from '../../backgrounds/biomes/peaks'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'
import type { Layer } from '../scapeKit'
import { log, oneOf, patch, peak, pebbles, plant, prints, stump, tufts, vary } from '../shapes'

const SOFT = { ink: 0.45, shadow: 0.2 } as const
const DRY = ramp('#9a8a5a')
const SOOT = ramp('#574a4e', 1, '#160f1a')
const FERN = ramp('#6f8a4a', 1, '#1a1a22')
const RUST = ramp('#a8603a', 1, '#2a1018', '#ffd8a0')

const fume = (e: Env): readonly [string, string] => [e.night ? '#5a3c44' : e.phase === 'dusk' ? '#8a6a72' : '#94888c', e.night ? '#1a0e16' : '#4a3a4a']

/** Volcán: cono con cráter, coladas por la ladera y penacho. `w` = media base. */
function volcano(p: Painter, x: number, w: number, h: number, crater: number, s: number): void {
  const top = 112 - h
  const k = h / 62
  mass(p, x - w, x + w, (q) => top + (cone((q - x) / k, 0, (w * 0.98) / k - crater, 0, crater) * k), 113, ASH, { facet: 9, relief: 20, gully: 0.7, strata: [ASH, ASH, CINDER, ASH], band: 9, seed: s, ridge: 0.4 })
}

/** Colada que baja del cráter serpenteando. */
function stream(x: number, top: number, h: number, side: number, s: number): readonly (readonly [number, number])[] {
  return Array.from({ length: 6 }, (_, i) => [x + side * (4 + Math.pow(i / 5, 1.3) * h * 0.85) + (hash(i, s) - 0.5) * 9 * (i > 0 ? 1 : 0), top + (i / 5) * h] as const)
}

/** Grieta encendida en el suelo, con su resplandor. */
function crack(p: Painter, x: number, y: number, l: number, s: number, a = 0.45): void {
  p.glow(x + l / 2, y, l * 0.7, 9, HOT, a)
  fissure(p, x, y, l, s, CORE, HOT, CRUST)
}

/** Picos de Ceniza. Zonas: columnas de basalto, bosque quemado, coladas, azufreras y roquedo. */
export const PEAKS_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.14,
    base: [{ haze: 0.14, paint: (p) => mass(p, 0, W, (x) => 98 + wave(x, [4, 3, 1], [3, 7, 0]) - p.noise(x, 0, 16, 3) * 5, GROUND_Y, ramp('#7a6a74', 1, '#2a1c38'), { facet: 11, relief: 18, seed: 3 }) }],
    tiers: [
      {
        gap: [0.8, 0.8, 0.9, 0.95, 0.5],
        of: [
          plant(180, [1, 1, 1, 1, 2], (p, x, s) => peak(p, x, vary(s, 1, 160, 220), vary(s, 2, 24, 42), 113, ramp('#7a6a74', 1, '#2a1c38'), s, { facet: 11, relief: 20, gully: 0.5 }), { n: 4, box: 260 }),
          plant(90, [0.6, 0.4, 0.4, 0.4, 2.4], (p, x, s) => peak(p, x, vary(s, 1, 74, 110), vary(s, 2, 46, 64), 113, ASH, s, { sharp: 0.8, facet: 9, relief: 16, gully: 0.7 }), { n: 4, box: 140 }),
          // El gran volcán: humea, arde por dentro y suelta coladas.
          plant(300, [1, 0, 1, 0, 0], (p, x, s) => volcano(p, x, 150, 66, 13, s), {
            few: 2,
            n: 1,
            box: 420,
            glow: (p, x, s, e) => {
              const [a, b] = fume(e)
              p.life.push(motion('plume', x, 47, 170, 15, a, { c2: b, s: 1 }), motion('jet', x - 2, 48, -15, 13, '#ff9a3a', { s: 1 }), motion('jet', x + 2, 48, 17, 16, '#ffd070', { s: 4 }), motion('jet', x, 48, 6, 19, '#ff7a2a', { s: 7 }), motion('ember', x - 25, 50, 50, 26, '#ff8a1e', { c2: '#fff0a0', s: 5 }), motion('glow', x, 46, 90, 46, '#ff8a1e', { s: 12 }))
              p.glow(x, 47, 34, 20, HOT, 0.6, true)
              for (let q = x - 11; q <= x + 11; q++) for (let y = 46; y < 50; y++) p.put(q, y, y < 48 ? CORE : HOT)
              for (const [side, h] of [[-1, 64], [1, 52], [0.4, 34]] as const) {
                const pts = stream(x, 50, h, side, s + h)
                for (const [px, py] of pts) p.glow(px, py, 13, 9, HOT, 0.34)
                lava(p, pts, 2.6, 5, CORE, HOT, DEEP, CRUST)
              }
            },
          }),
          // Volcanes dormidos: solo el humo.
          plant(180, [0.4, 1, 0, 1, 1], (p, x, s) => volcano(p, x, 92, 44, 9, s), {
            few: 3,
            n: 2,
            box: 250,
            glow: (p, x, s, e) => {
              const [a, b] = fume(e)
              p.life.push(motion('plume', x, 70, 90, 8, a, { c2: b, s: s % 7 }))
              p.glow(x, 71, 14, 8, HOT, e.lit ? 0.4 : 0.2)
            },
          }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.16,
    base: [{ haze: 0.16, paint: (p) => mass(p, 0, W, (x) => 108 + wave(x, [3, 4, 0], [2, 9, 2]), GROUND_Y, ASH, { facet: 8, relief: 12, seed: 11 }) }],
    tiers: [
      {
        gap: [0.8, 1.7, 1.2, 1.2, 0.8],
        of: [
          plant(54, [4, 0.4, 0.5, 0.3, 0.6], (p, x, s) => {
            basalt(p, x - 6, 116, vary(s, 1, 28, 40), vary(s, 2, 22, 38), BASALT, s, SOFT)
            basalt(p, x + 18, 116, 18, vary(s, 3, 12, 20), BASALT, s + 5, SOFT)
          }, { n: 4, box: 90 }),
          plant(110, [0.6, 1, 0.8, 1, 2], (p, x, s) => peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 13, 26), 117, oneOf(s, 3, [ASH, CINDER]), s, { sharp: 0.8, facet: 8, relief: 14, gully: 0.4 }), { n: 4, box: 170 }),
          // Lago de lava.
          plant(110, [0.1, 0, 3, 0, 0], (p, x, s) => mass(p, x - 52, x + 52, (q) => 110 - Math.pow(Math.abs(q - x) / 52, 6) * 3, 117, SOOT, { facet: 7, relief: 8, seed: s, end: SOFT }), {
            n: 2,
            box: 170,
            glow: (p, x, s) => {
              p.glow(x, 112, 66, 26, HOT, 0.34, true)
              for (let q = -44; q <= 44; q++) for (let y = 111; y < 116; y++) {
                const v = p.noise((x + q) * 0.6, y * 2.6, 9, s)
                if (Math.hypot(q / 44, (y - 113) / 3) < 1) p.put(x + q, y, v > 0.6 ? CORE : v > 0.4 ? HOT : v > 0.28 ? DEEP : CRUST)
              }
              p.life.push(motion('glow', x, 108, 130, 46, '#ff8a1e', { s: s % 7 }), motion('ember', x - 40, 112, 80, 46, '#ff8a1e', { c2: '#fff0a0', s: s % 9 }), motion('glint', x - 40, 111, 80, 5, '#fff0a0', { s: s % 5 }))
            },
          }),
          plant(60, [0.1, 0.1, 0.1, 3, 0.2], (p, x, s) => {
            peak(p, x, vary(s, 1, 50, 70), vary(s, 2, 9, 15), 116, SULFUR, s, { sharp: 0.7, relief: 9 })
            p.life.push(motion('smoke', x, 104, 13, 30, '#e8dcb0', { c2: '#b8a890', s: s % 7 }))
          }, { n: 3, box: 100 }),
        ],
      },
      { gap: [2.6, 0.75, 2.8, 3, 2.2], of: [plant(26, [1, 1, 1, 1, 1], (p, x, s) => { snag(p, x - 5, 115, vary(s, 1, 20, 34), CHAR, s, 4); snag(p, x + 9, 116, vary(s, 2, 12, 20), CHAR, s + 3, 3) }, { n: 5, box: 66 })] },
    ],
  },
  {
    plane: 'mid',
    haze: 0.08,
    base: [{ haze: 0.08, paint: (p) => mass(p, 0, W, (x) => 116 + wave(x, [2, 5, 1], [1, 9, 0]), GAME_HEIGHT, SOOT, { relief: 9, facet: 8, seed: 16 }) }],
    tiers: [
      {
        gap: [0.9, 2.6, 1.25, 1.4, 1],
        of: [
          plant(80, [5, 0.4, 0.8, 0.4, 0.8], (p, x, s) => {
            basalt(p, x - 8, MID_BASE + 2, vary(s, 1, 44, 62), vary(s, 2, 46, 74), BASALT, s)
            basalt(p, x + 28, MID_BASE + 2, 26, vary(s, 3, 24, 42), BASALT, s + 3)
          }, { n: 4, box: 130 }),
          plant(60, [0.6, 0.6, 0.6, 0.6, 3.4], (p, x, s) => {
            rock(p, x - 8, MID_BASE + 3, vary(s, 1, 20, 29), vary(s, 2, 26, 46), oneOf(s, 3, [ASH, CINDER, BASALT]), s, { facet: 9 })
            rock(p, x + 18, MID_BASE + 3, 13, vary(s, 4, 12, 22), CINDER, s + 6, { facet: 7 })
          }, { n: 5 }),
          // Peña partida por la que baja la colada.
          plant(80, [0.6, 0.1, 4, 0, 0.2], (p, x, s) => {
            rock(p, x - 17, MID_BASE + 3, 24, vary(s, 1, 36, 52), BASALT, s, { facet: 9 })
            rock(p, x + 18, MID_BASE + 3, 22, vary(s, 2, 30, 46), CINDER, s + 4, { facet: 9 })
          }, {
            n: 3,
            box: 150,
            glow: (p, x, s) => {
              p.glow(x + 1, 98, 20, 32, HOT, 0.36)
              lava(p, [[x - 1, 78], [x + 2, 92], [x - 2, 104], [x + 5, 120]], 4, s, CORE, HOT, DEEP, CRUST)
              crack(p, x - 30, 119, 34, s)
              p.life.push(motion('glow', x, 98, 60, 64, '#ff8a1e', { s: s % 7 }), motion('ember', x - 14, 116, 32, 52, '#ff8a1e', { c2: '#fff0a0', s: s % 9 }))
            },
          }),
          plant(60, [0.1, 0.1, 0.2, 4, 0.2], (p, x, s) => {
            peak(p, x, vary(s, 1, 50, 68), vary(s, 2, 10, 17), MID_BASE + 4, SULFUR, s, { sharp: 0.7, relief: 9 })
            crystals(p, x - 8, MID_BASE + 1, vary(s, 3, 12, 18), SULFUR, s, 5)
            crystals(p, x + 16, MID_BASE + 2, 10, SULFUR, s + 3, 4)
            p.life.push(motion('smoke', x + 3, MID_BASE - 10, 15, 40, '#efe2b0', { c2: '#b8a890', s: s % 5 }))
          }, { n: 4, box: 110 }),
        ],
      },
      {
        gap: [2.8, 0.85, 2.8, 2.6, 2.2],
        of: [
          plant(40, [1, 4, 0.8, 0.7, 1], (p, x, s) => snag(p, x, MID_BASE + 1, vary(s, 1, 40, 72), CHAR, s, 5 + (s % 3)), {
            n: 5,
            box: 110,
            move: windy(0.6, 0.7),
            // Alguno sigue encendido por dentro.
            glow: (p, x, s) => {
              if (s % 2) return
              embers(p, x, 96, s)
              p.life.push(motion('ember', x - 9, 106, 18, 40, '#ff8a1e', { c2: '#fff0a0', s: s % 9 }), motion('glow', x, 94, 30, 46, '#ff6a1e', { s: s % 13 }))
            },
          }),
          plant(26, [0.3, 1.2, 0.2, 0.2, 0.3], (p, x, s) => stump(p, x, MID_BASE + 2, vary(s, 1, 9, 13), vary(s, 2, 8, 16), CHAR, s), { n: 3 }),
        ],
      },
      {
        gap: [1.6, 1.15, 1.7, 1.6, 1.4],
        of: [
          plant(24, [1, 2, 0.4, 0.8, 1.4], (p, x, s) => tufts(p, x, MID_BASE + 2, 18, 3, 10, [DRY, RUST], s), { n: 4, box: 50, move: windy(1.8, 0.9) }),
          plant(26, [0.3, 1, 0, 0.1, 0.4], (p, x, s) => fernBush(p, x, MID_BASE + 2, vary(s, 1, 10, 14), FERN, s), { n: 2, box: 60, move: windy(1.5, 2.2) }),
          plant(52, [0.2, 1.8, 0.1, 0.1, 0.2], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 36, 52), 9, CHAR, s), { n: 3, box: 90 }),
          plant(30, [1.2, 0.6, 1.4, 1.2, 1.6], (p, x, s) => pebbles(p, x, MID_BASE + 3, 26, 3, oneOf(s, 1, [BASALT, CINDER, ASH]), s, 9), { n: 5 }),
          plant(20, [0.6, 0.4, 1, 1, 0.5], (p, x, s) => {
            rock(p, x, MID_BASE + 3, 8, 6, BASALT, s, { facet: 5 })
            p.life.push(motion('smoke', x, MID_BASE - 2, 16, 30, '#c9bcc0', { c2: '#a4969c', s: s % 5 }))
          }, { n: 2 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => peaksSoil(p) }],
    tiers: [
      {
        gap: [1.7, 1.6, 1.5, 1.4, 1.6],
        of: [
          plant(150, [1, 1.4, 0, 0, 0.6], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#a59a9c', 0.8), s, { speck: ASH }), { box: 200 }),
          plant(150, [0, 0, 0, 3, 0], (p, x, s) => patch(p, x, 170, 121, 5, SULFUR, s, { speck: RUST, light: 0 }), { n: 3, box: 200 }),
          plant(150, [0.3, 0.2, 1, 0, 1], (p, x, s) => patch(p, x, 170, 121, 5, CINDER, s, { speck: BASALT, light: 0.1 }), { box: 200 }),
        ],
      },
      {
        gap: [2.8, 3.2, 1.35, 3, 2.8],
        of: [plant(60, [1, 1, 1, 1, 1], () => undefined, {
          n: 4,
          box: 130,
          glow: (p, x, s) => {
            const l = Math.round(vary(s, 1, 34, 58))
            const y = Math.round(vary(s, 2, 133, 136))
            crack(p, x - l / 2, y, l, s, 0.42)
            fissure(p, x - l * 0.1, y + 2, l * 0.3, s + 3, HOT, DEEP, CRUST)
          },
        })],
      },
      {
        gap: [1.7, 1.6, 2, 1.8, 1.5],
        of: [
          plant(22, [2, 0.8, 1.4, 0.8, 2.4], (p, x, s) => pebbles(p, x, 123, 18, 3, oneOf(s, 1, [BASALT, CINDER, ASH]), s, 5), { n: 5 }),
          plant(22, [0.8, 2, 0.1, 0.5, 0.9], (p, x, s) => tufts(p, x, 123, 16, 3, 7, [DRY, RUST], s), { n: 3, box: 44, move: windy(1.6, 1.8) }),
          plant(36, [0.1, 1.8, 0.1, 0.1, 0.2], (p, x, s) => log(p, x, 124, vary(s, 1, 20, 32), 5, CHAR, s), { n: 3 }),
          plant(16, [0, 0, 0, 2.6, 0.1], (p, x, s) => crystals(p, x, 123, vary(s, 1, 6, 10), SULFUR, s, 4), { n: 3 }),
          plant(90, [0.3, 0.8, 0.1, 0.4, 0.4], (p, x, s) => prints(p, x, 127, 6, 13, ramp('#4f4448', 1, '#120c14'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.4, 2.6, 2.3, 2.6, 2.3],
      of: [
        plant(36, [2, 1, 2, 1, 2.4], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, vary(s, 1, 12, 18), vary(s, 2, 8, 12), BASALT, s, { facet: 6 }), {
          n: 4,
          glow: (p, x) => {
            for (let k = 0; k < 3; k++) p.put(x - 4 + k * 4, GAME_HEIGHT - 3 - (k & 1), k & 1 ? CORE : HOT)
          },
        }),
        plant(40, [2.4, 0.1, 0.4, 0.1, 0.4], (p, x, s) => basalt(p, x, GAME_HEIGHT + 2, 32, vary(s, 1, 10, 15), BASALT, s), { n: 3, box: 60 }),
        plant(44, [0.1, 2, 0.1, 0.1, 0.2], (p, x, s) => log(p, x, GAME_HEIGHT + 1, 38, 7, CHAR, s), { box: 70 }),
        plant(30, [0.2, 1.4, 0, 0.6, 0.8], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 22, 3, 12, [DRY], s), { n: 2, box: 64, move: windy(2, 0.5) }),
        plant(26, [0, 0, 0, 2.2, 0], (p, x, s) => crystals(p, x, GAME_HEIGHT + 2, 12, SULFUR, s, 4), { n: 2, box: 50 }),
      ],
    }],
  },
]
