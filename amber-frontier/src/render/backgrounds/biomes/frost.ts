import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { snag } from '../../art/flora'
import { crystals, hanging } from '../../art/geo'
import { conifer, ground, mass, rock, spread, tuft } from '../../art/nature'
import { clamp, ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'

export const SNOW = ramp('#dfeaf5', 0.95, '#5f86bc', '#ffffff')
export const PINE = ramp('#2f6652')
export const PINE2 = ramp('#3d7a58')
export const BARK = ramp('#5f4a3c')
export const ICE = ramp('#7cc3e2', 1, '#1f4f8c', '#f4ffff')
export const STONE = ramp('#7d8799')

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const frostSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [1.2, 3, 0], [0.6, 7, 1]), GAME_HEIGHT, ramp('#6f8fb8', 0.9, '#23406e'), { turf: SNOW, turfH: 9, stones: ICE, stoneAmount: 0.05, strata: [ramp('#8fc0e0', 0.9, '#2a5a94'), ramp('#79a8d0', 0.9, '#2a5a94'), ramp('#a9d3ea', 0.8, '#2a5a94')], seed: 17 })

export const FROST: Recipe = {
  seed: 71,
  sky: {
    dawn: [[0, '#8aa0e6'], [0.5, '#d9c6ea'], [1, '#ffe6dc']],
    day: [[0, '#5aa6e4'], [0.5, '#a8d6f4'], [1, '#eef8fc']],
    dusk: [[0, '#38307c'], [0.45, '#8f5596'], [0.75, '#ee9a8a'], [1, '#ffd9b0']],
    night: [[0, '#040a1e'], [0.55, '#0f2350'], [1, '#2b5080']],
  },
  stars: 110,
  air: [0, 1].map((n) => ({
    haze: 0,
    move: { k: 'curtain', amp: 3 + n, s: n * 2.6 },
    // Aurora: dos cortinas verdes y violetas que ondulan y envuelven el tile.
    paint(p, e) {
      if (!e.night) return
      for (let x = 0; x < W; x++) {
        const y0 = 48 + n * 9 + wave(x, [9, 2 + n, 0.5 + n * 2], [5, 5 - n, 1.7])
        const s = 0.45 + 0.55 * p.noise(x, 0, 14, 3 + n)
        const len = 26 + p.noise(x, 5, 9, 4 + n) * 20
        for (let k = 0; k < len; k++) p.put(x, y0 - k + 8, k < len * 0.55 ? rgb(n ? '#6fe8e0' : '#5df2b4') : rgb('#a57cf5'), s * (n ? 0.26 : 0.4) * Math.sin(clamp(k / len, 0, 1) * Math.PI))
      }
    },
  })),
  far: [
    {
      haze: 0.42,
      paint(p) {
        const top = (x: number): number => 78 - Math.abs(wave(x, [15, 3, 0.4], [11, 4, 1.2])) - Math.abs(p.noise(x, 0, 30, 7) - 0.5) * 30 - p.noise(x, 3, 7, 9) * 4
        // Nieve que el viento arranca de las cumbres.
        for (let x = 24; x < W; x += 48) if (top(x) < Math.min(top(x - 16), top(x + 16)) + 1) p.life.push(motion('dust', x, top(x) + 1, 34, 5, '#ffffff', { s: x }))
        mass(p, 0, W, top, GROUND_Y, ramp('#7f92b4', 1, '#2f3f78'), { facet: 9, cap: ramp('#dfeaf5', 1.1, '#3f62a4', '#ffffff'), capTo: 17, relief: 20, gully: 0.5, seed: 5 })
      },
    },
    {
      haze: 0.22,
      paint(p) {
        // Lengua de glaciar entre lomas nevadas.
        mass(p, 0, W, (x) => 96 + wave(x, [5, 2, 1], [3, 5, 0]), GROUND_Y, SNOW, { relief: 24, seed: 12 })
        p.area(190, 92, 290, GROUND_Y, (x, y) => {
          const c = 240 + Math.sin(y * 0.1) * 6
          const hw = 12 + (y - 92) * 0.85
          if (Math.abs(x - c) > hw || y < 94 + Math.abs(x - c) * 0.18) return null
          const s = p.noise(x * 0.5, y * 2 + Math.abs(x - c) * 0.6, 7, 3)
          return tone(ICE, (s - 0.45) * 1.8 - (x - c) / hw * 0.2)
        })
        p.life.push(motion('sparkle', 206, 98, 70, 22, '#e8fbff', { s: 3 }))
      },
    },
    {
      haze: 0.22,
      move: windy(0.9, 1.6),
      paint(p, e) {
        for (const x of spread(W, 26, e.r)) if (x < 186 || x > 296) conifer(p, x, 108 + e.r() * 8, 17 + e.r() * 12, 10 + e.r() * 4, PINE, BARK, Math.round(x), SNOW)
      },
    },
  ],
  mid: [
    {
      haze: 0.04,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [2.5, 3, 1], [1, 8, 0]), GAME_HEIGHT, SNOW, { relief: 14, seed: 18 })
        rock(p, 142, MID_BASE + 3, 27, 34, STONE, 7, { cap: SNOW, facet: 9 })
        rock(p, 164, MID_BASE + 3, 14, 17, STONE, 12, { cap: SNOW })
        hanging(p, 126, 156, () => 100, 8, ICE, 4, 5)
        crystals(p, 266, MID_BASE + 3, 31, ICE, 5, 5)
        crystals(p, 288, MID_BASE + 3, 17, ICE, 8, 4)
        rock(p, 392, MID_BASE + 3, 22, 25, STONE, 21, { cap: SNOW, facet: 9 })
        snag(p, 414, MID_BASE + 2, 40, ramp('#7a6a5e'), 3, 4)
        for (const x of [131, 143, 151]) p.life.push(motion('drip', x, 106, 1, 12, '#bfeaff', { s: x }))
      },
      glow(p, e) {
        if (e.lit) for (const [x, y, s] of [[266, 108, 20], [288, 114, 12]] as const) {
          p.glow(x, y, s, s * 0.8, rgb('#8fe8ff'), 0.24)
          p.life.push(motion('glow', x, y, s * 2.4, s * 2, '#8fe8ff', { s: x % 5 }))
        }
      },
    },
    {
      haze: 0.04,
      move: windy(1.7),
      paint(p) {
        for (const [x, h] of [[24, 84], [84, 74], [222, 86], [318, 78], [438, 88]] as const) conifer(p, x, MID_BASE + 2, h, h * 0.46, x % 4 ? PINE : PINE2, BARK, x, SNOW)
      },
    },
    {
      haze: 0.04,
      move: windy(1.9, 2.4),
      paint(p) {
        for (const [x, h] of [[52, 62], [196, 58], [344, 56], [466, 60]] as const) conifer(p, x, MID_BASE + 2, h, h * 0.46, x % 4 ? PINE : PINE2, BARK, x, SNOW)
        for (const x of [106, 182, 246, 304, 366]) tuft(p, x, MID_BASE + 3, 10, 8, ramp('#a9b98f', 0.8), x)
      },
    },
  ],
  ground: [
    {
      haze: 0,
      paint(p) {
        frostSoil(p)
        // Huellas y brotes que asoman.
        for (let x = 14; x < W; x += 31) {
          p.rect(x, 126 + (x % 2), 3, 1, SNOW[2])
          p.rect(x + 4, 128 - (x % 2), 3, 1, SNOW[2])
        }
        p.life.push(motion('sparkle', 0, 122, W, 14, '#ffffff', { s: 9 }))
        for (const [x, w] of [[20, 110], [190, 120], [350, 100]] as const) p.life.push(motion('dust', x, 122, w, 5, '#ffffff', { s: x }))
      },
    },
    {
      haze: 0,
      move: windy(1.8, 0.9),
      paint(p) {
        for (const x of [18, 52, 118, 168, 246, 290, 350, 402, 438]) tuft(p, x, 123, 7, 5, ramp('#8f9c70', 0.8), x)
      },
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          rock(p, x, GAME_HEIGHT + 3, 17, 10, SNOW, Math.round(x), { facet: 0.01 + 9 })
        }
      },
    },
    {
      haze: 0,
      move: windy(2.2, 1.7),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) tuft(p, x + 22, GAME_HEIGHT + 1, 13, 7, ramp('#8a9a86'), Math.round(x))
      },
    },
  ],
}
