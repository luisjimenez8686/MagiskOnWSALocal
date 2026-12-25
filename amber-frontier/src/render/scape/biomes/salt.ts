import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { column, crystals } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { clamp, mix, ramp, rgb, tone, type Painter, type RGB } from '../../art/Painter'
import { W, type Env } from '../../backgrounds/biomeKit'
import { cone, CRYSTAL, HORIZON, ROSE, SALT, SALT_FLAT } from '../../backgrounds/biomes/salt'
import { saltCritters } from '../../backgrounds/critters'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { oneOf, patch, peak, pebbles, plant, prints, reflect, vary } from '../shapes'

const MONT = ramp('#8a86b8', 1, '#3a2f78')
const CAP = ramp('#f6ecf4', 0.8, '#8a8ac8')
const PINK = ramp('#eeb0c8', 1, '#7a3f90', '#ffffff')
const STONE = ramp('#c89aa8', 1, '#5a3a78')
const BANDS = [SALT, ROSE, ramp('#d8d4e8', 0.9, '#6a6ab0', '#ffffff'), ramp('#e2a8b8', 0.95, '#7a4a90', '#ffffff')] as const
const BLUE = ramp('#8ab8e8', 1, '#2f4a98', '#ffffff')
/** Línea de agua del plano medio. */
const SHORE = 112

const water = (e: Env): RGB => rgb(e.night ? '#1c2766' : '#d6ecfa')
const shine = (e: Env): RGB => rgb(e.night ? '#b4c2ff' : '#ffffff')

/** Agua que devuelve el cielo de la hora, del horizonte hacia arriba. */
function skyWater(p: Painter, e: Env, y0: number, y1: number): void {
  const s = SALT_FLAT.sky[e.phase].map(([t, c]) => [t, rgb(c)] as const)
  for (let y = y0; y < y1; y++) {
    const t = 0.98 - ((y - y0) / (y1 - y0)) * 0.24
    let c = s[s.length - 1]?.[1] ?? rgb('#ffffff')
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1]
      const b = s[i]
      if (a && b && t >= a[0] && t <= b[0]) c = mix(a[1], b[1], (t - a[0]) / (b[0] - a[0]))
    }
    for (let x = 0; x < W; x++) p.put(x, y, mix(c, water(e), 0.14 + clamp((p.noise(x * 0.5, y * 3, 12, 7) - 0.6) * 1.4, 0, 0.2)))
  }
}

/** Costra de sal al pie de lo que se posa en el agua. */
function crust(p: Painter, x: number, w: number, y: number, s: number): void {
  for (let q = Math.round(x - w / 2); q < x + w / 2; q++) for (let k = 0; k < 4; k++) if (p.noise(q, (y + k) * 2, 9, s) > 0.42 + k * 0.1 + (Math.abs(q - x) / w) * 0.3) p.put(q, y - 2 + k, tone(SALT, 0.55 - k * 0.3))
}

/** Lo que toca el agua, con su reflejo debajo. */
const wet = (paint: (p: Painter, x: number, s: number) => void, w: number, y = SHORE, k = 0.3) => (p: Painter, x: number, s: number, e: Env): void => {
  paint(p, x, s)
  reflect(p, y, 14, water(e), k)
  crust(p, x, w, y, s)
}

