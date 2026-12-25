import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { snag } from '../../art/flora'
import { arch, crystals, hanging } from '../../art/geo'
import { conifer, mass, rock } from '../../art/nature'
import { ramp, rgb, tone } from '../../art/Painter'
import { MID_BASE, W, wave, windy } from '../../backgrounds/biomeKit'
import { BARK, frostSoil, ICE, PINE, PINE2, SNOW, STONE } from '../../backgrounds/biomes/frost'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { log, oneOf, patch, peak, pebbles, pinery, plant, pond, prints, tufts, vary } from '../shapes'

const MONT = ramp('#7f92b4', 1, '#2f3f78')
const CAP = ramp('#dfeaf5', 1.1, '#3f62a4', '#ffffff')
const GREY = ramp('#7a6a5e')
const DRY = ramp('#a9b98f', 0.8)
const SPRIG = ramp('#8f9c70', 0.8)
const LAKE = ramp('#a4d4ea', 0.8, '#3f74ae', '#ffffff')
const BLUE = [ICE, ramp('#93cfe8', 1, '#2a5a94', '#ffffff'), ramp('#69b2d8', 1, '#1f4f8c', '#e8ffff')] as const

/** Meseta Helada. Zonas: pinar, ventisquero, hielo azul, roquedo y bosque quebrado. */
export const FROST_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.42,
    base: [{ haze: 0.42, paint: (p) => mass(p, 0, W, (x) => 96 + wave(x, [4, 3, 0], [2, 7, 1]), GROUND_Y, SNOW, { relief: 18, seed: 5 }) }],
    tiers: [
      {
        gap: [0.6, 0.78, 0.7, 0.46, 0.66],
        of: [
          plant(180, [2, 1, 1, 2, 2], (p, x, s) => {
            peak(p, x, vary(s, 1, 160, 210), vary(s, 2, 36, 52), 112, MONT, s, { facet: 9, cap: CAP, capTo: 17, relief: 20, gully: 0.5 })
          }, { n: 4, box: 250 }),
          plant(110, [0.6, 0.3, 0.6, 3, 1], (p, x, s) => peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 50, 64), 112, MONT, s, { sharp: 0.85, facet: 8, cap: CAP, capTo: 22, relief: 18, gully: 0.6 }), { n: 4, box: 160 }),
          plant(200, [1, 3, 1, 0.2, 1], (p, x, s) => peak(p, x, vary(s, 1, 180, 230), vary(s, 2, 18, 28), 114, SNOW, s, { sharp: 0.75, rough: 0.1, relief: 24 }), { n: 3, box: 260 }),
          // La gran montaña: su nieve vuela con el viento.
          plant(230, [1, 1, 0, 1, 0], (p, x, s) => {
            peak(p, x + 70, 120, 48, 112, MONT, s + 5, { facet: 9, cap: CAP, capTo: 20, relief: 20, gully: 0.6 })
            peak(p, x - 16, 200, 74, 112, MONT, s, { sharp: 0.95, rough: 0.12, facet: 10, cap: CAP, capTo: 30, relief: 22, gully: 0.6 })
            p.life.push(motion('dust', x - 20, 40, 60, 6, '#ffffff', { s: 3 }), motion('dust', x + 60, 66, 46, 5, '#ffffff', { s: 8 }))
          }, { few: 2, box: 290 }),
          // Frente de glaciar entre dos picos.
          plant(220, [0, 0, 1, 0, 0], (p, x, s) => {
            peak(p, x - 74, 120, 56, 112, MONT, s, { facet: 9, cap: CAP, capTo: 20, relief: 20, gully: 0.5 })
            peak(p, x + 76, 130, 50, 112, MONT, s + 4, { facet: 9, cap: CAP, capTo: 20, relief: 20, gully: 0.5 })
            p.area(x - 60, 70, x + 60, 114, (px, py) => {
              const c = x + Math.sin(py * 0.1) * 6
              const hw = 16 + (py - 70) * 0.9
              if (Math.abs(px - c) > hw || py < 74 + Math.abs(px - c) * 0.16) return null
              return tone(ICE, (p.noise(px * 0.5, py * 2 + Math.abs(px - c) * 0.6, 7, s) - 0.45) * 1.8 - ((px - c) / hw) * 0.2)
            })
            p.life.push(motion('sparkle', x - 36, 80, 72, 30, '#e8fbff', { s: 3 }))
          }, { few: 2, box: 290 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.22,
    base: [{ haze: 0.22, paint: (p) => mass(p, 0, W, (x) => 105 + wave(x, [3, 2, 1], [2, 5, 0]), GROUND_Y, SNOW, { relief: 22, seed: 12 }) }],
    tiers: [
      {
        gap: [0.9, 0.75, 1, 0.8, 1],
        of: [
          plant(180, [1, 2, 0.6, 1, 1], (p, x, s) => peak(p, x, vary(s, 1, 150, 210), vary(s, 2, 10, 20), 116, SNOW, s, { sharp: 0.7, rough: 0.08, relief: 22 }), { n: 3, box: 230 }),
          plant(80, [0.3, 0.2, 0.4, 2.6, 0.4], (p, x, s) => {
            rock(p, x - 10, 116, vary(s, 1, 22, 30), vary(s, 2, 22, 38), MONT, s, { cap: SNOW, facet: 8, end: { ink: 0.4, shadow: 0.2 } })
            rock(p, x + 22, 116, 14, vary(s, 3, 12, 22), MONT, s + 5, { cap: SNOW, facet: 6, end: { ink: 0.4, shadow: 0.2 } })
          }, { n: 4, box: 120 }),
          plant(110, [0, 0.2, 3, 0, 0], (p, x, s) => {
            // Farallones de hielo azul.
            for (const [dx, w, h] of [[-30, 20, 24], [0, 26, 34], [30, 18, 20]] as const) rock(p, x + dx, 116, w, h + vary(s, dx, -4, 6), oneOf(s + dx, 1, BLUE), s + dx, { cap: SNOW, facet: 7, sharp: 0.6, end: { ink: 0.4, shadow: 0.2 } })
            p.life.push(motion('sparkle', x - 40, 84, 80, 30, '#e8fbff', { s: s % 9 }))
          }, { n: 3, box: 160 }),
        ],
      },
      {
        gap: [0.6, 3.6, 2.6, 1.7, 1.2],
        of: [
          plant(64, [4, 1, 0.8, 1, 0.8], (p, x, s) => pinery(p, x, 54, 113, vary(s, 1, 24, 34), 7, [PINE, PINE2], BARK, s, SNOW), { n: 5, box: 110, move: windy(0.8, 1.6) }),
          plant(26, [1.6, 1, 0.8, 1, 1], (p, x, s) => pinery(p, x, 14, 114, vary(s, 1, 22, 32), 2, [PINE, PINE2], BARK, s, SNOW), { n: 3, box: 60, move: windy(0.8, 0.3) }),
          plant(30, [0.1, 0.2, 0.2, 0.3, 3], (p, x, s) => {
            snag(p, x - 6, 114, vary(s, 1, 22, 34), GREY, s, 4)
            snag(p, x + 9, 115, vary(s, 2, 14, 22), GREY, s + 3, 3)
          }, { n: 4, box: 70 }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.09,
    base: [{ haze: 0.09, paint: (p) => mass(p, 0, W, (x) => 115 + wave(x, [2.5, 3, 1], [1, 8, 0]), GAME_HEIGHT, SNOW, { relief: 14, seed: 18 }) }],
    tiers: [
      {
        gap: [3, 1.4, 1.15, 1.05, 2.2],
        of: [
          plant(76, [1, 0.8, 0.8, 4, 1], (p, x, s) => {
            const h = vary(s, 1, 26, 46)
            rock(p, x - 10, MID_BASE + 3, vary(s, 2, 20, 28), h, STONE, s, { cap: SNOW, facet: 9 })
            rock(p, x + 17, MID_BASE + 3, 14, h * 0.55, STONE, s + 5, { cap: SNOW, facet: 7 })
            hanging(p, x - 24, x + 2, () => MID_BASE + 3 - h * 0.45, 8, ICE, s, 5)
            for (const dx of [-18, -7]) p.life.push(motion('drip', x + dx, MID_BASE + 9 - h * 0.45, 1, 12, '#bfeaff', { s: (s + dx + 30) % 11 }))
          }, { n: 4, box: 120 }),
          plant(110, [0.2, 0.6, 3, 0, 0.3], (p, x, s) => pond(p, x, 123, vary(s, 1, 46, 62), 8, LAKE, s, { bank: SNOW, glint: '#ffffff', calm: 0.6 }), { n: 2, box: 150 }),
          plant(92, [0.6, 4, 0.8, 0.6, 1], (p, x, s) => {
            // Ventisquero: la nieve se amontona y el viento le peina la cresta.
            peak(p, x, vary(s, 1, 84, 120), vary(s, 2, 14, 26), MID_BASE + 5, SNOW, s, { sharp: 0.7, rough: 0.05, relief: 16 })
            p.life.push(motion('dust', x - 30, 104, 64, 7, '#ffffff', { s: s % 11 }))
          }, { n: 4, box: 150 }),
          plant(90, [0, 0.03, 0.4, 0.05, 0], (p, x, s) => arch(p, x, MID_BASE + 3, vary(s, 1, 40, 52), vary(s, 2, 30, 38), 14, BLUE, s), { n: 2, box: 150 }),
          plant(50, [0, 0.1, 2.6, 0.2, 0], (p, x, s) => {
            rock(p, x, MID_BASE + 3, vary(s, 1, 14, 20), vary(s, 2, 34, 54), oneOf(s, 3, BLUE), s, { cap: SNOW, facet: 8, sharp: 1.4 })
            p.life.push(motion('sparkle', x - 16, 74, 32, 44, '#ffffff', { s: s % 7 }))
          }, { n: 3, box: 80 }),
        ],
      },
      {
        gap: [0.72, 5, 4.4, 2.2, 1.35],
        of: [
          plant(42, [4, 1, 0.6, 1, 1.2], (p, x, s) => conifer(p, x, MID_BASE + 2, vary(s, 1, 70, 92), vary(s, 2, 32, 42), oneOf(s, 3, [PINE, PINE2]), BARK, s, SNOW), { n: 4, box: 84, move: windy(1.6) }),
          plant(32, [3, 0.8, 0.5, 1, 1], (p, x, s) => conifer(p, x, MID_BASE + 2, vary(s, 1, 46, 64), vary(s, 2, 22, 30), oneOf(s, 3, [PINE, PINE2]), BARK, s, SNOW), { n: 4, box: 66, move: windy(1.7, 2.4) }),
          plant(36, [0.2, 0.2, 0.2, 0.4, 4], (p, x, s) => snag(p, x, MID_BASE + 2, vary(s, 1, 34, 62), GREY, s, 4 + (s % 3)), { n: 4, box: 100, move: windy(0.6, 1.1) }),
        ],
      },
      {
        gap: [1.5, 1.8, 1.4, 1.3, 1.1],
        of: [
          plant(28, [0.2, 0.2, 4, 0.5, 0.2], (p, x, s) => crystals(p, x, MID_BASE + 3, vary(s, 1, 17, 34), ICE, s, 4 + (s % 2)), {
            n: 4,
            box: 100,
            glow: (p, x, s, e) => {
              if (!e.lit) return
              p.glow(x, 109, 19, 15, rgb('#8fe8ff'), 0.24)
              p.life.push(motion('glow', x, 109, 46, 38, '#8fe8ff', { s: s % 5 }))
            },
          }),
          plant(24, [1.2, 1.4, 0.3, 0.8, 1.2], (p, x, s) => tufts(p, x, MID_BASE + 3, 18, 3, 10, [DRY, SPRIG], s), { n: 4, box: 50, move: windy(1.8, 2.1) }),
          plant(40, [1, 1.6, 0.4, 0.8, 1], (p, x, s) => rock(p, x, MID_BASE + 4, vary(s, 1, 14, 20), vary(s, 2, 8, 13), SNOW, s, { facet: 10 }), { n: 3 }),
          plant(54, [0.5, 0.1, 0, 0.3, 2.4], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 36, 54), vary(s, 2, 8, 11), GREY, s, SNOW), { n: 3, box: 90 }),
          plant(18, [1.4, 0.4, 0.2, 0.5, 0.8], (p, x, s) => conifer(p, x, MID_BASE + 3, vary(s, 1, 16, 28), vary(s, 2, 12, 16), PINE2, BARK, s, SNOW), { n: 3, box: 44, move: windy(1, 0.8) }),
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
        frostSoil(p)
        p.life.push(motion('sparkle', 0, 122, W, 14, '#ffffff', { s: 9 }))
        for (const [x, w] of [[20, 110], [190, 120], [350, 100]] as const) p.life.push(motion('dust', x, 122, w, 5, '#ffffff', { s: x }))
      },
    }],
    tiers: [
      {
        gap: [2, 2.4, 1.2, 1.5, 1.8],
        of: [
          plant(150, [0, 0.1, 3, 0.2, 0], (p, x, s) => patch(p, x, 170, 121, 7, LAKE, s, { light: 0.2 }), { n: 3, box: 200 }),
          plant(150, [0.3, 0, 0, 2, 0.6], (p, x, s) => patch(p, x, 170, 122, 5, STONE, s, { speck: SNOW, light: 0 }), { n: 2, box: 200 }),
          plant(140, [1, 0, 0, 0, 1], (p, x, s) => patch(p, x, 160, 122, 4, ramp('#8a7a68'), s, { speck: SNOW, light: 0 }), { box: 190 }),
        ],
      },
      {
        gap: [1.9, 2.3, 2, 1.7, 1.7],
        of: [
          plant(22, [1.4, 1, 0.2, 0.8, 1.4], (p, x, s) => tufts(p, x, 123, 16, 3, 7, [SPRIG, DRY], s), { n: 4, box: 44, move: windy(1.6, 0.9) }),
          plant(24, [0.4, 0.3, 0.3, 2.6, 0.5], (p, x, s) => pebbles(p, x, 123, 20, 3, STONE, s, 5, SNOW), { n: 4 }),
          plant(16, [0, 0, 2.6, 0.2, 0], (p, x, s) => crystals(p, x, 123, vary(s, 1, 6, 11), ICE, s, 3), { n: 3 }),
          plant(30, [0.8, 2, 0.6, 0.5, 0.7], (p, x, s) => rock(p, x, 125, vary(s, 1, 10, 16), vary(s, 2, 5, 8), SNOW, s, { facet: 10, end: { ink: 0.2, shadow: 0.1 } }), { n: 3 }),
          plant(36, [0.6, 0, 0, 0.1, 2], (p, x, s) => log(p, x, 124, vary(s, 1, 20, 32), 5, GREY, s, SNOW), { n: 3 }),
          plant(90, [0.8, 1.2, 0.4, 0.4, 0.6], (p, x, s) => prints(p, x, 126, 6, 13, SNOW, s), { n: 3, box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.4, 2.1, 2.5, 2.4, 2.4],
      of: [
        plant(42, [1.4, 3, 1, 0.6, 1], (p, x, s) => rock(p, x, GAME_HEIGHT + 3, vary(s, 1, 14, 21), vary(s, 2, 8, 12), SNOW, s, { facet: 9 }), { n: 3 }),
        plant(34, [1.6, 1, 0.1, 0.8, 1.4], (p, x, s) => tufts(p, x, GAME_HEIGHT + 1, 24, 3, 13, [ramp('#8a9a86')], s), { n: 3, box: 70, move: windy(2, 1.7) }),
        plant(36, [0.2, 0.2, 0.3, 2.6, 0.4], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 15, 11, STONE, s, { cap: SNOW, facet: 6 }), { n: 3 }),
        plant(32, [0, 0.1, 2.6, 0.1, 0], (p, x, s) => crystals(p, x, GAME_HEIGHT + 2, 14, ICE, s, 4), { n: 2, box: 60 }),
        plant(28, [1.6, 0.1, 0, 0.2, 0.4], (p, x, s) => conifer(p, x, GAME_HEIGHT + 3, 18, 18, PINE, BARK, s, SNOW), { n: 2, box: 56, move: windy(1.4, 0.4) }),
      ],
    }],
  },
]
