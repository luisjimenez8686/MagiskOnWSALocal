import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { crystals } from '../../art/geo'
import { mass, rock, spread } from '../../art/nature'
import { clamp, mix, ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { W, wave, type Env, type Recipe } from '../biomeKit'
import { saltCritters } from '../critters'
import { milkyWay } from './dunes'

export const SALT = ramp('#e6eaf2', 0.9, '#7a8cc0', '#ffffff')
export const ROSE = ramp('#eec0cc', 0.9, '#8a5a9a', '#ffffff')
export const CRYSTAL = ramp('#a8d4ea', 1, '#3a5aa0', '#ffffff')
/** Línea del horizonte: por debajo todo es espejo. */
export const HORIZON = 104

/** Refleja lo pintado por encima de `y0` sobre las filas de abajo. */
function mirror(p: Painter, y0: number, y1: number, a: number, tint: string, k: number): void {
  const c = rgb(tint)
  for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
    const d = y - y0
    const wob = Math.round((p.noise(x, y * 4, 14, 5) - 0.5) * (1 + d * 0.22))
    const m = p.get(x + wob, y0 - 1 - d * 1.5)
    if (m) p.put(x, y, mix(m, c, k), a)
  }
}

/** Montón cónico de sal recién rastrillada. */
export function cone(p: Painter, x: number, base: number, w: number, h: number, seed: number): void {
  h = Math.round(h)
  p.begin()
  p.area(x - w / 2 - 2, base - h, x + w / 2 + 3, base, (px, py) => {
    const t = (base - py) / h
    const hw = (w / 2) * Math.pow(1 - t, 0.85) + 1 + (p.noise(px < x ? 4 : 60, py, 4, seed) - 0.5) * 2
    const dx = (px - x) / hw
    if (Math.abs(dx) > 1) return null
    return tone(p.noise(px, py, 9, seed + 2) > 0.62 ? ROSE : SALT, -dx * 0.75 + 0.05 + p.relief(px, py, 6, seed) * 0.9 + (p.noise(px, py, 2, seed) - 0.5) * 0.35)
  })
  p.end({ ink: 0.35, shadow: 0.12 })
}

/** Costra en hexágonos: lomos de sal que separan placas de agua. */
function plates(p: Painter, e: Env, y0: number): void {
  const F = { tilt: 0, crack: false }
  for (let x = 0; x < W; x++) for (let y = y0; y < GAME_HEIGHT; y++) {
    const d = (y - y0) / (GAME_HEIGHT - y0)
    p.facet(x, y * (2.5 - d * 0.6), 26, 5, F)
    if (F.crack) p.put(x, y, tone(SALT, 0.5), e.night ? 0.5 : 0.85)
    else if (F.tilt > 0.55) p.put(x, y, tone(SALT, 0.3), 0.14)
  }
}

