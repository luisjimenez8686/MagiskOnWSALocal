import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { cycad, snag } from '../../art/flora'
import { arch, column, crystals } from '../../art/geo'
import { ground, mass, rock, spread, tuft } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { meadow, MID_BASE, W, wave, windy, type Recipe } from '../biomeKit'
import { canyonCritters } from '../critters'
import { ammonite } from './valley'

export const ROCK = [ramp('#c8743c'), ramp('#d98f52'), ramp('#b45f34'), ramp('#e2a868'), ramp('#a5522f')] as const
export const PALE = [ramp('#d59a6a'), ramp('#e0b184'), ramp('#c78557'), ramp('#e8c49a')] as const
export const AMBER = ramp('#f0a01e', 1, '#7a3208', '#fff6c0')
export const SAGE = ramp('#8f9a52')

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const canyonSoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [0.8, 4, 2]), GAME_HEIGHT, ramp('#b0643a'), { turf: ramp('#d9a566', 0.9), turfH: 4, stones: ramp('#e0b080'), stoneAmount: 0.07, strata: [ROCK[2], ROCK[0], ROCK[4], ROCK[1]], path: { y: 3, h: 7, r: ramp('#dba873', 0.9) }, seed: 9 })

export const CANYON: Recipe = {
  seed: 23,
  sky: {
    dawn: [[0, '#8fa6e2'], [0.5, '#e3bfd0'], [1, '#ffe2b8']],
    day: [[0, '#3f9ad8'], [0.5, '#8fd0e8'], [1, '#fbecc8']],
    dusk: [[0, '#4a2f7e'], [0.4, '#b84a6a'], [0.72, '#f58a4a'], [1, '#ffd07a']],
    night: [[0, '#0a0b24'], [0.55, '#201f52'], [1, '#4a3a72']],
  },
  clouds: 'thin',
  stars: 90,
  far: [
    {
      haze: 0.5,
      paint(p) {
        for (const [x, t, w] of [[46, 58, 74], [150, 72, 40], [236, 52, 92], [330, 70, 34], [420, 60, 80]] as const) column(p, x, t, 112, w, w * 1.25, PALE, { band: 5, seed: x, talus: 14, end: { ink: 0.2, shadow: 0.1 } })
        mass(p, 0, W, (x) => 101 + wave(x, [3, 4, 1]), GROUND_Y, ramp('#d6a06c', 0.8), { relief: 18, seed: 5 })
      },
    },
    {
      haze: 0.2,
      paint(p) {
        column(p, 96, 74, 118, 48, 62, ROCK, { band: 5, seed: 7, talus: 15, end: { ink: 0.4, shadow: 0.2 } })
        arch(p, 288, 118, 46, 27, 13, ROCK, 11, { ink: 0.4, shadow: 0.2 })
        column(p, 200, 80, 118, 15, 22, ROCK, { band: 5, seed: 13, talus: 8, waist: 0.25, end: { ink: 0.4, shadow: 0.2 } })
        column(p, 400, 70, 118, 58, 74, ROCK, { band: 5, seed: 17, talus: 15, end: { ink: 0.4, shadow: 0.2 } })
        mass(p, 0, W, (x) => 111 + wave(x, [2, 5, 0], [1.5, 9, 2]), GROUND_Y, ramp('#c98a52', 0.9), { relief: 14, seed: 9 })
        for (let x = 8; x < W; x += 13) tuft(p, x + (x % 5), 113 + (x % 4), 4, 5, SAGE, x)
        // Polvo que el viento barre entre las mesas.
        for (const [x, y, w] of [[118, 112, 80], [318, 110, 90], [446, 111, 70]] as const) p.life.push(motion('dust', x, y, w, 9, '#f6d8ac', { s: x }))
      },
    },
  ],
  mid: [
    {
      haze: 0.05,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [2, 4, 1], [1, 9, 0]), GAME_HEIGHT, ramp('#bd7440'), { relief: 10, seed: 19 })
        column(p, 34, 62, MID_BASE + 2, 22, 34, ROCK, { band: 6, seed: 21, talus: 12, waist: 0.3 })
        column(p, 62, 82, MID_BASE + 2, 13, 22, ROCK, { band: 6, seed: 23, talus: 8, waist: 0.35 })
        rock(p, 118, MID_BASE + 2, 24, 27, ROCK[0], 5, { facet: 9 })
        crystals(p, 128, MID_BASE + 1, 21, AMBER, 3)
        snag(p, 176, MID_BASE + 1, 56, ramp('#8d7358'), 5, 6)
        column(p, 244, 72, MID_BASE + 2, 48, 60, ROCK, { band: 6, seed: 29, talus: 13 })
        // Veta de ámbar en la pared.
        for (let k = 0; k < 34; k++) {
          const x = 228 + k
          const y = 90 + Math.sin(k * 0.23) * 5 + k * 0.28
          const s = 1 + Math.sin((k / 33) * Math.PI) * 3 * (0.6 + p.noise(x, 0, 5, 4) * 0.8)
          p.rect(x, y - s - 1, 1, 1, ROCK[4][0])
          for (let j = -s; j <= s; j++) p.put(x, y + j, tone(AMBER, -j / s * 0.7 + (p.noise(x, y + j, 4, 6) - 0.4) * 1.2))
          p.rect(x, y + s + 1, 1, 1, ROCK[4][1])
        }
        column(p, 346, 58, MID_BASE + 2, 17, 30, ROCK, { band: 6, seed: 33, talus: 12, waist: 0.38 })
        column(p, 372, 78, MID_BASE + 2, 14, 24, ROCK, { band: 6, seed: 35, talus: 9, waist: 0.3 })
        rock(p, 428, MID_BASE + 2, 18, 18, ROCK[2], 15, { facet: 8 })
        crystals(p, 446, MID_BASE + 1, 15, AMBER, 9, 4)
        snag(p, 466, MID_BASE + 1, 34, ramp('#8d7358'), 11, 4)
        p.life.push(motion('sparkle', 228, 86, 34, 14, '#fff0b0', { s: 6 }))
      },
      glow(p, e) {
        if (e.lit) for (const [x, y, s] of [[128, 112, 17], [240, 96, 14], [446, 114, 13]] as const) {
          p.glow(x, y, s, s * 0.8, rgb('#ffb42e'), 0.3)
          p.life.push(motion('glow', x, y, s * 2.4, s * 2, '#ffb42e', { s: x % 7 }))
        }
      },
    },
    {
      haze: 0.05,
      move: windy(2.2, 1.1),
      paint(p) {
        cycad(p, 302, MID_BASE + 1, 34, ramp('#8ea04a'), ramp('#9a6a3e'), 4)
        for (const x of [84, 98, 152, 204, 282, 322, 398, 412]) tuft(p, x, MID_BASE + 2, 11, 8, x % 3 ? SAGE : ramp('#c8a850'), x)
      },
    },
  ],
  critters: canyonCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        canyonSoil(p)
        for (const [x, y] of [[62, 134], [214, 136], [330, 133], [446, 136]] as const) for (const [dx, dy, l] of [[0, 0, 0.9], [1, 0, 0.5], [-1, 0, 0.3], [0, 1, -0.2], [1, 1, -0.5], [0, -1, 0.7]] as const) p.put(x + dx, y + dy, AMBER[Math.round(3 + l * 3) as 0 | 1 | 2 | 3 | 4 | 5 | 6])
        ammonite(p, 140, 135, 3)
        for (const [x, w] of [[30, 90], [200, 110], [360, 90]] as const) p.life.push(motion('dust', x, 122, w, 6, '#ffe4ba', { s: x }))
      },
    },
    {
      haze: 0,
      move: windy(2, 0.4),
      paint: (p, e) => meadow(p, e.r, [SAGE, ramp('#c8a850'), ramp('#b9a24e')], 19, 8),
    },
  ],
  near: [
    {
      haze: 0,
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          rock(p, x, GAME_HEIGHT + 2, 12, 9, ROCK[2], Math.round(x), { facet: 6 })
        }
      },
    },
    {
      haze: 0,
      move: windy(2.2, 2.6),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) tuft(p, x + 18, GAME_HEIGHT + 1, 12, 8, ramp('#b59a4a'), Math.round(x))
      },
    },
  ],
}