/** Espejo de Sal. Zonas: salinas, cristales, espejo, sal rosa y peñas. */
export const SALT_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.55,
    base: [{
      haze: 0.55,
      paint: () => undefined,
      glow(p, e) {
        skyWater(p, e, HORIZON, GROUND_Y + 2)
        for (let x = 0; x < W; x++) p.put(x, HORIZON, shine(e), 0.85)
        for (let i = 0; i < 46; i++) p.rect((i * 83) % W, HORIZON + 2 + ((i * 7) % 17), 5 + ((i * 13) % 19), 1, shine(e), 0.4)
        for (const s of [2, 5, 8]) p.life.push(motion('glint', 0, HORIZON + 2, W, 15, e.night ? '#b4c2ff' : '#ffffff', { s }))
      },
    }],
    tiers: [
      {
        gap: [0.9, 0.95, 1.7, 0.85, 0.55],
        of: [
          plant(170, [2, 1, 1, 1, 1.4], (p, x, s, e) => {
            peak(p, x, vary(s, 1, 140, 210), vary(s, 2, 14, 28), HORIZON, MONT, s, { facet: 9, cap: CAP, capTo: 6, relief: 16, gully: 0.4 })
            reflect(p, HORIZON, 18, water(e), 0.14)
          }, { n: 4, box: 240 }),
          plant(110, [0.4, 0.6, 0.6, 0.6, 3], (p, x, s, e) => {
            peak(p, x, vary(s, 1, 90, 130), vary(s, 2, 34, 52), HORIZON, MONT, s, { sharp: 0.85, facet: 9, cap: CAP, capTo: 10, relief: 16, gully: 0.5 })
            reflect(p, HORIZON, 20, water(e), 0.14)
          }, { n: 4, box: 160 }),
          plant(80, [0.4, 0.4, 0.2, 3, 0.4], (p, x, s, e) => {
            const w = vary(s, 1, 34, 62)
            column(p, x, vary(s, 2, 70, 84), HORIZON, w, w * 1.3, BANDS, { band: 4, seed: s, talus: 10, end: { ink: 0.2, shadow: 0.1 } })
            reflect(p, HORIZON, 18, water(e), 0.14)
          }, { n: 3, box: 130 }),
          // Volcán dormido que se mira en el salar.
          plant(230, [1, 0, 1, 0, 1], (p, x, s, e) => {
            peak(p, x, 220, 62, HORIZON, MONT, s, { sharp: 1.35, rough: 0.05, facet: 11, cap: CAP, capTo: 24, relief: 18, gully: 0.6 })
            reflect(p, HORIZON, 20, water(e), 0.12)
          }, { few: 2, n: 1, box: 260 }),
          // Aguja de cristal: se ve desde media isla.
          plant(90, [0, 1, 0, 1, 0], (p, x, s, e) => {
            crystals(p, x - 4, HORIZON, 58, CRYSTAL, s, 6)
            crystals(p, x + 18, HORIZON, 30, PINK, s + 4, 5)
            reflect(p, HORIZON, 20, water(e), 0.14)
            p.life.push(motion('sparkle', x - 22, 50, 50, 50, '#ffffff', { s: 6 }))
          }, { few: 3, n: 2, box: 140 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.26,
    tiers: [
      {
        gap: [0.95, 1.05, 3, 1, 1.1],
        of: [
          plant(56, [4, 0.6, 1, 1, 0.5], (p, x, s, e) => {
            cone(p, x - 10, 108, vary(s, 1, 22, 32), vary(s, 2, 12, 18), s)
            cone(p, x + 13, 108, vary(s, 3, 15, 22), vary(s, 4, 8, 12), s + 3)
            reflect(p, 108, 10, water(e), 0.2)
          }, { n: 4, box: 90 }),
          plant(44, [0.3, 5, 0.6, 0.6, 0.6], (p, x, s, e) => {
            crystals(p, x, 108, vary(s, 1, 15, 28), oneOf(s, 2, [CRYSTAL, PINK, BLUE]), s, 5)
            reflect(p, 108, 11, water(e), 0.2)
          }, { n: 5, box: 80, glow: (p, x, _s, e) => (e.lit ? p.glow(x, 97, 18, 15, rgb('#c4f0ff'), 0.34) : undefined) }),
          plant(60, [0.4, 0.4, 0.3, 4, 0.8], (p, x, s, e) => {
            const w = vary(s, 1, 24, 40)
            column(p, x, vary(s, 2, 80, 92), 108, w, w * 1.4, BANDS, { band: 4, seed: s, talus: 8, end: { ink: 0.4, shadow: 0.2 } })
            reflect(p, 108, 11, water(e), 0.2)
          }, { n: 4, box: 100 }),
          plant(54, [0.3, 0.4, 0.3, 0.5, 4], (p, x, s, e) => {
            rock(p, x - 6, 108, vary(s, 1, 15, 22), vary(s, 2, 16, 30), STONE, s, { cap: SALT, facet: 7, end: { ink: 0.4, shadow: 0.2 } })
            rock(p, x + 15, 108, 10, 11, STONE, s + 4, { cap: SALT, facet: 5, end: { ink: 0.4, shadow: 0.2 } })
            reflect(p, 108, 10, water(e), 0.2)
          }, { n: 4, box: 88 }),
          // Islote de sal que asoma del agua.
          plant(80, [0.4, 0.3, 3, 0.3, 0.3], (p, x, s, e) => {
            mass(p, x - 34, x + 34, (q) => 108 - Math.sqrt(Math.max(0, 1 - ((q - x) / 34) ** 2)) * vary(s, 1, 3, 6), 109, SALT, { relief: 8, seed: s })
            reflect(p, 109, 6, water(e), 0.2)
          }, { n: 2, box: 100 }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.07,
    tiers: [
      {
        gap: [0.95, 1.6, 4.6, 1.25, 1.1],
        of: [
          plant(72, [5, 0.6, 1, 0.8, 0.5], wet((p, x, s) => {
            cone(p, x - 12, SHORE, vary(s, 1, 36, 48), vary(s, 2, 22, 32), s)
            cone(p, x + 20, SHORE, vary(s, 3, 22, 30), vary(s, 4, 13, 19), s + 4)
          }, 90), { n: 5, box: 130 }),
          plant(64, [0.5, 0.3, 0.3, 4, 0.8], wet((p, x, s) => {
            const w = vary(s, 1, 28, 50)
            column(p, x, vary(s, 2, 66, 84), SHORE, w, w * 1.35, BANDS, { band: 5, seed: s, talus: 11, waist: vary(s, 3, 0, 0.3) })
          }, 80), { n: 5, box: 130 }),
          plant(66, [0.3, 0.4, 0.4, 0.4, 5], wet((p, x, s) => {
            rock(p, x - 8, SHORE + 1, vary(s, 1, 18, 26), vary(s, 2, 24, 46), STONE, s, { cap: SALT, facet: 8 })
            rock(p, x + 16, SHORE + 1, 12, vary(s, 3, 12, 20), STONE, s + 5, { cap: SALT, facet: 7 })
          }, 76), { n: 5, box: 110 }),
        ],
      },
      {
        gap: [2.6, 0.72, 4.4, 1.9, 2.4],
        of: [
          plant(40, [0.5, 6, 1, 1.4, 0.8], wet((p, x, s) => crystals(p, x, SHORE, vary(s, 1, 18, 40), oneOf(s, 2, [CRYSTAL, PINK, BLUE]), s, 4 + (s % 3)), 50), {
            n: 8,
            box: 120,
            glow: (p, x, s, e) => {
              p.life.push(motion('sparkle', x - 14, 82, 28, 28, '#ffffff', { s: s % 9 }))
              if (e.lit) p.glow(x, 97, 21, 20, rgb('#c4f0ff'), 0.4)
            },
          }),
          plant(46, [1.4, 0.4, 0.6, 0.6, 0.6], wet((p, x, s) => cone(p, x, SHORE, vary(s, 1, 24, 36), vary(s, 2, 12, 20), s), 54), { n: 3, box: 90 }),
          plant(90, [0.6, 0.3, 3, 0.4, 0.4], wet((p, x, s) => mass(p, x - 38, x + 38, (q) => SHORE - Math.sqrt(Math.max(0, 1 - ((q - x) / 38) ** 2)) * vary(s, 1, 3, 7), SHORE + 1, oneOf(s, 2, [SALT, ROSE]), { relief: 8, seed: s }), 90), { n: 3, box: 120 }),
        ],
      },
    ],
    over: [{
      haze: 0,
      paint: (p) => {
        for (const [x, w] of [[20, 120], [200, 130], [350, 110]] as const) p.life.push(motion('dust', x, 110, w, 6, '#ffffff', { s: x }))
        p.life.push(motion('sparkle', 0, 88, W, 24, '#ffffff', { s: 7 }))
      },
    }],
  },
  {
    plane: 'ground',
    haze: 0,
    base: SALT_FLAT.ground,
    critters: saltCritters,
    tiers: [
      {
        gap: [1.5, 1.6, 3, 1.4, 1.5],
        of: [
          plant(150, [2, 0.6, 0.6, 0.2, 1], (p, x, s) => patch(p, x, 180, 121, 6, SALT, s, { speck: CRYSTAL }), { n: 3, box: 210 }),
          plant(150, [0, 0.4, 0, 3, 0.2], (p, x, s) => patch(p, x, 180, 121, 6, ROSE, s, { speck: PINK }), { n: 3, box: 210 }),
        ],
      },
      {
        gap: [2, 1.6, 3.2, 1.8, 1.9],
        of: [
          plant(26, [3, 0.4, 0.6, 0.8, 0.5], (p, x, s) => cone(p, x, 125, vary(s, 1, 14, 22), vary(s, 2, 6, 10), s), { n: 3 }),
          plant(15, [0.4, 4, 0.8, 1, 0.6], (p, x, s) => crystals(p, x, 124, vary(s, 1, 6, 11), oneOf(s, 2, [CRYSTAL, PINK]), s, 3), { n: 4, glow: (p, x, _s, e) => (e.lit ? p.glow(x, 119, 9, 7, rgb('#c4f0ff'), 0.35) : undefined) }),
          plant(24, [0.3, 0.3, 0.2, 0.8, 3], (p, x, s) => pebbles(p, x, 124, 20, 3, STONE, s, 5, SALT), { n: 3 }),
          plant(90, [0.8, 0.4, 1.4, 0.6, 0.5], (p, x, s) => prints(p, x, 128, 6, 13, ramp('#b8c4dc', 0.8), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.4, 2.2, 4, 2.5, 2.4],
      of: [
        plant(34, [0.6, 3.4, 1, 1, 0.6], (p, x, s) => crystals(p, x, GAME_HEIGHT + 2, vary(s, 1, 12, 16), oneOf(s, 2, [CRYSTAL, PINK]), s, 4), { n: 3, box: 60 }),
        plant(34, [3, 0.6, 1, 1.4, 0.6], (p, x, s) => cone(p, x, GAME_HEIGHT + 2, vary(s, 1, 22, 30), vary(s, 2, 7, 11), s), { n: 3, box: 60 }),
        plant(36, [0.2, 0.2, 0.2, 0.6, 3], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, 15, 10, STONE, s, { cap: SALT, facet: 6 }), { n: 2 }),
      ],
    }],
  },
]