export const SALT_FLAT: Recipe = {
  seed: 233,
  sky: {
    dawn: [[0, '#8fa4ee'], [0.5, '#e8bfe0'], [0.86, '#ffdcd0'], [1, '#fff0dc']],
    day: [[0, '#4a98e4'], [0.5, '#9fd2f6'], [0.86, '#e8f5fc'], [1, '#ffffff']],
    dusk: [[0, '#43358e'], [0.4, '#b0579a'], [0.7, '#f58a78'], [0.86, '#ffc890'], [1, '#ffe4b8']],
    night: [[0, '#050822'], [0.5, '#141c54'], [0.86, '#3f4e96'], [1, '#6a74b8']],
  },
  stars: 200,
  backdrop: milkyWay,
  far: [
    { haze: 0.55, paint: (p) => mass(p, 0, W, (x) => 88 + wave(x, [7, 3, 1], [4, 7, 0]) - Math.abs(p.noise(x, 0, 20, 3) - 0.5) * 20, HORIZON, ramp('#8a86b8', 1, '#3a2f78'), { facet: 9, cap: ramp('#f6ecf4', 0.8, '#8a8ac8'), capTo: 6, relief: 16, gully: 0.4, seed: 3 }) },
  ],
  after(p, e) {
    mirror(p, HORIZON, GROUND_Y + 2, 1, e.night ? '#1c2766' : '#d6ecfa', 0.14)
    const hi = rgb(e.night ? '#b4c2ff' : '#ffffff')
    for (let x = 0; x < W; x++) p.put(x, HORIZON, hi, 0.85)
    for (let i = 0; i < 46; i++) {
      const y = HORIZON + 2 + (i * 7) % 17
      const l = 5 + (i * 13) % 19
      p.rect((i * 83) % W, y, l, 1, hi, 0.4)
    }
    // Ondas de luz que recorren la lámina de agua.
    for (const s of [2, 5, 8]) p.life.push(motion('glint', 0, HORIZON + 2, W, 15, e.night ? '#b4c2ff' : '#ffffff', { s }))
  },
  mid: [
    {
      haze: 0.03,
      paint(p) {
        for (const [x, w, h] of [[34, 40, 25], [66, 26, 16], [150, 30, 19], [238, 46, 30], [276, 28, 17], [372, 36, 22], [444, 44, 27], [472, 24, 14]] as const) cone(p, x, 112, w, h, x)
        rock(p, 102, 113, 19, 23, ramp('#c89aa8', 1, '#5a3a78'), 7, { cap: SALT, facet: 8 })
        crystals(p, 120, 112, 28, CRYSTAL, 5, 5)
        crystals(p, 196, 112, 18, ramp('#eeb0c8', 1, '#7a3f90', '#ffffff'), 9, 4)
        crystals(p, 316, 112, 38, CRYSTAL, 13, 6)
        crystals(p, 344, 112, 20, ramp('#eeb0c8', 1, '#7a3f90', '#ffffff'), 15, 4)
        crystals(p, 412, 112, 23, CRYSTAL, 18, 5)
        // Costra de sal al pie de cada forma.
        for (let x = 0; x < W; x++) for (let y = 110; y < 114; y++) if (p.noise(x, y * 2, 11, 6) > 0.5 + (y - 110) * 0.09) p.put(x, y, tone(SALT, 0.55 - (y - 110) * 0.3))
        for (const [x, w] of [[20, 120], [200, 130], [350, 110]] as const) p.life.push(motion('dust', x, 110, w, 6, '#ffffff', { s: x }))
        p.life.push(motion('sparkle', 0, 88, W, 24, '#ffffff', { s: 7 }))
      },
      glow(p, e) {
        if (e.lit) for (const [x, y, s] of [[120, 98, 17], [316, 94, 22], [412, 101, 14]] as const) p.glow(x, y, s, s, rgb('#c4f0ff'), 0.4)
      },
    },
  ],
  afterMid: (p, e) => mirror(p, 113, 126, 0.55, e.night ? '#1c2766' : '#d6ecfa', 0.25),
  critters: saltCritters,
  ground: [
    {
      haze: 0,
      paint(p, e) {
        // Agua quieta: el color del cielo de la fase, invertido (ya viene graduado: se compensa en `glow`).
        p.area(0, 121, W, GAME_HEIGHT, () => [255, 255, 255])
        void e
      },
      glow(p, e) {
        const s = SALT_FLAT.sky[e.phase].map(([t, c]) => [t, rgb(c)] as const)
        for (let y = 121; y < GAME_HEIGHT; y++) {
          const t = 0.84 - ((y - 121) / (GAME_HEIGHT - 121)) * 0.62
          let c = s[s.length - 1]?.[1] ?? rgb('#ffffff')
          for (let i = 1; i < s.length; i++) {
            const a = s[i - 1]
            const b = s[i]
            if (a && b && t >= a[0] && t <= b[0]) c = mix(a[1], b[1], (t - a[0]) / (b[0] - a[0]))
          }
          for (let x = 0; x < W; x++) {
            const v = p.noise(x * 0.5, y * 3, 12, 7)
            p.put(x, y, mix(c, rgb('#ffffff'), clamp((v - 0.6) * 1.4, 0, 0.35) * (e.night ? 0.25 : 1)))
          }
        }
        plates(p, e, 122)
        p.life.push(motion('glint', 0, 123, W, 15, e.night ? '#b4c2ff' : '#ffffff', { s: 3 }), motion('sparkle', 0, 123, W, 14, e.night ? '#cfe0ff' : '#ffffff', { s: 12 }))
        for (let x = 0; x < W; x++) {
          const h = 1 + Math.round(p.noise(x, 0, 6, 3) * 2)
          for (let k = 0; k < h; k++) p.put(x, 121 + k, tone(SALT, e.night ? -0.7 : 0.3 - k * 0.3), 0.6)
        }
      },
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          crystals(p, x, GAME_HEIGHT + 2, 15, CRYSTAL, Math.round(x), 4)
          cone(p, x + 20, GAME_HEIGHT + 2, 24, 8, Math.round(x))
        }
      },
    },
  ],
}
